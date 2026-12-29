// @vitest-environment node
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as openpgp from "openpgp";
import { beforeAll, describe, expect, it } from "vitest";
import { leadingZeroBits, meetsDifficulty, sha256, solve, toHex } from "@/lib/bounty-pow";
import { newClaimCode, normalizeClaimCode } from "@/lib/bounty-meta";
import {
  BAN_AT_INVALID,
  equal,
  handle,
  mainnetHeightReader,
  readSession,
  type Config,
  type DB,
  type KV,
} from "../../workers/bounty/src/handler.ts";
import { MemoryDB } from "../../workers/bounty/src/memory-db.ts";
import { d1Database, type D1Like } from "../../workers/bounty/src/d1.ts";
import { readConfig, type Env } from "../../workers/bounty/src/env.ts";
import { encodeHeader } from "../../workers/bounty/src/mime.ts";
import { checkEncrypted, dearmor } from "../../workers/bounty/src/pgp.ts";

const root = path.resolve(__dirname, "../..");
const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2027, 0, 20, 12, 0, 0);
const ORIGIN = "https://zoka.network";
const ADMIN_TOKEN = "a-long-random-admin-token-for-the-tests-only-0123456789";

class MemoryKV implements KV {
  data = new Map<string, string>();
  async get(key: string) {
    return this.data.get(key) ?? null;
  }
  async put(key: string, value: string) {
    this.data.set(key, value);
  }
}

/** D1's few methods over node:sqlite, so d1.ts runs its real SQL on schema.sql. */
function sqliteD1(): D1Like {
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(path.join(root, "workers/bounty/schema.sql"), "utf8"));
  return {
    prepare(sql: string) {
      let values: unknown[] = [];
      const statement = {
        bind(...bound: unknown[]) {
          values = bound;
          return statement;
        },
        async first() {
          return db.prepare(sql).get(...values) ?? null;
        },
        async all() {
          return { results: db.prepare(sql).all(...values) };
        },
        async run() {
          return { meta: { changes: Number(db.prepare(sql).run(...values).changes) } };
        },
      };
      return statement as never;
    },
  };
}

let testKey: { publicKey: string; privateKey: string; keyId: string };
let otherKey: { publicKey: string };
let sealedReport: string;
let sealedPayout: string;

async function seal(text: string, armoredKey = testKey.publicKey) {
  const encryptionKeys = await openpgp.readKey({ armoredKey });
  const message = await openpgp.createMessage({ binary: new TextEncoder().encode(text) });
  return (await openpgp.encrypt({ message, encryptionKeys, format: "armored" })) as string;
}

beforeAll(async () => {
  const made = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "test@example.invalid" }], format: "armored" });
  const parsed = await openpgp.readKey({ armoredKey: made.publicKey });
  testKey = { publicKey: made.publicKey, privateKey: made.privateKey, keyId: (await parsed.getEncryptionKey()).getKeyID().toHex() };
  const other = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "other@example.invalid" }], format: "armored" });
  otherKey = { publicKey: other.publicKey };
  sealedReport = await seal("== Title ==\nsecret details of the report");
  sealedPayout = await seal(`ZQ${"3".repeat(61)}`);
});

interface GitHubUser {
  id: number;
  login: string;
  created_at: string;
}

function fakeGitHub(users: Map<string, GitHubUser>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url === "https://github.com/login/oauth/access_token") {
      const body = JSON.parse(String(init?.body));
      if (body.client_secret !== "client-secret" || !users.has(body.code)) return Response.json({ error: "bad_verification_code" });
      return Response.json({ access_token: `token-for-${body.code}`, token_type: "bearer", scope: "" });
    }
    if (url === "https://api.github.com/user") {
      const token = new Headers(init?.headers).get("Authorization")?.replace("Bearer token-for-", "") ?? "";
      const user = users.get(token);
      return user ? Response.json({ ...user, name: "Someone", email: null }) : new Response("unauthorized", { status: 401 });
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
  return { fetcher, calls };
}

function setup(overrides: Partial<Config> = {}, db: DB = new MemoryDB()) {
  const clock = { now: START };
  const mails: string[] = [];
  const sleeps: number[] = [];
  const users = new Map<string, GitHubUser>([
    ["old", { id: 1001, login: "ada", created_at: "2019-03-01T10:00:00Z" }],
    ["second", { id: 1002, login: "grace-h", created_at: "2018-05-01T10:00:00Z" }],
    ["young", { id: 2002, login: "fresh-account", created_at: new Date(START - 30 * DAY).toISOString() }],
  ]);
  const github = fakeGitHub(users);
  const height = { value: null as number | null };
  const config: Config = {
    secret: "a test secret that is long enough to sign with",
    difficulty: 6,
    maxBytes: 262144,
    perIpHour: 100,
    dailyCap: 1000,
    keyIds: [testKey.keyId],
    from: "alertas@zoka.network",
    to: "zokanetwork@proton.me",
    kv: new MemoryKV(),
    db,
    send: async (raw) => void mails.push(raw),
    now: () => clock.now,
    github: { clientId: "client-id", clientSecret: "client-secret", redirectUri: "https://zoka.network/api/bounty/callback", fetch: github.fetcher },
    allowedOrigins: ["https://zoka.network", "https://www.zoka.network"],
    season: { opens: START - DAY, closes: START + 27 * DAY, closed: false },
    minAccountAgeDays: 180,
    perAccountDay: 3,
    maxOpen: 10,
    adminTokenSha256: "",
    mainnetHeight: async () => height.value,
    payoutDeadlineHeight: 20000,
    claimPerIpHour: 10,
    claimDelayMs: 750,
    sleep: async (ms) => void sleeps.push(ms),
    ...overrides,
  };
  return { config, clock, mails, sleeps, github, height, db: config.db };
}

async function withAdmin<T extends { config: Config }>(made: T): Promise<T> {
  made.config.adminTokenSha256 = toHex(await sha256(ADMIN_TOKEN));
  return made;
}

interface Options {
  method?: string;
  body?: unknown;
  cookie?: string;
  origin?: string | null;
  headers?: Record<string, string>;
  ip?: string;
}

function req(pathAndQuery: string, { method = "GET", body, cookie, origin = ORIGIN, headers = {}, ip = "203.0.113.7" }: Options = {}) {
  const h = new Headers(headers);
  if (cookie) h.set("Cookie", cookie);
  if (origin && method !== "GET") h.set("Origin", origin);
  h.set("CF-Connecting-IP", ip);
  if (body !== undefined) h.set("Content-Type", "application/json");
  return new Request(`https://zoka.network${pathAndQuery}`, {
    method,
    headers: h,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

const setCookies = (response: Response) => response.headers.getSetCookie();
const cookieValue = (response: Response, name: string) =>
  setCookies(response).find((c) => c.startsWith(`${name}=`))?.split(";")[0].slice(name.length + 1);

/** Signs in through /login and /callback with the fake GitHub; returns the Cookie header. */
async function signIn(config: Config, code = "old") {
  const login = await handle(req("/api/bounty/login"), config);
  const state = new URL(login.headers.get("Location")!).searchParams.get("state")!;
  const kept = cookieValue(login, "zb_state")!;
  const back = await handle(req(`/api/bounty/callback?code=${code}&state=${encodeURIComponent(state)}`, { cookie: `zb_state=${kept}` }), config);
  const session = cookieValue(back, "zb_session");
  return { back, cookie: session ? `zb_session=${session}` : "", session };
}

async function challengeFor(config: Config) {
  const response = await handle(req("/api/bounty/challenge"), config);
  expect(response.status).toBe(200);
  const { challenge, difficulty } = await response.json();
  return { challenge, nonce: await solve(challenge, difficulty) };
}

const META = { component: "Checkpoints", severity: "High", tag: "v5.6.1", ran: true };

async function sendReport(config: Config, cookie: string, body: Record<string, unknown> = {}, options: Options = {}) {
  return handle(
    req("/api/bounty/report", { method: "POST", cookie, body: { ...(await challengeFor(config)), meta: META, message: sealedReport, ...body }, ...options }),
    config,
  );
}

const me = async (config: Config, cookie: string) => handle(req("/api/bounty/me", { cookie }), config);
const admin = (config: Config, route: string, body?: unknown, token = ADMIN_TOKEN) =>
  handle(
    req(`/api/bounty/admin/${route}`, {
      method: body === undefined ? "GET" : "POST",
      body,
      origin: null,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
    config,
  );

describe("bug bounty proof of work", () => {
  it("counts leading zero bits", () => {
    expect(leadingZeroBits(new Uint8Array([0, 0, 0x80]))).toBe(16);
    expect(leadingZeroBits(new Uint8Array([0x0f]))).toBe(4);
    expect(leadingZeroBits(new Uint8Array([0, 1]))).toBe(15);
    expect(leadingZeroBits(new Uint8Array([0xff]))).toBe(0);
  });

  it("finds a nonce that meets the difficulty", async () => {
    const nonce = await solve("v1.test", 10);
    expect(await meetsDifficulty("v1.test", nonce, 10)).toBe(true);
  });

  it("refuses missing or forged work, easy challenges, reused and expired ones", async () => {
    const { config, clock } = setup({ difficulty: 12 });
    const { cookie } = await signIn(config);
    const { challenge, nonce } = await challengeFor(config);
    let bad = "0";
    while (await meetsDifficulty(challenge, bad, 12)) bad = String(Number(bad) + 1);
    expect((await sendReport(config, cookie, { challenge, nonce: bad })).status).toBe(400);
    const forged = challenge.replace(/\.[0-9a-f]{64}$/, `.${"0".repeat(64)}`);
    expect((await sendReport(config, cookie, { challenge: forged, nonce })).status).toBe(400);
    const easy = await challengeFor({ ...config, difficulty: 2 });
    expect((await sendReport(config, cookie, easy)).status).toBe(400);

    expect((await sendReport(config, cookie, { challenge, nonce })).status).toBe(200);
    const again = await sendReport(config, cookie, { challenge, nonce });
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe("challenge already used");

    const old = await challengeFor(config);
    clock.now += 16 * 60 * 1000;
    const expired = await sendReport(config, cookie, old);
    expect(expired.status).toBe(400);
    expect((await expired.json()).detail).toBe("challenge expired");
  });
});

describe("signing in with GitHub", () => {
  it("sends the browser to GitHub with no scopes and a signed state, also kept in a cookie", async () => {
    const { config } = setup();
    const response = await handle(req("/api/bounty/login"), config);
    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("Location")!);
    expect(location.origin + location.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(location.searchParams.get("client_id")).toBe("client-id");
    expect(location.searchParams.get("redirect_uri")).toBe("https://zoka.network/api/bounty/callback");
    expect(location.searchParams.has("scope")).toBe(false);
    const state = location.searchParams.get("state")!;
    expect(state).toMatch(/^\d+\.[0-9a-f]{32}\.[0-9a-f]{64}$/);
    const kept = setCookies(response).find((c) => c.startsWith("zb_state="))!;
    expect(kept).toContain(`zb_state=${state}`);
    expect(kept).toMatch(/HttpOnly; Secure; SameSite=Lax; Path=\/api\/bounty; Max-Age=600/);
  });

  it("keeps only the id, login and creation date, discards the token and sets a 7-day session", async () => {
    const { config, github, db } = setup();
    const { back, session } = await signIn(config);
    expect(back.status).toBe(302);
    expect(back.headers.get("Location")).toBe("/#bounty/report");
    const sessionCookie = setCookies(back).find((c) => c.startsWith("zb_session="))!;
    expect(sessionCookie).toMatch(/HttpOnly; Secure; SameSite=Lax; Path=\/api\/bounty; Max-Age=604800/);
    expect(session).toMatch(/^v1\.1001\.ada\.\d+\.\d+\.[0-9a-f]{64}$/);
    expect(setCookies(back).some((c) => c.startsWith("zb_state=;") && c.includes("Max-Age=0"))).toBe(true);

    const exchange = github.calls.find((c) => c.url.includes("access_token"))!;
    expect(new Headers(exchange.init?.headers).get("Accept")).toBe("application/json");
    const profile = github.calls.find((c) => c.url === "https://api.github.com/user")!;
    expect(new Headers(profile.init?.headers).get("User-Agent")).toBe("zoka-bounty");

    const account = await db.getAccount(1001);
    expect(account).toMatchObject({ login: "ada", accountCreatedAt: Date.parse("2019-03-01T10:00:00Z"), firstSeen: START, banned: false, payout: null });
    const everything = JSON.stringify(await db.exportAll(0)) + JSON.stringify([...(config.kv as MemoryKV).data]);
    expect(everything).not.toContain("token-for-");
    expect(back.headers.get("Location")).not.toContain("token");
  });

  it("refuses a state that is missing, forged, from another browser or too old", async () => {
    const { config, clock } = setup();
    const login = await handle(req("/api/bounty/login"), config);
    const state = new URL(login.headers.get("Location")!).searchParams.get("state")!;
    const tries = [
      req(`/api/bounty/callback?code=old`, { cookie: `zb_state=${state}` }),
      req(`/api/bounty/callback?code=old&state=${state}`),
      req(`/api/bounty/callback?code=old&state=${state}`, { cookie: `zb_state=${state.slice(0, -1)}${state.endsWith("0") ? "1" : "0"}` }),
      req(`/api/bounty/callback?code=old&state=${state.replace(/.{64}$/, "0".repeat(64))}`, { cookie: `zb_state=${state.replace(/.{64}$/, "0".repeat(64))}` }),
      req(`/api/bounty/callback?code=wrong&state=${state}`, { cookie: `zb_state=${state}` }),
      req(`/api/bounty/callback?error=access_denied&state=${state}`, { cookie: `zb_state=${state}` }),
    ];
    for (const attempt of tries) {
      const response = await handle(attempt, config);
      expect(response.headers.get("Location")).toBe("/#bounty/signin-failed");
      expect(cookieValue(response, "zb_session")).toBeUndefined();
    }
    clock.now += 11 * 60 * 1000;
    const late = await handle(req(`/api/bounty/callback?code=old&state=${state}`, { cookie: `zb_state=${state}` }), config);
    expect(late.headers.get("Location")).toBe("/#bounty/signin-failed");
  });

  it("rejects a tampered or expired session cookie, and signs out", async () => {
    const { config, clock } = setup();
    const { cookie, session } = await signIn(config);
    expect((await me(config, cookie)).status).toBe(200);
    for (const tampered of [
      session!.replace("v1.1001.ada", "v1.1002.ada"),
      session!.replace(".ada.", ".grace-h."),
      session!.replace(/\.\d+\.([0-9a-f]{64})$/, ".9999999999.$1"),
      session!.replace(/[0-9a-f]{64}$/, "f".repeat(64)),
      "v1.1001.ada",
      "",
    ]) {
      expect((await me(config, `zb_session=${tampered}`)).status).toBe(401);
    }
    expect(await readSession(config, session!.replace(/[0-9a-f]$/, (c) => (c === "0" ? "1" : "0")))).toBeNull();
    clock.now += 7 * DAY + 1000;
    expect((await me(config, cookie)).status).toBe(401);

    clock.now = START;
    const out = await handle(req("/api/bounty/logout", { method: "POST", cookie }), config);
    expect(out.status).toBe(200);
    expect(setCookies(out).find((c) => c.startsWith("zb_session="))).toMatch(/^zb_session=; .*Max-Age=0/);
  });
});

describe("the account page", () => {
  it("shows the login, the eligibility, the quotas and the reports", async () => {
    const { config } = setup();
    const { cookie } = await signIn(config);
    const before = await (await me(config, cookie)).json();
    expect(before).toMatchObject({
      login: "ada",
      eligible: true,
      quota: { today: 0, perDay: 3, open: 0, maxOpen: 10 },
      payoutSet: false,
      season: { open: true },
      reports: [],
    });
    expect(before.accountAgeDays).toBeGreaterThan(2000);
    const sent = await (await sendReport(config, cookie)).json();
    const after = await (await me(config, cookie)).json();
    expect(after.quota).toMatchObject({ today: 1, open: 1 });
    expect(after.reports).toEqual([
      { id: sent.id, receivedAt: sent.receivedAt, component: "Checkpoints", severity: "High", tag: "v5.6.1", ran: true, sha256: sent.sha256, status: "received", note: "" },
    ]);
    expect(JSON.stringify(after)).not.toContain("BEGIN PGP");
  });

  it("does not let an account younger than 180 days report", async () => {
    const { config } = setup();
    const { cookie } = await signIn(config, "young");
    const page = await (await me(config, cookie)).json();
    expect(page.eligible).toBe(false);
    expect(page.reason).toBe("the GitHub account must be at least 180 days old (this one is 30)");
    const response = await sendReport(config, cookie);
    expect(response.status).toBe(403);
    expect((await response.json()).detail).toContain("180 days");
  });

  it("does not let a banned account report", async () => {
    const made = await withAdmin(setup());
    const { cookie } = await signIn(made.config);
    expect((await admin(made.config, "account", { github_id: 1001, banned: true })).status).toBe(200);
    expect((await (await me(made.config, cookie)).json()).reason).toBe("this account is excluded from the season");
    expect((await sendReport(made.config, cookie)).status).toBe(403);
    expect((await admin(made.config, "account", { github_id: 1001, banned: false })).status).toBe(200);
    expect((await sendReport(made.config, cookie)).status).toBe(200);
    expect((await admin(made.config, "account", { github_id: 999, banned: true })).status).toBe(404);
  });
});

describe("Season 2 reports", () => {
  it("stores the encrypted report, mails only its metadata and returns its number", async () => {
    const { config, mails, db } = setup();
    const { cookie } = await signIn(config);
    const response = await sendReport(config, cookie);
    expect(response.status).toBe(200);
    const answer = await response.json();
    expect(answer.id).toMatch(/^ZB-[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(answer.sha256).toBe(toHex(await sha256(sealedReport)));
    expect(answer.receivedAt).toBe(new Date(START).toISOString());
    const stored = await db.getReport(answer.id);
    expect(stored).toMatchObject({ githubId: 1001, component: "Checkpoints", severity: "High", tag: "v5.6.1", ran: true, status: "received", message: sealedReport });

    expect(mails).toHaveLength(1);
    const subject = /^Subject: (.*(?:\r\n .*)*)/m.exec(mails[0])![1];
    const decoded = subject
      .split("\r\n ")
      .map((word) => new TextDecoder().decode(Uint8Array.from(atob(/^=\?UTF-8\?B\?(.*)\?=$/.exec(word)![1]), (c) => c.charCodeAt(0))))
      .join("");
    expect(decoded).toBe(`[Zoka] Season 2 report ${answer.id} — Checkpoints, High`);
    expect(mails[0]).toContain("GitHub account:    ada (id 1001)");
    expect(mails[0]).not.toContain("BEGIN PGP");
    expect(mails[0]).not.toMatch(/[^\r]\n/);
    expect([...mails[0]].every((c) => c.charCodeAt(0) < 128)).toBe(true);
  });

  it("keeps the report when the notice cannot be mailed", async () => {
    const { config, db } = setup({ send: async () => { throw new Error("no route"); } });
    const { cookie } = await signIn(config);
    const response = await sendReport(config, cookie);
    expect(response.status).toBe(200);
    expect(await db.getReport((await response.json()).id)).not.toBeNull();
  });

  it("allows 3 reports a day per account and 10 open at a time", async () => {
    const made = await withAdmin(setup());
    const { config, clock } = made;
    const { cookie } = await signIn(config);
    const ids: string[] = [];
    for (let day = 0; day < 4; day++) {
      for (let i = 0; i < 3; i++) {
        const response = await sendReport(config, cookie);
        if (ids.length === 10) {
          expect(response.status).toBe(429);
          expect((await response.json()).error).toBe("at most 10 open reports per account");
          break;
        }
        expect(response.status).toBe(200);
        ids.push((await response.json()).id);
      }
      if (day < 3) {
        const fourth = await sendReport(config, cookie);
        expect(fourth.status).toBe(429);
        expect((await fourth.json()).error).toBe("at most 3 reports a day per account");
      }
      clock.now += DAY + 1000;
    }
    expect(ids).toHaveLength(10);
    expect((await admin(config, "status", { id: ids[0], status: "duplicate", note: "Same as ZB-000000" })).status).toBe(200);
    expect((await sendReport(config, cookie)).status).toBe(200);
    const page = await (await me(config, cookie)).json();
    expect(page.reports.find((r: { id: string }) => r.id === ids[0])).toMatchObject({ status: "duplicate", note: "Same as ZB-000000" });
  });

  it("checks the Origin of every POST", async () => {
    const { config } = setup();
    const { cookie } = await signIn(config);
    for (const origin of [null, "https://evil.example", "http://zoka.network", "https://zoka.network.evil.example"]) {
      for (const route of ["report", "payout", "claim", "logout"]) {
        const response = await handle(req(`/api/bounty/${route}`, { method: "POST", cookie, body: {}, origin }), config);
        expect(response.status).toBe(403);
        expect((await response.json()).error).toBe("origin not allowed");
      }
    }
    expect((await sendReport(config, cookie, {}, { origin: "https://www.zoka.network" })).status).toBe(200);
  });

  it("asks for a session, and refuses reports before the season opens and after it closes", async () => {
    const { config, clock } = setup({ season: { opens: START + DAY, closes: START + 29 * DAY, closed: false } });
    expect((await sendReport(config, "")).status).toBe(401);
    const { cookie } = await signIn(config);
    const early = await sendReport(config, cookie);
    expect(early.status).toBe(403);
    expect((await early.json()).error).toBe("the season is not open yet");
    clock.now += 2 * DAY;
    expect((await sendReport(config, cookie)).status).toBe(200);
    clock.now = START + 29 * DAY;
    const late = await sendReport(config, (await signIn(config)).cookie);
    expect(late.status).toBe(403);
    expect((await late.json()).error).toBe("the season is closed");

    const ended = setup({ season: { opens: START - DAY, closes: START + DAY, closed: true } });
    const signed = await signIn(ended.config);
    expect((await sendReport(ended.config, signed.cookie)).status).toBe(403);
    const unscheduled = setup({ season: { opens: null, closes: null, closed: false } });
    expect((await sendReport(unscheduled.config, (await signIn(unscheduled.config)).cookie)).status).toBe(403);
  });

  it("checks the metadata against the lists", async () => {
    const { config } = setup();
    const { cookie } = await signIn(config);
    for (const meta of [
      undefined,
      { ...META, component: "The website" },
      { ...META, severity: "Catastrophic" },
      { ...META, tag: "" },
      { ...META, tag: "v5.6.1; rm -rf" },
      { ...META, tag: "x".repeat(81) },
      { ...META, tag: "v5.6.1\r\nBcc: someone" },
      { ...META, ran: "yes" },
    ]) {
      const response = await sendReport(config, cookie, { meta });
      expect(response.status).toBe(400);
      expect((await response.json()).error).toBe("meta rejected");
    }
    expect((await sendReport(config, cookie, { meta: { ...META, tag: "mainnet-congelado-2812/1bedb549", severity: "Not sure", ran: false } })).status).toBe(200);
  });

  it("refuses plain text and messages sealed to another key, and large bodies", async () => {
    const { config, db } = setup();
    const { cookie } = await signIn(config);
    for (const message of ["Title: inflation, in the clear", await seal("hello", otherKey.publicKey)]) {
      expect((await sendReport(config, cookie, { message })).status).toBe(422);
    }
    expect((await sendReport(config, cookie, { payout: "ZQ in the clear" })).status).toBe(422);
    const small = setup({ maxBytes: 1000 });
    const signed = await signIn(small.config);
    expect((await sendReport(small.config, signed.cookie, { message: "x".repeat(2000) })).status).toBe(413);
    expect((await db.exportAll(0)).reports).toHaveLength(0);
  });
});

describe("the payout address", () => {
  it("is set once, with a report or from the account page", async () => {
    const { config, db } = setup();
    const { cookie } = await signIn(config);
    const first = await sendReport(config, cookie, { payout: sealedPayout });
    expect(first.status).toBe(200);
    expect((await first.json()).payoutSaved).toBe(true);
    expect((await db.getAccount(1001))?.payout).toBe(sealedPayout);
    expect((await db.getAccount(1001))?.payoutReceivedAt).toBe(START);
    expect((await (await me(config, cookie)).json()).payoutSet).toBe(true);

    const second = await sendReport(config, cookie, { payout: await seal("ZQ another") });
    expect(second.status).toBe(409);
    expect((await second.json()).error).toBe("payout address already set");
    const page = await handle(req("/api/bounty/payout", { method: "POST", cookie, body: { payout: await seal("ZQ another") } }), config);
    expect(page.status).toBe(409);
    expect((await db.getAccount(1001))?.payout).toBe(sealedPayout);
  });

  it("is refused once the mainnet reached block 20,000, and accepted when the height cannot be read", async () => {
    const { config, height, db } = setup();
    const { cookie } = await signIn(config, "second");
    expect((await handle(req("/api/bounty/payout", { method: "POST", body: { payout: sealedPayout } }), config)).status).toBe(401);
    height.value = 20000;
    const late = await handle(req("/api/bounty/payout", { method: "POST", cookie, body: { payout: sealedPayout } }), config);
    expect(late.status).toBe(403);
    expect((await late.json()).error).toBe("the deadline for payout addresses has passed");
    expect((await sendReport(config, cookie, { payout: sealedPayout })).status).toBe(403);
    height.value = 19999;
    expect((await handle(req("/api/bounty/payout", { method: "POST", cookie, body: { payout: "not encrypted" } }), config)).status).toBe(422);
    height.value = null;
    const ok = await handle(req("/api/bounty/payout", { method: "POST", cookie, body: { payout: sealedPayout } }), config);
    expect(ok.status).toBe(200);
    expect((await db.getAccount(1002))?.payoutReceivedAt).toBe(START);
  });

  it("reads the mainnet height about once a minute", async () => {
    let now = START;
    let calls = 0;
    let answer: () => Response = () => Response.json({ height: 12345, hash: "ab" });
    const fetcher = (async () => {
      calls++;
      return answer();
    }) as unknown as typeof fetch;
    const read = mainnetHeightReader("https://api.zoka.network/status", fetcher, () => now);
    expect(await read()).toBe(12345);
    expect(await read()).toBe(12345);
    expect(calls).toBe(1);
    now += 61_000;
    answer = () => { throw new Error("offline"); };
    expect(await read()).toBeNull();
    now += 61_000;
    answer = () => Response.json({ height: "20000" });
    expect(await read()).toBeNull();
    expect(await mainnetHeightReader("", fetcher, () => now)()).toBeNull();
  });
});

describe("Season 1 claims", () => {
  it("makes codes of 60 bits that read the same however they are typed", () => {
    const code = newClaimCode(Uint8Array.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]));
    expect(code).toBe("ZC-ZZZZ-ZZZZ-ZZZZ");
    const random = newClaimCode(crypto.getRandomValues(new Uint8Array(8)));
    expect(random).toMatch(/^ZC-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(normalizeClaimCode(random.toLowerCase().replace(/-/g, " "))).toBe(random);
    expect(normalizeClaimCode("zc-o1il-0000-0000")).toBe("ZC-0111-0000-0000");
    expect(normalizeClaimCode("ZC-0000-0000-000")).toBeNull();
    expect(normalizeClaimCode("ZC-0000-0000-000U")).toBeNull();
  });

  it("takes the address once per code, with the proof of work, and waits the same for every attempt", async () => {
    const made = await withAdmin(setup());
    const { config, sleeps, db, height } = made;
    const code = newClaimCode(crypto.getRandomValues(new Uint8Array(8)));
    const codeSha256 = toHex(await sha256(code));
    const load = await admin(config, "claims", { codes: [{ codeSha256, ref: "S1-ZB-7K2M9Q", amount: "15,000" }] });
    expect(await load.json()).toEqual({ added: 1, sent: 1 });
    expect(await (await admin(config, "claims", { codes: [{ codeSha256, ref: "S1-ZB-7K2M9Q", amount: "15,000" }] })).json()).toEqual({ added: 0, sent: 1 });

    const claim = async (body: Record<string, unknown>, options: Options = {}) =>
      handle(req("/api/bounty/claim", { method: "POST", body: { ...(await challengeFor(config)), payout: sealedPayout, ...body }, ...options }), config);

    expect((await handle(req("/api/bounty/claim", { method: "POST", body: { code, payout: sealedPayout, challenge: "v1.x", nonce: "1" } }), config)).status).toBe(400);
    expect((await claim({ code, payout: "ZQ in the clear" })).status).toBe(422);
    expect(sleeps).toHaveLength(0);

    const wrong = await claim({ code: "ZC-0000-0000-0000" });
    expect(wrong.status).toBe(404);
    expect((await claim({ code: "not a code" })).status).toBe(404);
    height.value = 20000;
    expect((await claim({ code })).status).toBe(403);
    height.value = 100;
    const ok = await claim({ code: code.toLowerCase().replace(/-/g, "") });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ref: "S1-ZB-7K2M9Q", amount: "15,000", claimedAt: new Date(START).toISOString() });
    const twice = await claim({ code, payout: await seal("ZQ another") });
    expect(twice.status).toBe(409);
    expect(sleeps).toEqual([750, 750, 750, 750, 750]);

    const stored = await db.getClaim(codeSha256);
    expect(stored).toMatchObject({ payout: sealedPayout, claimedAt: START });
    expect(JSON.stringify(await db.exportAll(0))).not.toContain(code);
  });

  it("limits claims per address", async () => {
    const { config } = setup({ claimPerIpHour: 2 });
    const claim = async () =>
      handle(req("/api/bounty/claim", { method: "POST", body: { ...(await challengeFor(config)), code: "ZC-0000-0000-0000", payout: sealedPayout } }), config);
    expect((await claim()).status).toBe(404);
    expect((await claim()).status).toBe(404);
    expect((await claim()).status).toBe(429);
  });
});

describe("the admin routes", () => {
  it("need the token, compared as fixed-length digests", async () => {
    const made = await withAdmin(setup());
    for (const token of ["", "wrong", ADMIN_TOKEN.slice(0, -1), `${ADMIN_TOKEN}x`, ADMIN_TOKEN.toUpperCase()]) {
      const response = await admin(made.config, "export", undefined, token);
      expect(response.status).toBe(401);
    }
    const plain = await handle(req("/api/bounty/admin/export", { headers: { Authorization: ADMIN_TOKEN } }), made.config);
    expect(plain.status).toBe(401);
    expect((await admin(made.config, "export")).status).toBe(200);
    // An unset hash lets nobody in, not even an empty token.
    const unset = setup();
    expect((await admin(unset.config, "export", undefined, "")).status).toBe(401);
    expect(equal("abc", "abc")).toBe(true);
    expect(equal("abc", "abd")).toBe(false);
    expect(equal("abc", "abcd")).toBe(false);
  });

  it("export accounts, reports and claims with their ciphertexts", async () => {
    const made = await withAdmin(setup());
    const { config, clock } = made;
    const { cookie } = await signIn(config);
    const first = await (await sendReport(config, cookie, { payout: sealedPayout })).json();
    clock.now += 1000;
    const second = await (await sendReport(config, cookie)).json();
    await admin(config, "claims", { codes: [{ codeSha256: "a".repeat(64), ref: "S1-1", amount: "500" }] });

    const all = await (await admin(config, "export")).json();
    expect(all.accounts).toEqual([
      expect.objectContaining({ githubId: 1001, login: "ada", payout: sealedPayout, payoutReceivedAt: START, invalidCount: 0, banned: false }),
    ]);
    expect(all.reports.map((r: { id: string }) => r.id)).toEqual([first.id, second.id]);
    expect(all.reports[0]).toMatchObject({ message: sealedReport, sha256: first.sha256, githubId: 1001, tag: "v5.6.1" });
    expect(all.claims).toEqual([{ codeSha256: "a".repeat(64), ref: "S1-1", amount: "500", payout: null, claimedAt: null }]);
    const later = await (await admin(config, `export?since=${START + 1}`)).json();
    expect(later.reports.map((r: { id: string }) => r.id)).toEqual([second.id]);
    expect((await admin(config, "export?since=yesterday")).status).toBe(400);
  });

  it("set statuses, and three invalid reports exclude the account", async () => {
    const made = await withAdmin(setup());
    const { config } = made;
    const { cookie } = await signIn(config);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.push((await (await sendReport(config, cookie)).json()).id);
    expect(ids.every((id) => /^ZB-/.test(id))).toBe(true);
    expect((await admin(config, "status", { id: ids[0], status: "nonsense" })).status).toBe(400);
    expect((await admin(config, "status", { id: "ZB-000000", status: "invalid" })).status).toBe(404);
    expect((await admin(config, "status", { id: ids[0], status: "accepted", note: "x".repeat(1001) })).status).toBe(400);

    const mark = async (id: string, status: string) => (await (await admin(config, "status", { id, status, note: "" })).json()).account;
    expect(await mark(ids[0], "invalid")).toEqual({ githubId: 1001, invalidCount: 1, banned: false });
    expect(await mark(ids[0], "invalid")).toEqual({ githubId: 1001, invalidCount: 1, banned: false });
    expect(await mark(ids[1], "invalid")).toEqual({ githubId: 1001, invalidCount: 2, banned: false });
    expect(await mark(ids[1], "out-of-scope")).toEqual({ githubId: 1001, invalidCount: 1, banned: false });
    expect(await mark(ids[1], "invalid")).toEqual({ githubId: 1001, invalidCount: 2, banned: false });
    expect(await mark(ids[2], "invalid")).toEqual({ githubId: 1001, invalidCount: BAN_AT_INVALID, banned: true });
    expect((await sendReport(config, cookie)).status).toBe(403);
    expect((await (await me(config, cookie)).json()).eligible).toBe(false);
  });
});

describe("the Worker's storage", () => {
  const stores: [string, () => DB][] = [
    ["in memory", () => new MemoryDB()],
    ["on D1 (node:sqlite with schema.sql)", () => d1Database(sqliteD1())],
  ];

  describe.each(stores)("%s", (_name, make) => {
    it("keeps accounts, payouts, limits, statuses and claims", async () => {
      const db = make();
      await db.saveAccount(7, "ada", 1000, 5000);
      await db.saveAccount(7, "ada-renamed", 1000, 9000);
      expect(await db.getAccount(7)).toEqual({
        githubId: 7, login: "ada-renamed", accountCreatedAt: 1000, firstSeen: 5000, invalidCount: 0, banned: false, payout: null, payoutReceivedAt: null,
      });
      expect(await db.getAccount(8)).toBeNull();
      expect(await db.setPayout(7, "sealed", 6000)).toBe(true);
      expect(await db.setPayout(7, "other", 7000)).toBe(false);
      expect(await db.setPayout(8, "other", 7000)).toBe(false);
      expect((await db.getAccount(7))?.payout).toBe("sealed");

      const row = (id: string, receivedAt: number, status = "received") => ({
        id, githubId: 7, receivedAt, component: "Other", severity: "Low", tag: "v1", ran: false, sha256: "00", size: 3, status, note: "", message: `msg-${id}`,
      });
      const limits = { since: 10_000, perDay: 2, maxOpen: 3 };
      expect(await db.insertReport(row("ZB-AAAAAA", 9_000), limits)).toBe(true);
      expect(await db.insertReport(row("ZB-BBBBBB", 10_000), limits)).toBe(true);
      expect(await db.insertReport(row("ZB-CCCCCC", 11_000), limits)).toBe(true);
      expect(await db.insertReport(row("ZB-DDDDDD", 12_000), limits)).toBe(false);
      expect(await db.countReports(7, 10_000)).toEqual({ today: 2, open: 3 });
      await db.setStatus("ZB-AAAAAA", "fixed", "thanks");
      expect(await db.insertReport(row("ZB-DDDDDD", 12_000), { ...limits, perDay: 3 })).toBe(true);
      expect(await db.insertReport(row("ZB-EEEEEE", 13_000), { ...limits, perDay: 9 })).toBe(false);
      await expect(db.insertReport(row("ZB-AAAAAA", 13_000), { ...limits, perDay: 9, maxOpen: 9 })).rejects.toThrow();
      const listed = await db.listReports(7);
      expect(listed.map((r) => r.id)).toEqual(["ZB-DDDDDD", "ZB-CCCCCC", "ZB-BBBBBB", "ZB-AAAAAA"]);
      const { message: _message, ...first } = row("ZB-AAAAAA", 9_000, "fixed");
      expect(listed[3]).toEqual({ ...first, note: "thanks" });
      expect("message" in listed[0]).toBe(false);
      expect((await db.getReport("ZB-BBBBBB"))?.message).toBe("msg-ZB-BBBBBB");

      await db.addInvalid(7, -1, 3);
      expect((await db.getAccount(7))?.invalidCount).toBe(0);
      await db.addInvalid(7, 1, 3);
      await db.addInvalid(7, 1, 3);
      expect((await db.getAccount(7))?.banned).toBe(false);
      await db.addInvalid(7, 1, 3);
      expect(await db.getAccount(7)).toMatchObject({ invalidCount: 3, banned: true });
      expect(await db.setBanned(7, false)).toBe(true);
      expect(await db.setBanned(99, true)).toBe(false);

      expect(await db.addClaims([{ codeSha256: "b".repeat(64), ref: "S1-2", amount: "3,000" }, { codeSha256: "a".repeat(64), ref: "S1-1", amount: "500" }])).toBe(2);
      expect(await db.addClaims([{ codeSha256: "a".repeat(64), ref: "S1-other", amount: "1" }])).toBe(0);
      expect(await db.claim("a".repeat(64), "sealed-claim", 8000)).toBe(true);
      expect(await db.claim("a".repeat(64), "again", 9000)).toBe(false);
      expect(await db.claim("c".repeat(64), "unknown", 9000)).toBe(false);
      expect(await db.getClaim("a".repeat(64))).toEqual({ codeSha256: "a".repeat(64), ref: "S1-1", amount: "500", payout: "sealed-claim", claimedAt: 8000 });

      const exported = await db.exportAll(10_000);
      expect(exported.accounts.map((a) => a.githubId)).toEqual([7]);
      expect(exported.reports.map((r) => r.id)).toEqual(["ZB-BBBBBB", "ZB-CCCCCC", "ZB-DDDDDD"]);
      expect(exported.reports[0].message).toBe("msg-ZB-BBBBBB");
      expect(exported.claims.map((c) => c.ref)).toEqual(["S1-1", "S1-2"]);
    });

    it("serves a whole season through the handler", async () => {
      const made = await withAdmin(setup({}, make()));
      const { config } = made;
      const { cookie } = await signIn(config);
      const sent = await (await sendReport(config, cookie, { payout: sealedPayout })).json();
      expect((await sendReport(config, cookie, { payout: sealedPayout })).status).toBe(409);
      await admin(config, "status", { id: sent.id, status: "reproducing", note: "On it" });
      const page = await (await me(config, cookie)).json();
      expect(page).toMatchObject({ login: "ada", payoutSet: true, quota: { today: 1, open: 1 } });
      expect(page.reports[0]).toMatchObject({ id: sent.id, status: "reproducing", note: "On it", ran: true });
      const exported = await (await admin(config, "export")).json();
      expect(exported.reports[0].message).toBe(sealedReport);
      expect(exported.accounts[0].payout).toBe(sealedPayout);
    });
  });
});

describe("the Worker's configuration", () => {
  const vars = () => {
    const toml = readFileSync(path.join(root, "workers/bounty/wrangler.toml"), "utf8");
    return Object.fromEntries([...toml.slice(toml.indexOf("[vars]")).matchAll(/^([A-Z_0-9]+)\s*=\s*"([^"]*)"/gm)].map((m) => [m[1], m[2]])) as Env;
  };
  const runtime = { send: async () => {}, fetch: (async () => new Response()) as unknown as typeof fetch, now: () => START };

  it("refuses to serve until the OAuth App, the admin token and the secrets are set", () => {
    const read = readConfig({ ...vars(), DB: sqliteD1(), BOUNTY: new MemoryKV() }, runtime);
    expect("missing" in read && read.missing.sort()).toEqual(["ADMIN_TOKEN_SHA256", "BOUNTY_SECRET", "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"]);
    const bare = readConfig({}, runtime);
    expect("missing" in bare && bare.missing).toEqual(expect.arrayContaining(["DB", "BOUNTY", "REDIRECT_URI", "ALLOWED_ORIGINS", "RECIPIENT_KEY_IDS"]));
  });

  it("serves once everything is set, with the season's key and dates", () => {
    const read = readConfig(
      {
        ...vars(),
        DB: sqliteD1(),
        BOUNTY: new MemoryKV(),
        BOUNTY_SECRET: "x".repeat(64),
        GITHUB_CLIENT_ID: "Iv1.abc",
        GITHUB_CLIENT_SECRET: "secret",
        ADMIN_TOKEN_SHA256: "AB".repeat(32),
        SEASON_OPENS: String(START),
        SEASON_CLOSES: String(START + 28 * DAY),
        SEASON_CLOSED: "",
      },
      runtime,
    );
    expect("config" in read).toBe(true);
    if (!("config" in read)) return;
    expect(read.config.keyIds).toEqual(["b63a93427c993306"]);
    expect(read.config.allowedOrigins).toEqual(["https://zoka.network", "https://www.zoka.network"]);
    expect(read.config.season).toEqual({ opens: START, closes: START + 28 * DAY, closed: false });
    expect(read.config.adminTokenSha256).toBe("ab".repeat(32));
    expect(read.config).toMatchObject({ minAccountAgeDays: 180, perAccountDay: 3, maxOpen: 10, payoutDeadlineHeight: 20000, difficulty: 18 });
    expect(readConfig({ ...vars(), DB: sqliteD1(), BOUNTY: new MemoryKV(), BOUNTY_SECRET: "short" }, runtime)).toMatchObject({
      missing: expect.arrayContaining(["BOUNTY_SECRET (at least 32 characters)"]),
    });
  });

  it("answers 404 or 405 elsewhere", async () => {
    const { config } = setup();
    expect((await handle(req("/api/bounty/report"), config)).status).toBe(405);
    expect((await handle(req("/api/bounty/me", { method: "POST" }), config)).status).toBe(405);
    expect((await handle(req("/api/bounty/nothing"), config)).status).toBe(404);
    expect((await handle(req("/api/other"), config)).status).toBe(404);
  });
});

describe("OpenPGP checks and mail headers", () => {
  it("reads the session key packets of an OpenPGP message", async () => {
    const message = await seal("report");
    expect(dearmor(message)).not.toBeNull();
    expect(checkEncrypted(message, [testKey.keyId])).toEqual({ ok: true, keyIds: [testKey.keyId] });
    expect(checkEncrypted(message, ["0000000000000000"]).ok).toBe(false);
    expect(checkEncrypted("-----BEGIN PGP MESSAGE-----\n\nyAAA\n-----END PGP MESSAGE-----\n", [testKey.keyId]).ok).toBe(false);
  });

  it("encodes a subject that is not ASCII in words short enough", () => {
    expect(encodeHeader("plain subject")).toBe("plain subject");
    const encoded = encodeHeader(`[Zoka] Season 2 report ZB-ABCDEF — Addresses & note encryption, Not sure`);
    for (const line of encoded.split("\r\n")) expect(line.length).toBeLessThanOrEqual(76);
    expect(encoded).toMatch(/^=\?UTF-8\?B\?/);
  });
});
