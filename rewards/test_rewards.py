"""python -m unittest -v test_rewards"""

import json
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

import rewards as r

CODE, OTHER = "ZC-0123-4567-89AB", "ZC-ZZZZ-YYYY-XXXX"
SHORT, FULL = "ZQ" + "a" * 61, "ZQKEY" + "b" * 1700


class Cut(Exception):
    """The service dies here."""


class FakeWallet:
    """The engine's rules: a payment is written down before it leaves."""

    def __init__(self):
        self.height, self.pending, self.mined, self.sends = 100, {}, {}, []
        self.mode, self.enough, self.transactions, self.behind = "ok", True, 1, False

    def balance(self):
        self.pending = {t: e for t, e in self.pending.items() if e > self.height}
        return {"node_behind": self.behind, "pending_payments": [{"txid": t, "expiry_height": e} for t, e in self.pending.items()]}

    def outgoing(self):
        return {"height": self.height, "node_behind": self.behind}, {t: {"height": h} for t, h in self.mined.items()}

    def estimate(self, atoms):
        return {"enough": self.enough, "transactions": self.transactions}

    def send(self, to, atoms, memo):
        if self.mode == "refused":
            raise r.WalletError("send: conflicting mempool nullifier")
        txid = f"{len(self.sends) + 1:064x}"
        self.sends.append((to, atoms, memo))
        self.pending[txid] = self.height + 30
        if self.mode == "cut":
            raise Cut
        if self.mode == "unknown":
            raise r.WalletError("send: response lost; the payment stays reserved")
        return {"txid": txid, "height": self.height}

    def mine(self, blocks=1):
        self.height += blocks
        for txid in list(self.pending):
            self.mined[txid] = self.height
            del self.pending[txid]


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.config = r.Config(data=Path(self.dir.name), password="x")
        self.path = self.config.data / "rewards.sqlite"
        self.store = r.Store(self.path)
        self.codes = [{"codeSha256": r.code_hash(CODE), "ref": "S1-01", "amount": "15,000"},
                      {"codeSha256": r.code_hash(OTHER), "ref": "S1-02", "amount": "250"}]
        self.store.load(self.codes)
        self.wallet = FakeWallet()
        self.worker = r.Worker(self.config, self.store, self.wallet)

    def tearDown(self):
        self.store.close()
        self.dir.cleanup()

    def claim(self, code=CODE, at=1.0):
        return self.store.claim(code, SHORT, FULL, at)

    def status(self, code=CODE):
        return self.store.find(code)["status"]

    def restart(self):
        self.store.close()
        self.store = r.Store(self.path)
        self.worker = r.Worker(self.config, self.store, self.wallet)


class StoreTest(Base):
    def test_codes_read_as_the_site_writes_them(self):
        self.assertEqual(r.normalize_code(" zc 0i23-4567 89ab"), "ZC-0123-4567-89AB")
        for bad in ("", "ZC-0123-4567-89A", "ZC-0123-4567-89AU", "ZC-0123-4567-89ABC"):
            self.assertIsNone(r.normalize_code(bad))

    def test_loading_twice_changes_nothing_and_a_bad_file_loads_nothing(self):
        self.assertEqual(self.store.load(self.codes), 0)
        new = {"codeSha256": "a" * 64, "ref": "S1-03", "amount": "500"}
        for bad in ({**self.codes[0], "amount": "16,000"}, {**new, "ref": "S1-01"}, {**new, "amount": "0"}, {**new, "amount": "1.5"}):
            with self.assertRaises(ValueError):
                self.store.load([new, bad])
            self.assertIsNone(self.store.one("SELECT * FROM rewards WHERE ref='S1-03'"))
        self.assertEqual(sum(x["atoms"] for x in self.store.summary()), 15_250 * r.ATOMS)

    def test_a_code_is_taken_once_even_by_many_at_the_same_time(self):
        wins = []
        gate = threading.Barrier(16)

        def go():
            gate.wait()
            wins.append(self.claim())

        threads = [threading.Thread(target=go) for _ in range(16)]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual(sum(wins), 1)


class WorkerTest(Base):
    def test_pays_one_at_a_time_to_the_full_address(self):
        self.claim(OTHER, 2.0)
        self.claim(CODE, 1.0)
        self.worker.step()
        self.worker.step()
        self.assertEqual(self.wallet.sends, [(FULL, 15_000 * r.ATOMS, "Zoka bug bounty S1-01")])
        self.assertEqual((self.status(), self.status(OTHER)), ("sent", "queued"))
        self.wallet.mine()
        self.worker.step()
        self.assertEqual(len(self.wallet.sends), 2)
        self.wallet.mine()
        self.wallet.height += 10
        self.worker.step()
        self.assertEqual((self.status(), self.status(OTHER)), ("paid", "paid"))
        self.worker.step()
        self.assertEqual(len(self.wallet.sends), 2)

    def test_a_cut_after_the_payment_left_never_pays_again(self):
        for mined in (False, True):
            with self.subTest(mined=mined):
                self.tearDown(), self.setUp()
                self.claim()
                self.wallet.mode = "cut"
                with self.assertRaises(Cut):
                    self.worker.step()
                self.assertEqual(self.status(), "sending")
                if mined:
                    self.wallet.mine(200)
                self.wallet.mode = "ok"
                self.restart()
                self.worker.step()
                self.assertEqual(self.status(), "sent")
                self.wallet.mine(20)
                self.wallet.height += 20
                self.worker.step(), self.worker.step()
                self.assertEqual((self.status(), len(self.wallet.sends)), ("paid", 1))

    def test_an_unknown_answer_is_found_in_the_wallet(self):
        self.claim()
        self.wallet.mode = "unknown"
        self.worker.step()
        self.wallet.mode = "ok"
        self.worker.step()
        self.assertEqual((self.status(), len(self.wallet.sends)), ("sent", 1))

    def test_a_refused_payment_goes_back_to_the_queue(self):
        self.claim()
        self.wallet.mode = "refused"
        self.worker.step()
        self.wallet.mode = "ok"
        self.worker.step()
        self.assertEqual((self.status(), len(self.wallet.sends)), ("queued", 0))
        self.worker.step()
        self.assertEqual((self.status(), len(self.wallet.sends)), ("sent", 1))

    def test_a_payment_no_block_took_is_paid_again_only_after_it_expired(self):
        self.claim()
        self.worker.step()
        for blocks in (29, 11):  # 129: still good; 140: expired, inside the margin
            self.wallet.height += blocks
            self.worker.step()
            self.assertEqual((self.status(), len(self.wallet.sends)), ("sent", 1))
        self.wallet.height += 1
        self.worker.step(), self.worker.step()
        self.assertEqual((self.status(), len(self.wallet.sends)), ("sent", 2))
        self.wallet.mine()
        self.wallet.height += 10
        self.worker.step()
        self.assertEqual(self.status(), "paid")

    def test_a_lost_database_stops_the_payments(self):
        self.claim()
        self.worker.step()
        self.wallet.mine()
        self.store.run("DELETE FROM payments")
        self.store.run("UPDATE rewards SET status='open', txid=NULL")
        self.claim()
        self.worker.step()
        self.assertEqual((self.status(), len(self.wallet.sends)), ("queued", 1))
        self.assertIn("belong to no reward", self.worker.problem)

    def test_waits_without_paying(self):
        self.claim()
        for set_, clear in (
            (lambda: setattr(self.wallet, "behind", True), lambda: setattr(self.wallet, "behind", False)),
            (lambda: setattr(self.wallet, "enough", False), lambda: setattr(self.wallet, "enough", True)),
            (lambda: setattr(self.wallet, "transactions", 2), lambda: setattr(self.wallet, "transactions", 1)),
            (lambda: (self.config.data / "paused").touch(), lambda: (self.config.data / "paused").unlink()),
        ):
            set_()
            self.worker.step()
            self.assertEqual((self.status(), self.wallet.sends), ("queued", []))
            clear()
        self.worker.step()
        self.assertEqual(self.status(), "sent")


class HttpTest(Base):
    def setUp(self):
        super().setUp()
        self.height = 5_000
        self.resolved = (SHORT, FULL)

        def resolve(config, wallet, text):
            if isinstance(self.resolved, Exception):
                raise self.resolved
            return self.resolved

        self.app = r.App(self.config, self.store, self.wallet, self.worker, height=lambda c: self.height, resolve=resolve)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), r.make_handler(self.app))
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        super().tearDown()

    def ask(self, path, body=None, origin="https://zoka.network", ip="1.2.3.4"):
        request = urllib.request.Request(
            f"http://127.0.0.1:{self.server.server_port}/rewards/{path}",
            data=None if body is None else json.dumps(body).encode(),
            headers={"Content-Type": "application/json", "CF-Connecting-IP": ip, **({"Origin": origin} if origin else {})})
        try:
            with urllib.request.urlopen(request, timeout=10) as reply:
                return reply.status, json.loads(reply.read()), reply.headers
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read()), exc.headers

    def test_check_then_claim_then_follow(self):
        body = {"code": CODE.lower(), "address": f" {SHORT} "}
        status, answer, headers = self.ask("check", body)
        self.assertEqual((status, answer["amount"], answer["short_address"], answer["status"]), (200, "15,000", SHORT, "open"))
        self.assertEqual(headers["Access-Control-Allow-Origin"], "https://zoka.network")
        self.assertEqual(self.status(), "open")
        self.assertEqual(self.ask("claim", body)[1]["status"], "queued")
        self.worker.step()
        # The same code again, whatever the address: only where the payment is.
        status, answer, _ = self.ask("claim", {"code": CODE, "address": "ZQ" + "c" * 61})
        self.assertEqual((status, answer["status"], answer["txid"]), (200, "sent", f"{1:064x}"))
        self.assertNotIn(SHORT, json.dumps(answer))
        self.assertEqual(self.store.find(CODE)["short_address"], SHORT)

    def test_the_amount_is_not_the_pages_to_choose(self):
        self.ask("claim", {"code": OTHER, "address": SHORT, "amount": "15,000"})
        self.worker.step()
        self.assertEqual(self.wallet.sends[0][1], 250 * r.ATOMS)

    def test_only_between_its_blocks(self):
        for height, status, state in ((4_999, 403, "before"), (20_000, 403, "closed"), (None, 503, "unavailable")):
            self.height = height
            self.assertEqual(self.ask("status")[1]["state"], state)
            self.assertEqual(self.ask("claim", {"code": CODE, "address": SHORT})[0], status)
        self.height = 5_000
        (self.config.data / "paused").touch()
        self.assertEqual(self.ask("claim", {"code": CODE, "address": SHORT})[0], 503)
        self.assertEqual(self.status(), "open")

    def test_a_refused_address_leaves_the_code_unused(self):
        for problem, status in ((r.AddressRefused("no"), 400), (r.WalletError("node down"), 503)):
            self.resolved = problem
            self.assertEqual(self.ask("claim", {"code": CODE, "address": SHORT})[0], status)
        self.assertEqual(self.ask("claim", {"code": CODE, "address": "0x12"})[0], 400)
        self.assertEqual(self.status(), "open")

    def test_guessing_codes_is_cut_short(self):
        for _ in range(10):
            self.assertEqual(self.ask("check", {"code": "ZC-0000-0000-0000"})[0], 404)
        self.assertEqual(self.ask("check", {"code": CODE, "address": SHORT})[0], 429)
        self.assertEqual(self.ask("check", {"code": CODE, "address": SHORT}, ip="5.6.7.8")[0], 200)
        for _ in range(20):
            last = self.ask("check", {"code": CODE, "address": SHORT}, ip="9.9.9.9")[0]
        self.assertEqual((last, self.ask("check", {"code": CODE}, ip="9.9.9.9")[0]), (200, 429))

    def test_other_pages_and_bad_requests(self):
        self.assertEqual(self.ask("claim", {"code": CODE, "address": SHORT}, origin="https://zoka.example")[0], 403)
        self.assertEqual(self.ask("claim", {"code": CODE, "address": SHORT}, origin=None)[0], 403)
        self.assertEqual(self.ask("claim", ["x"])[0], 400)
        self.assertEqual(self.ask("claim", {"code": "x" * 9000})[0], 413)
        self.assertEqual(self.ask("nothing", {})[0], 404)
        self.assertEqual(self.status(), "open")


class ResolveTest(unittest.TestCase):
    class Parser:
        def parse(self, text):
            return {SHORT: {"valid": True, "kind": "short", "short_address": SHORT},
                    FULL: {"valid": True, "kind": "full", "short_address": SHORT},
                    "tagged": {"valid": True, "kind": "integrated", "short_address": SHORT}}.get(text, {"valid": False})

    def reply(self, address):
        class Reply:
            status = 200
            __enter__ = lambda s: s
            __exit__ = lambda s, *a: None
            read = lambda s, n: json.dumps({"address": address}).encode()
        return lambda url, timeout: Reply()

    def test_the_full_address_must_be_the_short_ones(self):
        config, parser = r.Config(data=Path(".")), self.Parser()
        self.assertEqual(r.resolve(config, parser, SHORT, self.reply(FULL)), (SHORT, FULL))
        self.assertEqual(r.resolve(config, parser, FULL, None), (SHORT, FULL))
        with self.assertRaises(r.WalletError):
            r.resolve(config, parser, SHORT, self.reply("Z" * 1700))
        for bad in ("tagged", "nonsense"):
            with self.assertRaises(r.AddressRefused):
                r.resolve(config, parser, bad, None)


if __name__ == "__main__":
    unittest.main()
