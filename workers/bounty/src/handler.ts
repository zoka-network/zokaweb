// The bug bounty Worker's routes, without Cloudflare's runtime: index.ts
// passes the real D1, KV, mail and fetch, the tests and local.mjs pass fakes.
//
// Season 2: reports only from researchers signed in with GitHub, stored in
// D1 encrypted to the season's key. The Worker never sees a report or a
// payout address in the clear: the page encrypts them first, and the
// Worker refuses anything that is not an OpenPGP message sealed to that key.
//
//   GET  /api/bounty/challenge       a signed hashcash challenge
//   GET  /api/bounty/login           to GitHub's sign-in (no scopes)
//   GET  /api/bounty/callback        back from GitHub: sets the session
//   POST /api/bounty/logout          clears it
//   GET  /api/bounty/me              the account page: quotas, reports, status
//   POST /api/bounty/report          {challenge, nonce, meta, message, payout?}
//   POST /api/bounty/payout          {payout}: once per account
//   POST /api/bounty/claim           {code, payout, challenge, nonce}: Season 1
//   GET  /api/bounty/admin/export    ?since=<ms>: everything, still encrypted
//   POST /api/bounty/admin/status    {id, status, note}
//   POST /api/bounty/admin/account   {github_id, banned}
//   POST /api/bounty/admin/claims    {codes: [{codeSha256, ref, amount}]}
//
// Every POST but the admin ones must come from an allowed Origin; the admin
// ones need the bearer token whose SHA-256 the Worker holds.

import { leadingZeroBits, sha256, toHex } from "../../../src/lib/bounty-pow.ts";
import { TAG_PATTERN, components, normalizeClaimCode, openStatuses, severities, statuses } from "../../../src/lib/bounty-meta.ts";
import { checkEncrypted } from "./pgp.ts";
import { noticeMail } from "./mime.ts";

export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** Times are milliseconds since the epoch. */
export interface Account {
  githubId: number;
  login: string;
  accountCreatedAt: number;
  firstSeen: number;
  invalidCount: number;
  banned: boolean;
  /** The payout address, armored and encrypted in the browser. */
  payout: string | null;
  payoutReceivedAt: number | null;
}

export interface StoredReport {
  id: string;
  githubId: number;
  receivedAt: number;
  component: string;
  severity: string;
  tag: string;
  ran: boolean;
  sha256: string;
  size: number;
  status: string;
  note: string;
  /** The report, armored and encrypted in the browser. */
  message: string;
}

export type ReportSummary = Omit<StoredReport, "message">;

export interface Claim {
  codeSha256: string;
  /** Which Season 1 report it pays. */
  ref: string;
  amount: string;
  payout: string | null;
  claimedAt: number | null;
}

export interface Limits {
  since: number;
  perDay: number;
  maxOpen: number;
}

/** What the Worker keeps. D1 in production (d1.ts), memory in tests (memory-db.ts). */
export interface DB {
  getAccount(githubId: number): Promise<Account | null>;
  /** Creates the account at its first sign-in; later ones only refresh the login and creation date. */
  saveAccount(githubId: number, login: string, accountCreatedAt: number, now: number): Promise<void>;
  /** Sets the payout address once: false if the account has one already, or does not exist. */
  setPayout(githubId: number, payout: string, now: number): Promise<boolean>;
  setBanned(githubId: number, banned: boolean): Promise<boolean>;
  /** Adds +1 or -1 to the invalid count, never below 0, and bans the account once it reaches `banAt`. */
  addInvalid(githubId: number, delta: 1 | -1, banAt: number): Promise<void>;
  countReports(githubId: number, since: number): Promise<{ today: number; open: number }>;
  /** Inserts the report unless, at that moment, the account is over one of its limits. */
  insertReport(report: StoredReport, limits: Limits): Promise<boolean>;
  getReport(id: string): Promise<StoredReport | null>;
  listReports(githubId: number): Promise<ReportSummary[]>;
  setStatus(id: string, status: string, note: string): Promise<void>;
  getClaim(codeSha256: string): Promise<Claim | null>;
  /** Sets the claim's payout address once: false if it is claimed already, or unknown. */
  claim(codeSha256: string, payout: string, now: number): Promise<boolean>;
  /** Loads claim codes, leaving the ones it has alone. Returns how many were new. */
  addClaims(claims: { codeSha256: string; ref: string; amount: string }[]): Promise<number>;
  exportAll(since: number): Promise<{ accounts: Account[]; reports: StoredReport[]; claims: Claim[] }>;
}

export interface Config {
  secret: string;
  difficulty: number;
  maxBytes: number;
  perIpHour: number;
  dailyCap: number;
  /** Lowercase hex ids of the season key's encryption subkeys. */
  keyIds: string[];
  from: string;
  to: string;
  kv: KV;
  db: DB;
  send: (raw: string) => Promise<void>;
  now: () => number;
  github: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    /** GitHub's sign-in page; local.mjs points it at its fake. */
    authorizeUrl?: string;
    fetch: typeof fetch;
  };
  allowedOrigins: string[];
  season: { opens: number | null; closes: number | null; closed: boolean };
  minAccountAgeDays: number;
  perAccountDay: number;
  maxOpen: number;
  /** Lowercase hex SHA-256 of the admin token. */
  adminTokenSha256: string;
  /** The mainnet's height, or null when it cannot be read. */
  mainnetHeight: () => Promise<number | null>;
  payoutDeadlineHeight: number;
  /** False (default) refuses Season 1 claims until mainnet launches and hashes.json is uploaded. */
  claimsOpen?: boolean;
  claimPerIpHour: number;
  /** Every claim attempt that passed the proof of work waits this long. */
  claimDelayMs: number;
  sleep?: (ms: number) => Promise<void>;
  /** False only for local.mjs over plain http. */
  secureCookies?: boolean;
}

export const CHALLENGE_TTL_MS = 15 * 60 * 1000;
export const STATE_TTL_MS = 10 * 60 * 1000;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const BAN_AT_INVALID = 3;
export const PAYOUT_MAX_BYTES = 16384;
export const NOTE_MAX = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const USER_URL = "https://api.github.com/user";
const USER_AGENT = "zoka-bounty";
const SESSION_COOKIE = "zb_session";
const STATE_COOKIE = "zb_state";
const SIGNED_IN = "/#bounty/report";
const SIGNIN_FAILED = "/#bounty/signin-failed";

const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

const json = (status: number, body: unknown, cookies: string[] = []) => {
  const headers = new Headers({ ...BASE_HEADERS, "Content-Type": "application/json; charset=utf-8" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(JSON.stringify(body), { status, headers });
};

const fail = (status: number, error: string, detail?: string) => json(status, detail ? { error, detail } : { error });

const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ ...BASE_HEADERS, Location: location });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
};

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
}

/** Compares without stopping at the first difference. */
export function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// --- Proof of work -----------------------------------------------------------

/** `v1.<ms>.<difficulty>.<random>.<mac>`: everything the check needs, signed. */
export async function makeChallenge(config: Config): Promise<string> {
  const random = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const body = `v1.${config.now()}.${config.difficulty}.${random}`;
  return `${body}.${await hmac(config.secret, body)}`;
}

export async function checkWork(config: Config, challenge: string, nonce: string): Promise<string | null> {
  const parts = challenge.split(".");
  if (parts.length !== 5 || parts[0] !== "v1") return "malformed challenge";
  const [, issued, difficulty, random, mac] = parts;
  if (!/^\d{1,16}$/.test(issued) || !/^\d{1,2}$/.test(difficulty) || !/^[0-9a-f]{32}$/.test(random)) return "malformed challenge";
  if (!equal(mac, await hmac(config.secret, parts.slice(0, 4).join(".")))) return "challenge not issued here";
  const age = config.now() - Number(issued);
  if (age < 0 || age > CHALLENGE_TTL_MS) return "challenge expired";
  if (Number(difficulty) < config.difficulty) return "challenge too easy";
  if (!/^\d{1,12}$/.test(nonce)) return "malformed nonce";
  if (leadingZeroBits(await sha256(`${challenge}:${nonce}`)) < Number(difficulty)) return "not enough work";
  return null;
}

/** A challenge serves once: false if it was used already. */
async function spendChallenge(config: Config, challenge: string): Promise<boolean> {
  const key = `used:${toHex((await sha256(challenge)).slice(0, 16))}`;
  if (await config.kv.get(key)) return false;
  await config.kv.put(key, "1", { expirationTtl: Math.ceil(CHALLENGE_TTL_MS / 1000) + 600 });
  return true;
}

export function reportId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let id = "";
  for (const byte of bytes) id += CROCKFORD[byte & 31];
  return `ZB-${id}`;
}

async function count(kv: KV, key: string): Promise<number> {
  const value = Number((await kv.get(key)) ?? "0");
  return Number.isFinite(value) ? value : 0;
}

/** Counts one more under `key` unless it reached `max`; false when it had. */
async function underLimit(kv: KV, key: string, max: number, ttl: number): Promise<boolean> {
  const value = await count(kv, key);
  if (value >= max) return false;
  await kv.put(key, String(value + 1), { expirationTtl: ttl });
  return true;
}

async function ipKey(config: Config, request: Request, kind: string): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return `${kind}:${toHex((await sha256(`${config.secret}:${ip}`)).slice(0, 12))}:${Math.floor(config.now() / 3_600_000)}`;
}

// --- Cookies, the OAuth state and the session ---------------------------------

function cookies(request: Request): Map<string, string> {
  const found = new Map<string, string>();
  for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0) found.set(part.slice(0, at).trim(), part.slice(at + 1).trim());
  }
  return found;
}

function cookie(config: Config, name: string, value: string, maxAgeSeconds: number): string {
  const secure = config.secureCookies === false ? "" : "; Secure";
  return `${name}=${value}; HttpOnly${secure}; SameSite=Lax; Path=/api/bounty; Max-Age=${maxAgeSeconds}`;
}

/** `<ms>.<random>.<mac>`, also kept in a short-lived cookie to compare on the way back. */
export async function makeState(config: Config): Promise<string> {
  const body = `${config.now()}.${toHex(crypto.getRandomValues(new Uint8Array(16)))}`;
  return `${body}.${await hmac(config.secret, `state|${body}`)}`;
}

export async function checkState(config: Config, state: string): Promise<boolean> {
  const parts = state.split(".");
  if (parts.length !== 3 || !/^\d{1,16}$/.test(parts[0]) || !/^[0-9a-f]{32}$/.test(parts[1]) || !/^[0-9a-f]{64}$/.test(parts[2])) return false;
  if (!equal(parts[2], await hmac(config.secret, `state|${parts[0]}.${parts[1]}`))) return false;
  const age = config.now() - Number(parts[0]);
  return age >= 0 && age <= STATE_TTL_MS;
}

export interface Session {
  githubId: number;
  login: string;
  /** When the GitHub account was created, in seconds. */
  createdAt: number;
  /** When the session ends, in seconds. */
  expires: number;
}

/** `v1.<id>.<login>.<createdAtSec>.<expSec>.<mac>`. A GitHub login has no dots. */
export async function makeSession(config: Config, session: Omit<Session, "expires">): Promise<string> {
  const expires = Math.floor((config.now() + SESSION_TTL_MS) / 1000);
  const body = `v1.${session.githubId}.${session.login}.${session.createdAt}.${expires}`;
  return `${body}.${await hmac(config.secret, `session|${body}`)}`;
}

const LOGIN = /^[A-Za-z0-9-]{1,39}$/;

export async function readSession(config: Config, value: string | undefined): Promise<Session | null> {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 6 || parts[0] !== "v1") return null;
  const [, id, login, created, expires, mac] = parts;
  if (!/^\d{1,15}$/.test(id) || !LOGIN.test(login) || !/^\d{1,12}$/.test(created) || !/^\d{1,12}$/.test(expires) || !/^[0-9a-f]{64}$/.test(mac)) return null;
  if (!equal(mac, await hmac(config.secret, `session|${parts.slice(0, 5).join(".")}`))) return null;
  if (Number(expires) * 1000 <= config.now()) return null;
  return { githubId: Number(id), login, createdAt: Number(created), expires: Number(expires) };
}

// --- Rules --------------------------------------------------------------------

function originAllowed(config: Config, request: Request): boolean {
  const origin = request.headers.get("Origin");
  return origin !== null && config.allowedOrigins.includes(origin);
}

function seasonState(config: Config): "open" | "not open" | "closed" {
  const now = config.now();
  const { opens, closes, closed } = config.season;
  if (closed) return "closed";
  if (opens === null || now < opens) return "not open";
  if (closes === null || now >= closes) return "closed";
  return "open";
}

export function eligibility(config: Config, account: Account): { eligible: boolean; reason?: string; accountAgeDays: number } {
  const accountAgeDays = Math.max(0, Math.floor((config.now() - account.accountCreatedAt) / DAY_MS));
  if (account.banned) return { eligible: false, reason: "this account is excluded from the season", accountAgeDays };
  if (accountAgeDays < config.minAccountAgeDays) {
    return {
      eligible: false,
      reason: `the GitHub account must be at least ${config.minAccountAgeDays} days old (this one is ${accountAgeDays})`,
      accountAgeDays,
    };
  }
  return { eligible: true, accountAgeDays };
}

async function pastPayoutDeadline(config: Config): Promise<boolean> {
  let height: number | null = null;
  try {
    height = await config.mainnetHeight();
  } catch {
    height = null;
  }
  // Unreadable: accept; the payout script checks payout_received_at again.
  return height !== null && height >= config.payoutDeadlineHeight;
}

const deadlinePassed = (config: Config) =>
  fail(403, "the deadline for payout addresses has passed", `mainnet block ${config.payoutDeadlineHeight.toLocaleString("en-US")}`);

/**
 * Reads the mainnet's height from a JSON `{height}` (the node's public
 * /status), keeping it about a minute. Null when there is no URL or it does
 * not answer.
 */
export function mainnetHeightReader(url: string, fetcher: typeof fetch, now: () => number, ttlMs = 60_000) {
  let cached: { at: number; height: number | null } | null = null;
  return async (): Promise<number | null> => {
    if (!url) return null;
    if (cached && now() - cached.at < ttlMs) return cached.height;
    let height: number | null = null;
    try {
      const response = await fetcher(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        const body = (await response.json()) as { height?: unknown };
        if (typeof body?.height === "number" && Number.isSafeInteger(body.height) && body.height >= 0) height = body.height;
      }
    } catch {
      height = null;
    }
    cached = { at: now(), height };
    return height;
  };
}

// --- Requests -----------------------------------------------------------------

type Parsed<T> = { ok: true; value: T } | { ok: false; response: Response };

async function readJson<T = Record<string, unknown>>(request: Request, maxBytes: number): Promise<Parsed<T>> {
  const declared = Number(request.headers.get("Content-Length") ?? "0");
  if (declared > maxBytes) return { ok: false, response: fail(413, "request too large") };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, response: fail(413, "request too large") };
  try {
    const value = JSON.parse(text);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, response: fail(400, "expected a JSON object") };
    return { ok: true, value: value as T };
  } catch {
    return { ok: false, response: fail(400, "expected JSON") };
  }
}

const isList = (list: readonly string[], value: unknown): value is string => typeof value === "string" && list.includes(value);

export interface Meta {
  component: string;
  severity: string;
  tag: string;
  ran: boolean;
}

export function checkMeta(meta: unknown): { ok: true; meta: Meta } | { ok: false; reason: string } {
  if (typeof meta !== "object" || meta === null) return { ok: false, reason: "meta is missing" };
  const { component, severity, tag, ran } = meta as Record<string, unknown>;
  if (!isList(components, component)) return { ok: false, reason: "unknown component" };
  if (!isList(severities, severity)) return { ok: false, reason: "unknown severity" };
  if (typeof tag !== "string" || !TAG_PATTERN.test(tag)) return { ok: false, reason: "the tag or commit must be 1 to 80 letters, digits, dots, dashes, underscores or slashes" };
  if (typeof ran !== "boolean") return { ok: false, reason: "say whether you ran the reproduction" };
  return { ok: true, meta: { component, severity, tag, ran } };
}

async function signedIn(config: Config, request: Request): Promise<{ session: Session; account: Account } | null> {
  const session = await readSession(config, cookies(request).get(SESSION_COOKIE));
  if (!session) return null;
  const account = await config.db.getAccount(session.githubId);
  return account ? { session, account } : null;
}

const notSignedIn = () => fail(401, "sign in with GitHub first");

async function login(config: Config): Promise<Response> {
  const state = await makeState(config);
  const url = new URL(config.github.authorizeUrl ?? AUTHORIZE_URL);
  url.searchParams.set("client_id", config.github.clientId);
  url.searchParams.set("redirect_uri", config.github.redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");
  return redirect(url.toString(), [cookie(config, STATE_COOKIE, state, STATE_TTL_MS / 1000)]);
}

async function callback(config: Config, request: Request): Promise<Response> {
  const clearState = cookie(config, STATE_COOKIE, "", 0);
  const failed = () => redirect(SIGNIN_FAILED, [clearState]);
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const kept = cookies(request).get(STATE_COOKIE);
  if (!code || !state || !kept || !equal(state, kept) || !(await checkState(config, state))) return failed();

  let user: { id?: unknown; login?: unknown; created_at?: unknown };
  try {
    const exchange = await config.github.fetch(TOKEN_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({
        client_id: config.github.clientId,
        client_secret: config.github.clientSecret,
        code,
        redirect_uri: config.github.redirectUri,
      }),
    });
    const token = exchange.ok ? ((await exchange.json()) as { access_token?: unknown }).access_token : undefined;
    if (typeof token !== "string" || token === "") return failed();
    const profile = await config.github.fetch(USER_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": USER_AGENT,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!profile.ok) return failed();
    user = await profile.json();
    // The token is not kept anywhere: it goes out of scope here.
  } catch {
    return failed();
  }

  const createdAt = typeof user.created_at === "string" ? Date.parse(user.created_at) : NaN;
  if (typeof user.id !== "number" || !Number.isSafeInteger(user.id) || user.id <= 0) return failed();
  if (typeof user.login !== "string" || !LOGIN.test(user.login) || !Number.isFinite(createdAt)) return failed();

  await config.db.saveAccount(user.id, user.login, createdAt, config.now());
  const session = await makeSession(config, { githubId: user.id, login: user.login, createdAt: Math.floor(createdAt / 1000) });
  return redirect(SIGNED_IN, [clearState, cookie(config, SESSION_COOKIE, session, SESSION_TTL_MS / 1000)]);
}

const iso = (ms: number) => new Date(ms).toISOString();

async function me(config: Config, request: Request): Promise<Response> {
  const who = await signedIn(config, request);
  if (!who) return notSignedIn();
  const { account } = who;
  const { eligible, reason, accountAgeDays } = eligibility(config, account);
  const counts = await config.db.countReports(account.githubId, config.now() - DAY_MS);
  const reports = await config.db.listReports(account.githubId);
  const state = seasonState(config);
  return json(200, {
    login: account.login,
    eligible,
    ...(reason ? { reason } : {}),
    accountAgeDays,
    quota: { today: counts.today, perDay: config.perAccountDay, open: counts.open, maxOpen: config.maxOpen },
    payoutSet: account.payout !== null,
    payoutReceivedAt: account.payoutReceivedAt === null ? null : iso(account.payoutReceivedAt),
    season: {
      open: state === "open",
      state,
      opensAt: config.season.opens === null ? null : iso(config.season.opens),
      closesAt: config.season.closes === null ? null : iso(config.season.closes),
    },
    reports: reports.map((r) => ({
      id: r.id,
      receivedAt: iso(r.receivedAt),
      component: r.component,
      severity: r.severity,
      tag: r.tag,
      ran: r.ran,
      sha256: r.sha256,
      status: r.status,
      note: r.note,
    })),
  });
}

function checkPayout(config: Config, payout: unknown): { ok: true } | { ok: false; response: Response } {
  if (typeof payout !== "string") return { ok: false, response: fail(400, "expected payout") };
  if (new TextEncoder().encode(payout).length > PAYOUT_MAX_BYTES) return { ok: false, response: fail(413, "payout too large") };
  const sealed = checkEncrypted(payout, config.keyIds);
  if (sealed.ok === false) return { ok: false, response: fail(422, "payout rejected", sealed.reason) };
  return { ok: true };
}

async function report(config: Config, request: Request): Promise<Response> {
  const who = await signedIn(config, request);
  if (!who) return notSignedIn();
  const state = seasonState(config);
  if (state !== "open") return fail(403, state === "closed" ? "the season is closed" : "the season is not open yet");

  const parsed = await readJson(request, config.maxBytes);
  if (parsed.ok === false) return parsed.response;
  const body = parsed.value;
  if (typeof body.challenge !== "string" || typeof body.nonce !== "string" || typeof body.message !== "string") {
    return fail(400, "expected challenge, nonce, meta and message");
  }
  const meta = checkMeta(body.meta);
  if (meta.ok === false) return fail(400, "meta rejected", meta.reason);

  const work = await checkWork(config, body.challenge, body.nonce);
  if (work) return fail(400, "proof of work rejected", work);

  const sealed = checkEncrypted(body.message, config.keyIds);
  if (sealed.ok === false) return fail(422, "message rejected", sealed.reason);
  const payout = body.payout === undefined || body.payout === null || body.payout === "" ? null : body.payout;
  if (payout !== null) {
    const checked = checkPayout(config, payout);
    if (checked.ok === false) return checked.response;
  }

  const { account } = who;
  const allowed = eligibility(config, account);
  if (!allowed.eligible) return fail(403, "this account cannot report", allowed.reason);
  const now = config.now();
  const limits: Limits = { since: now - DAY_MS, perDay: config.perAccountDay, maxOpen: config.maxOpen };
  const counts = await config.db.countReports(account.githubId, limits.since);
  if (counts.today >= config.perAccountDay) return fail(429, `at most ${config.perAccountDay} reports a day per account`, "try again later");
  if (counts.open >= config.maxOpen) return fail(429, `at most ${config.maxOpen} open reports per account`, "wait until some of them are closed");
  if (payout !== null) {
    if (account.payout !== null) return fail(409, "payout address already set");
    if (await pastPayoutDeadline(config)) return deadlinePassed(config);
  }

  if (!(await spendChallenge(config, body.challenge))) return fail(409, "challenge already used");
  if (!(await underLimit(config.kv, await ipKey(config, request, "ip"), config.perIpHour, 7200))) {
    return fail(429, "too many reports from this address", "try again in an hour");
  }
  if (!(await underLimit(config.kv, `day:${iso(now).slice(0, 10)}`, config.dailyCap, 172800))) {
    return fail(429, "too many reports today", "try again tomorrow");
  }

  let id = reportId();
  for (let tries = 0; (await config.db.getReport(id)) && tries < 5; tries++) id = reportId();
  const digest = toHex(await sha256(body.message));
  const size = new TextEncoder().encode(body.message).length;
  const stored: StoredReport = {
    id,
    githubId: account.githubId,
    receivedAt: now,
    ...meta.meta,
    sha256: digest,
    size,
    status: "received",
    note: "",
    message: body.message,
  };
  if (!(await config.db.insertReport(stored, limits))) return fail(429, "over this account's limits", "try again later");
  const payoutSaved = payout !== null ? await config.db.setPayout(account.githubId, payout as string, now) : undefined;

  try {
    await config.send(
      noticeMail({
        from: config.from,
        to: config.to,
        id,
        login: account.login,
        githubId: account.githubId,
        ...meta.meta,
        sha256: digest,
        size,
        payout: payoutSaved === true,
        nowMs: now,
        messageId: `${now}.${crypto.randomUUID()}`,
      }),
    );
  } catch {
    // The report is stored: the mail is only a notice.
  }
  return json(200, { id, sha256: digest, receivedAt: iso(now), ...(payoutSaved === undefined ? {} : { payoutSaved }) });
}

async function setPayout(config: Config, request: Request): Promise<Response> {
  const who = await signedIn(config, request);
  if (!who) return notSignedIn();
  const parsed = await readJson(request, PAYOUT_MAX_BYTES + 1024);
  if (parsed.ok === false) return parsed.response;
  const checked = checkPayout(config, parsed.value.payout);
  if (checked.ok === false) return checked.response;
  if (who.account.payout !== null) return fail(409, "payout address already set");
  if (await pastPayoutDeadline(config)) return deadlinePassed(config);
  const now = config.now();
  if (!(await config.db.setPayout(who.account.githubId, parsed.value.payout as string, now))) return fail(409, "payout address already set");
  return json(200, { payoutReceivedAt: iso(now) });
}

async function claim(config: Config, request: Request): Promise<Response> {
  if (config.claimsOpen === false) return fail(503, "Season 1 claims open once mainnet is live");
  const parsed = await readJson(request, PAYOUT_MAX_BYTES + 2048);
  if (parsed.ok === false) return parsed.response;
  const body = parsed.value;
  if (typeof body.code !== "string" || typeof body.challenge !== "string" || typeof body.nonce !== "string") {
    return fail(400, "expected code, payout, challenge and nonce");
  }
  const work = await checkWork(config, body.challenge, body.nonce);
  if (work) return fail(400, "proof of work rejected", work);
  const checked = checkPayout(config, body.payout);
  if (checked.ok === false) return checked.response;
  if (!(await spendChallenge(config, body.challenge))) return fail(409, "challenge already used");
  if (!(await underLimit(config.kv, await ipKey(config, request, "claim"), config.claimPerIpHour, 7200))) {
    return fail(429, "too many claims from this address", "try again in an hour");
  }

  // From here every answer waits the same, so codes cannot be tried quickly.
  await (config.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))))(config.claimDelayMs);
  if (await pastPayoutDeadline(config)) return deadlinePassed(config);
  const code = normalizeClaimCode(body.code);
  const found = code ? await config.db.getClaim(toHex(await sha256(code))) : null;
  if (!found) return fail(404, "unknown claim code");
  if (found.payout !== null) return fail(409, "this claim code was already used");
  const now = config.now();
  if (!(await config.db.claim(found.codeSha256, body.payout as string, now))) return fail(409, "this claim code was already used");
  return json(200, { ref: found.ref, amount: found.amount, claimedAt: iso(now) });
}

// --- Admin --------------------------------------------------------------------

export async function adminAuthorized(config: Config, request: Request): Promise<boolean> {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  // Both sides are 64 hex characters, so the comparison takes the same time
  // whatever the token sent.
  const sent = toHex(await sha256(token));
  return equal(sent, config.adminTokenSha256.toLowerCase()) && token !== "";
}

async function admin(config: Config, request: Request, route: string): Promise<Response> {
  if (!(await adminAuthorized(config, request))) return fail(401, "admin token required");

  if (route === "/admin/export") {
    if (request.method !== "GET") return fail(405, "method not allowed");
    const since = Number(new URL(request.url).searchParams.get("since") ?? "0");
    if (!Number.isSafeInteger(since) || since < 0) return fail(400, "since must be milliseconds since the epoch");
    return json(200, { exportedAt: iso(config.now()), since, ...(await config.db.exportAll(since)) });
  }
  if (request.method !== "POST") return fail(405, "method not allowed");
  const parsed = await readJson(request, 1024 * 1024);
  if (parsed.ok === false) return parsed.response;
  const body = parsed.value;

  if (route === "/admin/status") {
    if (typeof body.id !== "string" || !/^ZB-[0-9A-Z]{6}$/.test(body.id)) return fail(400, "expected a report id");
    if (!isList(statuses, body.status)) return fail(400, "unknown status", statuses.join(", "));
    const note = body.note === undefined ? "" : body.note;
    if (typeof note !== "string" || note.length > NOTE_MAX) return fail(400, `the note must be text of at most ${NOTE_MAX} characters`);
    const found = await config.db.getReport(body.id);
    if (!found) return fail(404, "unknown report");
    await config.db.setStatus(body.id, body.status, note);
    if (body.status === "invalid" && found.status !== "invalid") await config.db.addInvalid(found.githubId, 1, BAN_AT_INVALID);
    if (body.status !== "invalid" && found.status === "invalid") await config.db.addInvalid(found.githubId, -1, BAN_AT_INVALID);
    const account = await config.db.getAccount(found.githubId);
    return json(200, {
      id: body.id,
      status: body.status,
      note,
      account: account ? { githubId: account.githubId, invalidCount: account.invalidCount, banned: account.banned } : null,
    });
  }
  if (route === "/admin/account") {
    if (typeof body.github_id !== "number" || !Number.isSafeInteger(body.github_id) || typeof body.banned !== "boolean") {
      return fail(400, "expected github_id and banned");
    }
    if (!(await config.db.setBanned(body.github_id, body.banned))) return fail(404, "unknown account");
    return json(200, { github_id: body.github_id, banned: body.banned });
  }
  if (route === "/admin/claims") {
    if (!Array.isArray(body.codes) || body.codes.length === 0 || body.codes.length > 500) return fail(400, "expected 1 to 500 codes");
    const codes: { codeSha256: string; ref: string; amount: string }[] = [];
    for (const item of body.codes as Record<string, unknown>[]) {
      const { codeSha256, ref, amount } = item ?? {};
      if (typeof codeSha256 !== "string" || !/^[0-9a-f]{64}$/.test(codeSha256)) return fail(400, "codeSha256 must be 64 lowercase hex characters");
      if (typeof ref !== "string" || !/^[A-Za-z0-9._#:-]{1,64}$/.test(ref)) return fail(400, "ref must be a short reference");
      if (typeof amount !== "string" || !/^[0-9][0-9,]{0,14}$/.test(amount)) return fail(400, "amount must be a number of ZOKA, such as 15,000");
      codes.push({ codeSha256, ref, amount });
    }
    return json(200, { added: await config.db.addClaims(codes), sent: codes.length });
  }
  return fail(404, "not found");
}

// --- Routing ------------------------------------------------------------------

export async function handle(request: Request, config: Config): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  if (!path.startsWith("/api/bounty/")) return fail(404, "not found");
  const route = path.slice("/api/bounty".length);

  try {
    if (route.startsWith("/admin/")) return await admin(config, request, route);

    const gets: Record<string, () => Promise<Response>> = {
      "/challenge": async () =>
        json(200, { challenge: await makeChallenge(config), difficulty: config.difficulty, expiresAt: config.now() + CHALLENGE_TTL_MS }),
      "/login": () => login(config),
      "/callback": () => callback(config, request),
      "/me": () => me(config, request),
    };
    const posts: Record<string, () => Promise<Response>> = {
      "/logout": async () => json(200, { ok: true }, [cookie(config, SESSION_COOKIE, "", 0)]),
      "/report": () => report(config, request),
      "/payout": () => setPayout(config, request),
      "/claim": () => claim(config, request),
    };
    if (gets[route]) return request.method === "GET" ? await gets[route]() : fail(405, "method not allowed");
    if (posts[route]) {
      if (request.method !== "POST") return fail(405, "method not allowed");
      if (!originAllowed(config, request)) return fail(403, "origin not allowed");
      return await posts[route]();
    }
    return fail(404, "not found");
  } catch {
    return fail(502, "the report service failed", "try again later");
  }
}
