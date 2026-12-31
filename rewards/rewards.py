#!/usr/bin/env python3
"""Zoka bug bounty rewards: a claim code and an address, and the reward is paid.

It runs next to a mainnet node, behind the Cloudflare tunnel of
api.zoka.network, which sends it the paths under /rewards/. Only the Python
standard library is used.

- Each Season 1 winner has a one-time code. The service knows only the codes'
  SHA-256, each with its fixed amount: the page cannot ask for another one.
- Claims are taken between two mainnet blocks (--opens-at, --closes-at).
- Payments leave one at a time from a wallet that holds only the season's
  rewards, never from the Community treasury itself.

A reward is never paid twice. The wallet engine writes a payment to its file
before it leaves, so after any error or cut the worker can tell what happened:
the payment is in the wallet (pending or mined), or it never left. It pays
again only in the second case, or when the payment expired without a block.
And it stops if the wallet shows a payment that belongs to no reward, which
is what a lost or restored database looks like.
"""

from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import os
import re
import signal
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Callable, Optional

ATOMS = 1_000_000
CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
ADDRESS = re.compile(r"^[1-9A-HJ-NP-Za-km-z]{40,3000}$")
# Blanks, and the characters nobody sees that a copied address may carry.
UNSEEN = re.compile("[\\s\u200b-\u200f\u2060\ufeff]")
REF = re.compile(r"^[A-Za-z0-9._#:-]{1,64}$")
MAX_BODY = 8192
# Read of a body too big before it is refused, and the seconds a body may take.
MAX_DRAIN = 1 << 16
BODY_TIMEOUT = 5
SOCKET_TIMEOUT = 30
# Address checks that may wait on the node at once, and how long one more waits
# for its turn: only a winner's own code gets this far.
ADDRESS_CHECKS = 8
ADDRESS_CHECK_SECONDS = 30
# Blocks on top of a payment before it counts as paid for good.
CONFIRMATIONS = 10
# The blocks a payment is good for, as the engine sets it.
PAYMENT_LIFETIME = 30
# Blocks past a payment's expiry before it is taken as never mined.
EXPIRY_MARGIN = 10
# How often the wallet is read while nobody claims (more often while it cannot
# pay), and how long the payments may stand still before the page and the
# status say they are delayed.
IDLE_LOOK_SECONDS, PROBLEM_LOOK_SECONDS = 3600, 300
DELAYED_SECONDS = 45 * 60
ENGINE_ENV = ("ZOKA_MAINNET_OPENING", "ZOKA_CHECKPOINT_AUTHORITY_FILE", "ZOKA_PRE_GENESIS", "SYSTEMROOT")


def log(message: str) -> None:
    print(time.strftime("%Y-%m-%d %H:%M:%S"), message, flush=True)


def format_zoka(atoms: int) -> str:
    whole, frac = divmod(int(atoms), ATOMS)
    rest = f"{frac:06d}".rstrip("0")
    return f"{whole:,}.{rest}" if rest else f"{whole:,}"


def normalize_code(text: str) -> Optional[str]:
    """`ZC-XXXX-XXXX-XXXX`, as src/lib/bounty-meta.ts writes it, or None."""
    body = re.sub(r"[^0-9A-Z]", "", str(text).upper())
    if body.startswith("ZC"):
        body = body[2:]
    body = body.replace("O", "0").replace("I", "1").replace("L", "1")
    if len(body) != 12 or any(c not in CROCKFORD for c in body):
        return None
    return f"ZC-{body[:4]}-{body[4:8]}-{body[8:]}"


def code_hash(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def masked(address: Optional[str]) -> Optional[str]:
    return f"{address[:8]}…{address[-6:]}" if address else None


@dataclass
class Config:
    data: Path
    network: str = "mainnet"
    zoka: str = "/usr/local/bin/zoka-mainnet"
    api: str = "http://127.0.0.1:9240"
    wallet: str = "rewards"
    opens_at: int = 5_000
    closes_at: int = 20_000
    origins: tuple[str, ...] = ("https://zoka.network", "https://www.zoka.network")
    password: str = field(default="", repr=False)


# ── Storage ─────────────────────────────────────────────────────────────────


class Store:
    """The rewards in SQLite: open → queued → sending → sent → paid."""

    def __init__(self, path: Path):
        self.lock = threading.Lock()
        self.db = sqlite3.connect(str(path), check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        # A claim or a payment that was written survives a power cut.
        self.db.execute("PRAGMA synchronous=FULL")
        self.db.executescript(
            """CREATE TABLE IF NOT EXISTS rewards (
                code_sha256 TEXT PRIMARY KEY,
                ref TEXT NOT NULL UNIQUE,
                amount_atoms INTEGER NOT NULL CHECK (amount_atoms > 0),
                status TEXT NOT NULL DEFAULT 'open',
                short_address TEXT,
                address TEXT,
                claimed_at REAL,
                txid TEXT,
                expiry INTEGER,
                height INTEGER
            );
            CREATE TABLE IF NOT EXISTS payments (
                txid TEXT PRIMARY KEY,
                ref TEXT NOT NULL,
                seen_at REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS facts (name TEXT PRIMARY KEY, value TEXT NOT NULL);"""
        )

    def close(self) -> None:
        with self.lock:
            self.db.close()

    def one(self, sql: str, *values) -> Optional[dict]:
        with self.lock:
            row = self.db.execute(sql, values).fetchone()
        return dict(row) if row else None

    def run(self, sql: str, *values) -> int:
        with self.lock:
            return self.db.execute(sql, values).rowcount

    def load(self, codes: list[dict]) -> int:
        """Adds the rewards of hashes.json, all or none. The ones it has are left as they are."""
        rows = []
        for item in codes:
            digest, ref, amount = item.get("codeSha256"), item.get("ref"), item.get("amount")
            if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
                raise ValueError("codeSha256 must be 64 lowercase hex characters")
            if not isinstance(ref, str) or not REF.match(ref):
                raise ValueError("ref must be a short reference")
            if not isinstance(amount, str) or not re.fullmatch(r"[1-9][0-9]{0,2}(,[0-9]{3})*|[1-9][0-9]*", amount):
                raise ValueError(f"amount of {ref} must be whole ZOKA, such as 15,000")
            rows.append((digest, ref, int(amount.replace(",", "")) * ATOMS))
        added = 0
        with self.lock:
            self.db.execute("BEGIN IMMEDIATE")
            try:
                for digest, ref, atoms in rows:
                    known = self.db.execute("SELECT * FROM rewards WHERE code_sha256=? OR ref=?", (digest, ref)).fetchall()
                    if known:
                        if len(known) != 1 or (known[0]["code_sha256"], known[0]["ref"], known[0]["amount_atoms"]) != (digest, ref, atoms):
                            raise ValueError(f"{ref} is loaded already with another code or amount")
                        continue
                    self.db.execute("INSERT INTO rewards(code_sha256,ref,amount_atoms) VALUES(?,?,?)", (digest, ref, atoms))
                    added += 1
                self.db.execute("COMMIT")
            except Exception:
                self.db.execute("ROLLBACK")
                raise
        return added

    def find(self, code: str) -> Optional[dict]:
        return self.one("SELECT * FROM rewards WHERE code_sha256=?", code_hash(code))

    def claim(self, code: str, short: str, full: str, now: float) -> bool:
        """Takes the reward once: two requests at the same time cannot both do it."""
        return self.run(
            "UPDATE rewards SET status='queued', short_address=?, address=?, claimed_at=? WHERE code_sha256=? AND status='open'",
            short, full, now, code_hash(code),
        ) == 1

    def in_flight(self) -> Optional[dict]:
        return self.one("SELECT * FROM rewards WHERE status='sending' LIMIT 1")

    def next_queued(self) -> Optional[dict]:
        return self.one("SELECT * FROM rewards WHERE status='queued' ORDER BY claimed_at, ref LIMIT 1")

    def sent(self) -> list[dict]:
        with self.lock:
            return [dict(r) for r in self.db.execute("SELECT * FROM rewards WHERE status='sent' ORDER BY claimed_at")]

    def known_txids(self) -> set[str]:
        with self.lock:
            return {r[0] for r in self.db.execute("SELECT txid FROM payments")}

    def set_status(self, ref: str, status: str) -> None:
        self.run("UPDATE rewards SET status=? WHERE ref=?", status, ref)

    def set_sent(self, ref: str, txid: str, expiry: Optional[int], now: float) -> None:
        with self.lock:
            self.db.execute("BEGIN IMMEDIATE")
            self.db.execute("INSERT OR IGNORE INTO payments(txid,ref,seen_at) VALUES(?,?,?)", (txid, ref, now))
            self.db.execute("UPDATE rewards SET status='sent', txid=?, expiry=?, height=NULL WHERE ref=?", (txid, expiry, ref))
            self.db.execute("COMMIT")

    def ahead_of(self, row: dict) -> int:
        found = self.one(
            "SELECT COUNT(*) AS n FROM rewards WHERE status='sending' OR (status='queued' AND (claimed_at, ref) < (?, ?))",
            row["claimed_at"], row["ref"],
        )
        return found["n"] if found else 0

    def summary(self) -> list[dict]:
        with self.lock:
            return [dict(r) for r in self.db.execute(
                "SELECT status, COUNT(*) AS rewards, SUM(amount_atoms) AS atoms FROM rewards GROUP BY status")]

    def owed(self, closed: bool = False) -> int:
        """What the wallet still has to pay: until claims close, also what nobody claimed."""
        due = ("queued", "sending") if closed else ("open", "queued", "sending")
        return sum(row["atoms"] for row in self.summary() if row["status"] in due)

    def note(self, name: str, value) -> None:
        self.run("INSERT INTO facts(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value", name, json.dumps(value))

    def noted(self, name: str):
        row = self.one("SELECT value FROM facts WHERE name=?", name)
        return json.loads(row["value"]) if row else None


# ── The wallet engine and the node ──────────────────────────────────────────


class WalletError(Exception):
    pass


def last_json_line(output: str) -> Optional[dict]:
    """The engine's answer: its last line holding a JSON object."""
    for line in reversed(output.splitlines()):
        if line.strip().startswith("{"):
            try:
                value = json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(value, dict):
                return value
    return None


class Wallet:
    """`zoka quantic-pq-wallet`, the engine ZSilent uses, run for each step."""

    def __init__(self, config: Config, run: Callable[..., subprocess.CompletedProcess] = subprocess.run):
        self.config, self._run = config, run

    def _call(self, action: str, extra: list[str], timeout: int, wallet: bool = True) -> dict:
        c = self.config
        args = [c.zoka, "quantic-pq-wallet", action, "--network", c.network, "--json"]
        if wallet:
            args += ["--dir", str(c.data), "--name", c.wallet, "--password-env", "REWARDS_PASSWORD", "--api", c.api]
        env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "HOME": str(c.data)}
        env.update({k: os.environ[k] for k in ENGINE_ENV if k in os.environ})
        if wallet:
            env["REWARDS_PASSWORD"] = c.password
        try:
            done = self._run(args + extra, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, env=env)
        except (subprocess.TimeoutExpired, OSError) as exc:
            raise WalletError(f"{action}: {type(exc).__name__}") from exc
        if done.returncode != 0:
            reason = (done.stderr or done.stdout or f"exit {done.returncode}").strip().splitlines()
            raise WalletError(f"{action}: {reason[-1] if reason else 'failed'}")
        reply = last_json_line(done.stdout or "")
        if reply is None:
            raise WalletError(f"{action}: unreadable reply")
        return reply

    def balance(self) -> dict:
        return self._call("balance", [], 600)

    def outgoing(self) -> tuple[dict, dict[str, dict]]:
        """The payments that left the wallet and are in a block, by txid."""
        reply = self._call("history", [], 600)
        return reply, {t["txid"]: t for t in reply.get("transactions", []) if t.get("kind") == "sent"}

    def estimate(self, atoms: int) -> dict:
        return self._call("estimate-fee", ["--amount", plain(atoms)], 600)

    def send(self, to: str, atoms: int, memo: str) -> dict:
        return self._call("send", ["--to", to, "--amount", plain(atoms), "--memo", memo], 900)

    def parse(self, address: str) -> dict:
        return self._call("parse-address", ["--address", address], 30, wallet=False)


def plain(atoms: int) -> str:
    return format_zoka(atoms).replace(",", "")


def node_height(config: Config, opener: Callable = urllib.request.urlopen) -> Optional[int]:
    try:
        with opener(f"{config.api}/status", timeout=5) as reply:
            height = json.loads(reply.read(1 << 20)).get("height")
        return height if isinstance(height, int) else None
    except (OSError, ValueError):
        return None


class AddressRefused(Exception):
    pass


def resolve(config: Config, wallet: Wallet, text: str, opener: Callable = urllib.request.urlopen) -> tuple[str, str]:
    """(short, full) of an address of this network. The full one is what gets
    paid, checked against the short one, so nothing is looked up afterwards."""
    found = wallet.parse(text)
    if found.get("valid") is not True:
        raise AddressRefused("That is not a Zoka mainnet address. Copy it again from your wallet: it starts with ZQ.")
    if found.get("kind") == "integrated":
        raise AddressRefused("That is an exchange deposit address. Use the address of your own wallet.")
    short = found.get("short_address")
    if not isinstance(short, str):
        raise WalletError("parse-address: no short address")
    if found.get("kind") == "full":
        return short, text
    try:
        with opener(f"{config.api}/address/{urllib.parse.quote(short)}", timeout=ADDRESS_CHECK_SECONDS) as reply:
            full = json.loads(reply.read(1 << 20)).get("address")
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            raise AddressRefused(
                "The network does not know that address yet. Open your wallet, wait until it is in step, and try again in a few minutes."
            ) from exc
        raise WalletError(f"node API: {exc.code}") from exc
    except (OSError, ValueError) as exc:
        raise WalletError(f"node API: {exc}") from exc
    checked = wallet.parse(full) if isinstance(full, str) and ADDRESS.match(full) else {}
    if checked.get("kind") != "full" or checked.get("short_address") != short:
        raise WalletError("the node answered another address")
    return short, full


# ── The worker: pays the queue, one at a time ──────────────────────────────


class Worker:
    def __init__(self, config: Config, store: Store, wallet: Wallet):
        self.config, self.store, self.wallet = config, store, wallet
        self.stop, self.wake = threading.Event(), threading.Event()
        self.problem: Optional[str] = None
        self.moved_at = time.time()
        self.look_at = 0.0

    def set_problem(self, reason: Optional[str]) -> None:
        if reason != self.problem:
            log(f"waiting: {reason}" if reason else "going on")
            self.store.note("problem", reason)
        self.problem = reason

    def hold(self, reason: str, wait: float) -> float:
        self.set_problem(reason)
        return wait

    def delayed(self) -> bool:
        """For a while no payment has left or been mined with someone waiting, or none could be made."""
        return time.time() - self.moved_at > DELAYED_SECONDS

    def read_wallet(self) -> dict:
        balance = self.wallet.balance()
        self.store.note("wallet", {"atoms": balance.get("spendable_atoms"), "held": balance.get("reserved_atoms"),
                                   "height": balance.get("height"), "at": time.time()})
        return balance

    def look(self) -> None:
        """Reads the wallet while nobody claims. The log and `summary` say from
        the first day whether it can pay, and the first claim finds it in step."""
        try:
            balance = self.read_wallet()
        except WalletError as exc:
            return self.set_problem(str(exc))
        closed = int(balance.get("height") or 0) >= self.config.closes_at
        have, owed = int(balance.get("spendable_atoms") or 0), self.store.owed(closed)
        if have < owed:
            return self.set_problem(f"the wallet has {format_zoka(have)} ZOKA to spend and {format_zoka(owed)} are still to be paid")
        if self.look_at == 0 or self.problem:
            log(f"the wallet is ready: {format_zoka(have)} ZOKA to spend, {format_zoka(owed)} still to be paid")
        self.set_problem(None)

    def step(self) -> float:
        """One pass. Returns how long to wait before the next one."""
        flying, waiting = self.store.in_flight(), self.store.sent()
        queued = self.store.next_queued()
        if not (flying or waiting or queued):
            now = time.time()
            if now - self.look_at >= (PROBLEM_LOOK_SECONDS if self.problem else IDLE_LOOK_SECONDS):
                self.look()
                self.look_at = now
            if not self.problem:
                self.moved_at = now
            return 60
        if (self.config.data / "paused").exists():
            return self.hold("paused by the file 'paused'", 30)
        try:
            balance = self.read_wallet()
            history, outgoing = self.wallet.outgoing()
        except WalletError as exc:
            return self.hold(str(exc), 30)
        if balance.get("node_behind") or history.get("node_behind"):
            return self.hold("the wallet is reading the chain", 15)
        height = int(history["height"])
        pending = {p["txid"]: p.get("expiry_height") for p in balance.get("pending_payments") or []}
        known = self.store.known_txids()
        strangers = sorted((set(pending) | set(outgoing)) - known)

        if flying:
            # A send that ended badly, or a service that stopped in the middle.
            # One payment is made at a time, so one that no reward has is its.
            if len(strangers) == 1:
                txid = strangers[0]
                expiry = pending.get(txid) or int(outgoing[txid]["height"]) + PAYMENT_LIFETIME
                self.store.set_sent(flying["ref"], txid, expiry, time.time())
                self.moved_at = time.time()
                log(f"{flying['ref']}: its payment had left, tx {txid[:16]}")
                return 1
            if not strangers:
                self.store.set_status(flying["ref"], "queued")
                log(f"{flying['ref']}: nothing left the wallet, back to the queue")
                return 5
        if strangers:
            return self.hold(f"{len(strangers)} payments of this wallet belong to no reward: check the database", 300)

        for row in waiting:
            mined = outgoing.get(row["txid"])
            if mined:
                if height - int(mined["height"]) + 1 >= CONFIRMATIONS:
                    self.store.run("UPDATE rewards SET status='paid', height=? WHERE ref=?", mined["height"], row["ref"])
                    self.moved_at = time.time()
                    log(f"{row['ref']}: paid in block {mined['height']}")
                elif row["height"] != mined["height"]:
                    self.store.run("UPDATE rewards SET height=? WHERE ref=?", mined["height"], row["ref"])
                    self.moved_at = time.time()
            elif row["txid"] not in pending and row["expiry"] and height > int(row["expiry"]) + EXPIRY_MARGIN:
                self.store.set_status(row["ref"], "queued")
                log(f"{row['ref']}: tx {row['txid'][:16]} expired without a block, back to the queue")
            elif row["height"] is not None:
                self.store.run("UPDATE rewards SET height=NULL WHERE ref=?", row["ref"])

        if pending or not queued:
            self.set_problem(None)
            return 15
        try:
            quote = self.wallet.estimate(queued["amount_atoms"])
        except WalletError as exc:
            return self.hold(str(exc), 30)
        if quote.get("enough") is not True:
            return self.hold("the rewards wallet cannot cover the next payment", 60)
        if quote.get("transactions") != 1:
            return self.hold("the next payment needs several transactions: join the wallet's notes first", 300)
        self.set_problem(None)
        ref = queued["ref"]
        self.store.set_status(ref, "sending")
        try:
            reply = self.wallet.send(queued["address"], queued["amount_atoms"], f"Zoka bug bounty {ref}")
            txid = reply.get("txid")
        except WalletError as exc:
            log(f"{ref}: {exc}")
            return 5  # the next pass finds out what became of it
        if isinstance(txid, str) and re.fullmatch(r"[0-9a-f]{64}", txid):
            self.store.set_sent(ref, txid, int(reply.get("height") or height) + PAYMENT_LIFETIME, time.time())
            self.moved_at = time.time()
            log(f"{ref}: sent {format_zoka(queued['amount_atoms'])} ZOKA, tx {txid[:16]}")
        return 5

    def run(self) -> None:
        while not self.stop.is_set():
            try:
                wait = self.step()
            except Exception as exc:  # the worker never dies
                wait = self.hold(f"worker: {exc!r}", 30)
            self.wake.wait(wait)
            self.wake.clear()


# ── HTTP ────────────────────────────────────────────────────────────────────


def ip_key(ip: str) -> str:
    """The client: an IPv4 address, or the /64 of an IPv6 one."""
    try:
        address = ipaddress.ip_address(ip.strip())
    except ValueError:
        return "invalid"
    if address.version == 6:
        if address.ipv4_mapped:
            return str(address.ipv4_mapped)
        return str(ipaddress.ip_network(f"{address}/64", strict=False))
    return str(address)


class Limiter:
    def __init__(self, limit: int, seconds: int):
        self.limit, self.seconds = limit, seconds
        self.hits: dict[str, list[float]] = {}
        self.lock = threading.Lock()

    def full(self, key: str, now: float) -> bool:
        with self.lock:
            return len([t for t in self.hits.get(key, []) if now - t < self.seconds]) >= self.limit

    def add(self, key: str, now: float) -> None:
        with self.lock:
            self.hits[key] = [t for t in self.hits.get(key, []) if now - t < self.seconds] + [now]
            if len(self.hits) > 10_000:
                self.hits = {k: v for k, v in self.hits.items() if now - v[-1] < self.seconds}


@dataclass
class App:
    config: Config
    store: Store
    wallet: Wallet
    worker: Worker
    height: Callable[[Config], Optional[int]] = node_height
    resolve: Callable[[Config, Wallet, str], tuple[str, str]] = resolve
    # Every request, and the ones whose code does not exist: 60 random bits
    # cannot be guessed at this pace.
    requests: Limiter = field(default_factory=lambda: Limiter(20, 60))
    misses: Limiter = field(default_factory=lambda: Limiter(10, 3600))
    checks: threading.BoundedSemaphore = field(default_factory=lambda: threading.BoundedSemaphore(ADDRESS_CHECKS))


def reward_body(app: App, row: dict) -> dict:
    status = row["status"]
    return {
        "ref": row["ref"],
        "amount": format_zoka(row["amount_atoms"]),
        "status": "queued" if status == "sending" else status,
        "ahead": app.store.ahead_of(row) if status == "queued" else 0,
        "delayed": status in ("queued", "sending", "sent") and app.worker.delayed(),
        "to": masked(row["short_address"]),
        "txid": row["txid"] if status in ("sent", "paid") else None,
        "height": row["height"] if status in ("sent", "paid") else None,
    }


def window(app: App) -> dict:
    height = app.height(app.config)
    paused = (app.config.data / "paused").exists()
    c = app.config
    state = ("unavailable" if height is None else "before" if height < c.opens_at
             else "closed" if height >= c.closes_at else "paused" if paused else "open")
    return {"state": state, "height": height, "opens_at": c.opens_at, "closes_at": c.closes_at, "delayed": app.worker.delayed()}


def make_handler(app: App):
    class Handler(BaseHTTPRequestHandler):
        server_version, sys_version = "zoka-rewards", ""
        timeout = SOCKET_TIMEOUT

        def log_message(self, fmt, *args):  # no access log: no IPs in the journal
            return

        def cors(self) -> dict:
            origin = self.headers.get("Origin", "")
            allowed = {"Access-Control-Allow-Origin": origin} if origin in app.config.origins else {}
            return {**allowed, "Vary": "Origin"}

        def reply(self, status: int, body: dict) -> None:
            data = json.dumps(body).encode()
            self.send_response(status)
            for key, value in {
                "Content-Type": "application/json", "Content-Length": str(len(data)), "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff", **self.cors(),
            }.items():
                self.send_header(key, value)
            self.end_headers()
            self.wfile.write(data)

        def refuse(self, status: int, error: str, where: Optional[str] = None) -> None:
            self.reply(status, {"error": error, **({"field": where} if where else {})})

        def do_OPTIONS(self):
            self.send_response(204)
            for key, value in {**self.cors(), "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                               "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600"}.items():
                self.send_header(key, value)
            self.end_headers()

        def do_GET(self):
            if urllib.parse.urlsplit(self.path).path == "/rewards/status":
                return self.reply(200, window(app))
            return self.refuse(404, "not found")

        def body(self) -> Optional[bytes]:
            """The request's body, or None if its size is wrong. It is read before
            any answer: a connection closed on unread bytes can lose the answer."""
            try:
                length = max(0, int(self.headers.get("Content-Length", "0")))
            except ValueError:
                length = 0
            self.connection.settimeout(BODY_TIMEOUT)
            data = self.rfile.read(min(length, MAX_DRAIN))
            self.connection.settimeout(SOCKET_TIMEOUT)
            return data if 0 < length <= MAX_BODY else None

        def do_POST(self):
            raw = self.body()
            path = urllib.parse.urlsplit(self.path).path
            if path not in ("/rewards/check", "/rewards/claim"):
                return self.refuse(404, "not found")
            if self.headers.get("Origin", "") not in app.config.origins:
                return self.refuse(403, "Use the form on zoka.network.")
            ip, now = ip_key(self.headers.get("CF-Connecting-IP") or self.client_address[0]), time.time()
            if app.requests.full(ip, now):
                return self.refuse(429, "Too many tries. Wait a minute.")
            app.requests.add(ip, now)
            if app.misses.full(ip, now):
                return self.refuse(429, "Too many codes that do not exist. Try again in an hour.")
            if raw is None:
                return self.refuse(413, "The request is too big.")
            try:
                body = json.loads(raw)
            except ValueError:
                return self.refuse(400, "Send JSON.")
            if "application/json" not in self.headers.get("Content-Type", "") or not isinstance(body, dict):
                return self.refuse(400, "Send JSON.")
            code = normalize_code(body.get("code", ""))
            if code is None:
                return self.refuse(400, "A claim code looks like ZC-XXXX-XXXX-XXXX.", "code")
            row = app.store.find(code)
            if row is None:
                app.misses.add(ip, now)
                return self.refuse(404, "This claim code is not valid. Check it and try again.", "code")
            # A code already used shows where its payment is, never pays again.
            if row["status"] != "open":
                return self.reply(200, reward_body(app, row))
            state = window(app)
            if state["state"] != "open":
                text = {
                    "before": f"Claims open at mainnet block {app.config.opens_at:,}.",
                    "closed": f"Claims closed at mainnet block {app.config.closes_at:,}.",
                }.get(state["state"], "Claims are not available right now. Your code is still good: try again later.")
                return self.refuse(503 if state["state"] in ("paused", "unavailable") else 403, text)
            address = body.get("address")
            address = UNSEEN.sub("", address) if isinstance(address, str) else ""
            if not ADDRESS.match(address):
                return self.refuse(400, "Paste your wallet's mainnet address. It starts with ZQ.", "address")
            if not app.checks.acquire(timeout=ADDRESS_CHECK_SECONDS):
                return self.refuse(503, "The service is busy. Try again in a minute.")
            try:
                short, full = app.resolve(app.config, app.wallet, address)
            except AddressRefused as exc:
                return self.refuse(400, str(exc), "address")
            except WalletError as exc:
                log(f"address check: {exc}")
                return self.refuse(503, "The network cannot be reached right now. Your code is still good: try again in a few minutes.")
            finally:
                app.checks.release()
            if path == "/rewards/check":
                return self.reply(200, {**reward_body(app, row), "short_address": short})
            if app.store.claim(code, short, full, now):
                log(f"{row['ref']}: claimed")
                app.worker.wake.set()
            return self.reply(200, reward_body(app, app.store.find(code) or row))

    return Handler


# ── Entry point ─────────────────────────────────────────────────────────────


def read_password() -> str:
    directory = os.environ.get("CREDENTIALS_DIRECTORY")
    if directory and (Path(directory) / "password").exists():
        return (Path(directory) / "password").read_text().strip()
    return os.environ.get("REWARDS_PASSWORD", "").strip()


def main(argv: Optional[list[str]] = None) -> int:
    p = argparse.ArgumentParser(description="Zoka bug bounty rewards")
    p.add_argument("action", choices=("serve", "load", "summary"))
    p.add_argument("file", nargs="?", help="load: the hashes.json made by codigos.mjs")
    p.add_argument("--data", default="/var/lib/zoka-rewards")
    p.add_argument("--network", default="mainnet")
    p.add_argument("--zoka", default=Config.zoka)
    p.add_argument("--api", default=Config.api)
    p.add_argument("--listen", default="127.0.0.1:9310")
    p.add_argument("--opens-at", type=int, default=Config.opens_at)
    p.add_argument("--closes-at", type=int, default=Config.closes_at)
    p.add_argument("--origin", action="append", help="page allowed to claim (default: zoka.network)")
    a = p.parse_args(argv)
    config = Config(data=Path(a.data), network=a.network, zoka=a.zoka, api=a.api, opens_at=a.opens_at,
                    closes_at=a.closes_at, origins=tuple(a.origin) if a.origin else Config.origins, password=read_password())
    store = Store(config.data / "rewards.sqlite")
    if a.action == "load":
        if not a.file:
            p.error("load needs the file")
        try:
            added = store.load(json.loads(Path(a.file).read_text(encoding="utf-8-sig"))["codes"])
        except (ValueError, KeyError, TypeError) as exc:
            print(f"nothing was loaded: {exc}", file=sys.stderr)
            return 1
        print(f"{added} rewards added")
    if a.action in ("load", "summary"):
        rows = store.summary()
        for row in rows:
            print(f"{row['status']:8} {row['rewards']:4} {format_zoka(row['atoms']):>12} ZOKA")
        print(f"{'total':8} {sum(r['rewards'] for r in rows):4} {format_zoka(sum(r['atoms'] for r in rows)):>12} ZOKA")
        seen, problem = store.noted("wallet"), store.noted("problem")
        if seen:
            held = f" and {format_zoka(seen['held'])} held until its last payment is in a block" if seen.get("held") else ""
            print(f"wallet: {format_zoka(seen['atoms'] or 0)} ZOKA to spend{held}, at block {seen['height']}, read {(time.time() - seen['at']) / 60:.0f} minutes ago")
        if problem:
            print(f"waiting: {problem}")
        return 0
    host, _, port = a.listen.rpartition(":")
    if not ipaddress.ip_address(host).is_loopback:
        p.error("--listen must be a loopback address: the tunnel brings the requests")
    if not config.password:
        p.error("the wallet password is needed (systemd credential 'password')")
    wallet = Wallet(config)
    worker = Worker(config, store, wallet)
    server = ThreadingHTTPServer((host, int(port)), make_handler(App(config, store, wallet, worker)))
    server.daemon_threads = True
    log(f"rewards on {a.listen}, claims from block {config.opens_at:,} to {config.closes_at:,}")
    serve(server, worker)
    return 0


def serve(server: ThreadingHTTPServer, worker: Worker) -> None:
    """Runs until it is told to stop, and then finishes the payment it is
    making: one cut between the wallet's file and the node is never sent, and
    everybody behind it waits until it expires."""
    paying = threading.Thread(target=worker.run, name="rewards-worker", daemon=True)

    def stop(*_) -> None:
        worker.stop.set()
        worker.wake.set()
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    paying.start()
    server.serve_forever()
    server.server_close()
    if paying.is_alive():
        log("stopping: finishing what the wallet is doing")
        paying.join()
    log("stopped")


if __name__ == "__main__":
    sys.exit(main())
