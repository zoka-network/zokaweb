// @vitest-environment node
import * as openpgp from "openpgp";
import { beforeAll, describe, expect, it } from "vitest";
import { leadingZeroBits, meetsDifficulty, solve } from "@/lib/bounty-pow";
import { handle, type Config, type KV } from "../../workers/bounty/src/handler.ts";
import { checkEncrypted, dearmor } from "../../workers/bounty/src/pgp.ts";
import { encryptReport } from "@/components/zoka/bounty/report";

class MemoryKV implements KV {
  data = new Map<string, string>();
  async get(key: string) {
    return this.data.get(key) ?? null;
  }
  async put(key: string, value: string) {
    this.data.set(key, value);
  }
}

let testKey: { publicKey: string; privateKey: string; keyId: string };
let otherKey: { publicKey: string };

beforeAll(async () => {
  const made = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "test@example.invalid" }], format: "armored" });
  const parsed = await openpgp.readKey({ armoredKey: made.publicKey });
  testKey = { publicKey: made.publicKey, privateKey: made.privateKey, keyId: (await parsed.getEncryptionKey()).getKeyID().toHex() };
  const other = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "other@example.invalid" }], format: "armored" });
  otherKey = { publicKey: other.publicKey };
});

async function seal(text: string, armoredKey = testKey.publicKey) {
  const encryptionKeys = await openpgp.readKey({ armoredKey });
  return encryptReport(text, armoredKey);
}

function config(overrides: Partial<Config> = {}) {
  const mails: string[] = [];
  const base: Config = {
    secret: "test secret",
    difficulty: 6,
    maxBytes: 262144,
    perIpHour: 5,
    dailyCap: 100,
    keyIds: [testKey.keyId],
    from: "alertas@zoka.network",
    to: "zokanetwork@proton.me",
    kv: new MemoryKV(),
    send: async (raw) => {
      mails.push(raw);
    },
    now: () => Date.UTC(2026, 11, 25, 18, 0, 0),
    ...overrides,
  };
  return { config: base, mails };
}

const get = (path: string) => new Request(`https://zoka.network${path}`);
const post = (body: unknown, ip = "203.0.113.7") =>
  new Request("https://zoka.network/api/bounty/report", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function challengeFor(c: Config) {
  const response = await handle(get("/api/bounty/challenge"), c);
  expect(response.status).toBe(200);
  const { challenge, difficulty } = await response.json();
  return { challenge, nonce: await solve(challenge, difficulty) };
}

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
});

describe("bug bounty Worker", () => {
  it("mails an encrypted report as PGP/MIME and returns its number", async () => {
    const { config: c, mails } = config();
    const message = await seal("Title: inflation\n\nsecret details");
    const { challenge, nonce } = await challengeFor(c);
    const response = await handle(post({ challenge, nonce, message }), c);
    expect(response.status).toBe(200);
    const answer = await response.json();
    expect(answer.id).toMatch(/^ZB-[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(answer.sha256).toMatch(/^[0-9a-f]{64}$/);

    expect(mails).toHaveLength(1);
    const raw = mails[0];
    expect(raw).toContain(`Subject: [Zoka] Bug bounty report ${answer.id}`);
    expect(raw).toContain('Content-Type: multipart/encrypted; protocol="application/pgp-encrypted"');
    expect(raw).toContain("Version: 1");
    expect(raw).not.toContain("secret details");
    expect(raw).not.toMatch(/[^\r]\n/);

    const armored = raw.slice(raw.indexOf("-----BEGIN PGP MESSAGE-----"), raw.indexOf("-----END PGP MESSAGE-----") + 25);
    const decryptionKeys = await openpgp.readPrivateKey({ armoredKey: testKey.privateKey });
    const { data } = await openpgp.decrypt({ message: await openpgp.readMessage({ armoredMessage: armored }), decryptionKeys, format: "binary" });
    const mime = new TextDecoder().decode(data as Uint8Array);
    expect(mime.startsWith("Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n")).toBe(true);
    const body = mime.split("\r\n\r\n")[1].replace(/\r\n/g, "");
    expect(new TextDecoder().decode(Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0)))).toContain("secret details");
  });

  it("refuses plain text and messages sealed to another key", async () => {
    const { config: c, mails } = config();
    for (const message of ["Title: inflation, in the clear", await seal("hello", otherKey.publicKey)]) {
      const { challenge, nonce } = await challengeFor(c);
      const response = await handle(post({ challenge, nonce, message }), c);
      expect(response.status).toBe(422);
    }
    expect(mails).toHaveLength(0);
  });

  it("refuses missing or forged work and reused challenges", async () => {
    const { config: c, mails } = config({ difficulty: 12 });
    const message = await seal("report");
    const { challenge, nonce } = await challengeFor(c);

    let bad = "0";
    while (await meetsDifficulty(challenge, bad, 12)) bad = String(Number(bad) + 1);
    expect((await handle(post({ challenge, nonce: bad, message }), c)).status).toBe(400);

    const forged = challenge.replace(/\.[0-9a-f]{64}$/, `.${"0".repeat(64)}`);
    expect((await handle(post({ challenge: forged, nonce, message }), c)).status).toBe(400);

    const easy = config({ difficulty: 2, kv: c.kv, send: c.send });
    const weak = await challengeFor(easy.config);
    expect((await handle(post({ ...weak, message }), c)).status).toBe(400);

    expect((await handle(post({ challenge, nonce, message }), c)).status).toBe(200);
    expect((await handle(post({ challenge, nonce, message }), c)).status).toBe(409);
    expect(mails).toHaveLength(1);
  });

  it("expires challenges after 15 minutes", async () => {
    let now = Date.UTC(2026, 11, 25, 18, 0, 0);
    const { config: c } = config({ now: () => now });
    const message = await seal("report");
    const { challenge, nonce } = await challengeFor(c);
    now += 16 * 60 * 1000;
    const response = await handle(post({ challenge, nonce, message }), c);
    expect(response.status).toBe(400);
    expect((await response.json()).detail).toBe("challenge expired");
  });

  it("limits reports per address and per day, and their size", async () => {
    const { config: c } = config({ perIpHour: 2, dailyCap: 3 });
    const message = await seal("report");
    const send = async (ip: string) => handle(post({ ...(await challengeFor(c)), message }, ip), c);
    expect((await send("198.51.100.1")).status).toBe(200);
    expect((await send("198.51.100.1")).status).toBe(200);
    expect((await send("198.51.100.1")).status).toBe(429);
    expect((await send("198.51.100.2")).status).toBe(200);
    expect((await send("198.51.100.3")).status).toBe(429);

    const small = config({ maxBytes: 1000 }).config;
    expect((await handle(post({ ...(await challengeFor(small)), message: "x".repeat(2000) }), small)).status).toBe(413);
  });

  it("answers 502 when the mail cannot be sent, and 404 or 405 elsewhere", async () => {
    const { config: c } = config({ send: async () => { throw new Error("no route"); } });
    const message = await seal("report");
    expect((await handle(post({ ...(await challengeFor(c)), message }), c)).status).toBe(502);
    expect((await handle(get("/api/bounty/report"), c)).status).toBe(405);
    expect((await handle(get("/api/other"), c)).status).toBe(404);
  });

  it("reads the session key packets of an OpenPGP message", async () => {
    const message = await seal("report");
    expect(dearmor(message)).not.toBeNull();
    expect(checkEncrypted(message, [testKey.keyId])).toEqual({ ok: true, keyIds: [testKey.keyId] });
    expect(checkEncrypted(message, ["0000000000000000"]).ok).toBe(false);
    expect(checkEncrypted("-----BEGIN PGP MESSAGE-----\n\nyAAA\n-----END PGP MESSAGE-----\n", [testKey.keyId]).ok).toBe(false);
  });
});
