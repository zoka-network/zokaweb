// The bug bounty Worker's routes, without Cloudflare's runtime: index.ts
// passes the real KV and mail binding, the tests pass fakes.
//
//   GET  /api/bounty/challenge  a signed hashcash challenge
//   POST /api/bounty/report     {challenge, nonce, message}: checks the work,
//                               the limits and that `message` is OpenPGP
//                               encrypted to the project's key, then mails it
//
// The Worker never sees a report in the clear: the page encrypts it first.

import { leadingZeroBits, sha256, toHex } from "../../../src/lib/bounty-pow.ts";
import { checkEncrypted } from "./pgp.ts";
import { pgpMimeMessage } from "./mime.ts";

export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface Config {
  secret: string;
  difficulty: number;
  maxBytes: number;
  perIpHour: number;
  dailyCap: number;
  keyIds: string[];
  from: string;
  to: string;
  kv: KV;
  send: (raw: string) => Promise<void>;
  now: () => number;
}

export const CHALLENGE_TTL_MS = 15 * 60 * 1000;
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

const fail = (status: number, error: string, detail?: string) => json(status, detail ? { error, detail } : { error });

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
}

/** `v1.<ms>.<difficulty>.<random>.<mac>`: everything the check needs, signed. */
export async function makeChallenge(config: Config): Promise<string> {
  const random = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const body = `v1.${config.now()}.${config.difficulty}.${random}`;
  return `${body}.${await hmac(config.secret, body)}`;
}

function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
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

export async function handle(request: Request, config: Config): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, "");

  if (path.endsWith("/api/bounty/challenge")) {
    if (request.method !== "GET") return fail(405, "method not allowed");
    return json(200, {
      challenge: await makeChallenge(config),
      difficulty: config.difficulty,
      expiresAt: config.now() + CHALLENGE_TTL_MS,
    });
  }

  if (!path.endsWith("/api/bounty/report")) return fail(404, "not found");
  if (request.method !== "POST") return fail(405, "method not allowed");

  const declared = Number(request.headers.get("Content-Length") ?? "0");
  if (declared > config.maxBytes) return fail(413, "report too large");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > config.maxBytes) return fail(413, "report too large");

  let body: { challenge?: unknown; nonce?: unknown; message?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, "expected JSON");
  }
  if (typeof body.challenge !== "string" || typeof body.nonce !== "string" || typeof body.message !== "string") {
    return fail(400, "expected challenge, nonce and message");
  }

  const work = await checkWork(config, body.challenge, body.nonce);
  if (work) return fail(400, "proof of work rejected", work);

  const sealed = checkEncrypted(body.message, config.keyIds);
  if (sealed.ok === false) return fail(422, "message rejected", sealed.reason);

  const usedKey = `used:${toHex((await sha256(body.challenge)).slice(0, 16))}`;
  if (await config.kv.get(usedKey)) return fail(409, "challenge already used");

  const now = config.now();
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const ipKey = `ip:${toHex((await sha256(`${config.secret}:${ip}`)).slice(0, 12))}:${Math.floor(now / 3_600_000)}`;
  const dayKey = `day:${new Date(now).toISOString().slice(0, 10)}`;
  const [fromIp, today] = await Promise.all([count(config.kv, ipKey), count(config.kv, dayKey)]);
  if (fromIp >= config.perIpHour) return fail(429, "too many reports from this address, try again in an hour");
  if (today >= config.dailyCap) return fail(429, "too many reports today, write to zokanetwork@proton.me");

  await Promise.all([
    config.kv.put(usedKey, "1", { expirationTtl: Math.ceil(CHALLENGE_TTL_MS / 1000) + 600 }),
    config.kv.put(ipKey, String(fromIp + 1), { expirationTtl: 7200 }),
    config.kv.put(dayKey, String(today + 1), { expirationTtl: 172800 }),
  ]);

  const id = reportId();
  const raw = pgpMimeMessage({
    from: config.from,
    to: config.to,
    id,
    armored: body.message,
    nowMs: now,
    messageId: `${now}.${crypto.randomUUID()}`,
  });
  try {
    await config.send(raw);
  } catch {
    return fail(502, "the report could not be mailed, send the encrypted copy to zokanetwork@proton.me");
  }
  return json(200, { id, sha256: toHex(await sha256(body.message)), receivedAt: new Date(now).toISOString() });
}
