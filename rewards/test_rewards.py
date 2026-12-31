"""python -m unittest -v test_rewards"""

import contextlib
import io
import json
import signal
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
        self.atoms, self.held, self.broken, self.gate = 20_000 * r.ATOMS, 0, None, None

    def balance(self):
        if self.broken:
            raise r.WalletError(self.broken)
        self.pending = {t: e for t, e in self.pending.items() if e > self.height}
        return {"node_behind": self.behind, "spendable_atoms": self.atoms, "reserved_atoms": self.held, "height": self.height, "pending_payments": [{"txid": t, "expiry_height": e} for t, e in self.pending.items()]}

    def outgoing(self):
        return {"height": self.height, "node_behind": self.behind}, {t: {"height": h} for t, h in self.mined.items()}

    def estimate(self, atoms):
        return {"enough": self.enough, "transactions": self.transactions}

    def send(self, to, atoms, memo):
        if self.mode == "refused":
            raise r.WalletError("send: conflicting mempool nullifier")
        txid = f"{len(self.sends) + 1:064x}"
        self.sends.append((to, atoms, memo))
        if self.gate:
            self.gate[0].set()
            self.gate[1].wait(10)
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
        for mark in "\u2010\u2011\u2013\u2212\u00a0\u200b":
            self.assertEqual(r.normalize_code(f"\u200bZC-0123-4567-89AB.".replace("-", mark)), "ZC-0123-4567-89AB")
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

    def test_says_from_the_first_day_whether_it_can_pay(self):
        self.wallet.atoms = 15_000 * r.ATOMS
        self.worker.step()
        self.assertIn("15,000 ZOKA to spend and 15,250 are still to be paid", self.worker.problem)
        self.wallet.atoms, self.wallet.held = 15_251 * r.ATOMS, 250 * r.ATOMS
        self.worker.step()  # the wallet is not read at every pass
        self.assertIsNotNone(self.worker.problem)
        self.worker.look_at -= r.IDLE_LOOK_SECONDS
        self.worker.moved_at -= r.DELAYED_SECONDS + 1
        self.assertTrue(self.worker.delayed())  # nobody waits, but it could not pay
        self.worker.step()
        self.assertIsNone(self.worker.problem)
        self.assertFalse(self.worker.delayed())
        self.wallet.broken = "balance: Permission denied"
        self.worker.look_at -= r.IDLE_LOOK_SECONDS
        self.worker.step()
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            r.main(["summary", "--data", self.dir.name])
        self.assertIn("wallet: 15,251 ZOKA to spend and 250 held until its last payment is in a block, at block 100, read 0 minutes ago", out.getvalue())
        self.assertIn("waiting: balance: Permission denied", out.getvalue())

    def test_once_closed_only_the_claimed_rewards_are_owed(self):
        self.claim()
        self.assertEqual((self.store.owed(), self.store.owed(closed=True)), (15_250 * r.ATOMS, 15_000 * r.ATOMS))
        self.worker.step(), self.wallet.mine(), self.worker.step()
        self.wallet.height, self.wallet.atoms = self.config.closes_at, 0
        self.worker.step(), self.worker.step()
        self.assertEqual((self.status(), self.worker.problem), ("paid", None))

    def test_says_when_the_payments_stand_still(self):
        def later():
            self.worker.moved_at -= r.DELAYED_SECONDS + 1

        later(), self.worker.step()
        self.assertFalse(self.worker.delayed())  # nobody waits
        self.claim(), later(), self.worker.step()
        self.assertFalse(self.worker.delayed())  # it was sent
        later(), self.worker.step()
        self.assertTrue(self.worker.delayed())
        self.wallet.mine(), self.worker.step()
        self.assertFalse(self.worker.delayed())
        self.claim(OTHER, 2.0)
        self.wallet.broken = "balance: Permission denied"
        later(), self.worker.step()
        self.assertTrue(self.worker.delayed())

    def test_a_stop_waits_for_the_payment_being_made(self):
        self.claim()
        self.wallet.gate = threading.Event(), threading.Event()
        server = ThreadingHTTPServer(("127.0.0.1", 0), r.make_handler(r.App(self.config, self.store, self.wallet, self.worker)))
        before = [signal.getsignal(s) for s in (signal.SIGINT, signal.SIGTERM)]

        def stop():
            self.wallet.gate[0].wait(10)
            signal.raise_signal(signal.SIGINT)
            time.sleep(0.8)
            self.wallet.gate[1].set()

        threading.Thread(target=stop, daemon=True).start()
        try:
            r.serve(server, self.worker)
        finally:
            for number, handler in zip((signal.SIGINT, signal.SIGTERM), before):
                signal.signal(number, handler)
        self.assertEqual((self.status(), len(self.wallet.sends)), ("sent", 1))


class HttpTest(Base):
    def setUp(self):
        super().setUp()
        self.height = 5_000
        self.resolved = (SHORT, FULL)

        def resolve(config, wallet, text):
            self.asked = text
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
        body = {"code": CODE.lower(), "address": f" {SHORT[:9]}\n\u200b{SHORT[9:]} "}
        status, answer, headers = self.ask("check", body)
        self.assertEqual(self.asked, SHORT)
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

    def test_many_at_once_wait_for_their_turn(self):
        for _ in range(r.ADDRESS_CHECKS):
            self.app.checks.acquire()
        threading.Timer(0.3, self.app.checks.release).start()
        self.assertEqual(self.ask("claim", {"code": CODE, "address": SHORT})[0], 200)

    def test_says_when_payments_are_delayed(self):
        self.assertIs(self.ask("status")[1]["delayed"], False)
        self.assertIs(self.ask("claim", {"code": CODE, "address": SHORT})[1]["delayed"], False)
        self.worker.moved_at -= r.DELAYED_SECONDS + 1
        self.assertIs(self.ask("status")[1]["delayed"], True)
        self.assertIs(self.ask("check", {"code": CODE})[1]["delayed"], True)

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
        for size in (9_000, 60_000):
            self.assertEqual(self.ask("claim", {"code": "x" * size})[0], 413)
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
