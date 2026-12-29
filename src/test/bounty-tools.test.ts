// @vitest-environment node
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as openpgp from "openpgp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sha256, toHex } from "@/lib/bounty-pow";
import { normalizeClaimCode } from "@/lib/bounty-meta";
import { emptyReport, reportText } from "@/components/zoka/bounty/report";
import { handle, type Config } from "../../workers/bounty/src/handler.ts";
import { MemoryDB } from "../../workers/bounty/src/memory-db.ts";
import { exportar } from "../../workers/bounty/tools/exportar.mjs";
import { hashCode, makeCodes, winnersFrom, writeCodes } from "../../workers/bounty/tools/codigos.mjs";
import { descifrar, payoutHash } from "../../workers/bounty/tools/descifrar.mjs";

const root = path.resolve(__dirname, "../..");
const tools = path.join(root, "workers/bounty/tools");
const ADMIN = "the admin token of the tools tests";
const HOUR = 60 * 60 * 1000;
const T0 = Date.UTC(2027, 0, 21, 10, 0, 0);
const address = (fill: string) => `ZQ${fill.repeat(61).slice(0, 61)}`;
const X = address("3cbj");
const Y = address("9Kq");

// Every folder the tests make, emptied file by file at the end.
const made: string[] = [];
const folder = () => {
  const dir = mkdtempSync(path.join(tmpdir(), "zoka-bounty-tools-"));
  made.push(dir);
  return dir;
};
const empty = (dir: string) => {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) empty(full);
    else unlinkSync(full);
  }
  rmdirSync(dir);
};
afterAll(() => made.forEach(empty));

let key: { publicKey: string; privateKey: string; keyId: string };
let otherKey: string;

beforeAll(async () => {
  const generated = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "tools@example.invalid" }], format: "armored" });
  const parsed = await openpgp.readKey({ armoredKey: generated.publicKey });
  key = { publicKey: generated.publicKey, privateKey: generated.privateKey, keyId: (await parsed.getEncryptionKey()).getKeyID().toHex() };
  otherKey = (await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "other@example.invalid" }], format: "armored" })).publicKey;
});

async function seal(text: string, armoredKey = key.publicKey) {
  const message = await openpgp.createMessage({ binary: new TextEncoder().encode(text) });
  return (await openpgp.encrypt({ message, encryptionKeys: await openpgp.readKey({ armoredKey }), format: "armored" })) as string;
}

async function adminWorker(db = new MemoryDB()) {
  const config = {
    secret: "a secret for the tools tests that is long enough",
    difficulty: 1,
    keyIds: [key.keyId],
    kv: { get: async () => null, put: async () => {} },
    db,
    now: () => T0,
    adminTokenSha256: toHex(await sha256(ADMIN)),
  } as unknown as Config;
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => handle(new Request(String(input), init), config)) as typeof fetch;
  return { config, db, fetcher };
}

const fullReport = (title: string) =>
  reportText(
    {
      ...emptyReport,
      title,
      component: "Checkpoints",
      severity: "High",
      tag: "v5.7.0",
      rootCauseAt: "src/quantic/checkpoint.rs:88",
      rootCause: "The signature count ignores duplicate signers.",
      reproduction: "cargo test checkpoint_single_signature",
      output: "test checkpoint_single_signature ... ok",
      ran: "yes",
      credit: "anonymous",
    },
    new Date(T0),
    "ada",
  );

describe("exportar.mjs", () => {
  it("downloads accounts, reports and claims still encrypted, with the admin token", async () => {
    const { db, fetcher } = await adminWorker();
    await db.saveAccount(1, "ada", T0 - 900 * 24 * HOUR, T0);
    await db.setPayout(1, await seal(X), T0);
    const message = await seal(fullReport("Secret title"));
    await db.insertReport(
      { id: "ZB-AAAAAA", githubId: 1, receivedAt: T0, component: "Checkpoints", severity: "High", tag: "v5.7.0", ran: true, sha256: toHex(await sha256(message)), size: message.length, status: "received", note: "", message },
      { since: 0, perDay: 9, maxOpen: 9 },
    );
    await db.addClaims([{ codeSha256: "c".repeat(64), ref: "S1-001", amount: "500" }]);

    const out = path.join(folder(), "export");
    const done = await exportar({ base: "https://zoka.network", token: ADMIN, out, fetcher });
    expect(done).toMatchObject({ accounts: 1, reports: 1, claims: 1 });
    const written = readFileSync(path.join(out, "reports.json"), "utf8");
    const data = JSON.parse(written);
    expect(data.reports[0]).toMatchObject({ id: "ZB-AAAAAA", message });
    expect(data.accounts[0].payout).toMatch(/^-----BEGIN PGP MESSAGE-----/);
    expect(written).not.toContain("Secret title");
    expect(written).not.toContain(X);
    expect(written).not.toContain(ADMIN);

    await expect(exportar({ base: "https://zoka.network", token: "wrong", out, fetcher })).rejects.toThrow("el Worker respondió 401 (admin token required)");
    await expect(exportar({ base: "https://zoka.network", token: "", out, fetcher })).rejects.toThrow("ZOKA_BOUNTY_ADMIN_TOKEN");
    await expect(exportar({ base: "http://zoka.network", token: ADMIN, out, fetcher })).rejects.toThrow("https");
    await expect(exportar({ base: "http://127.0.0.1:8788", token: ADMIN, out, fetcher })).resolves.toMatchObject({ reports: 1 });
  });

  it("asks for the token and the folder when run without them", () => {
    const run = spawnSync(process.execPath, [path.join(tools, "exportar.mjs")], { encoding: "utf8" });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("uso:");
    const noToken = spawnSync(process.execPath, [path.join(tools, "exportar.mjs"), "https://zoka.network", folder()], {
      encoding: "utf8",
      env: { ...process.env, ZOKA_BOUNTY_ADMIN_TOKEN: "" },
    });
    expect(noToken.status).toBe(1);
    expect(noToken.stderr).toContain("falta el token de admin");
  });
});

describe("codigos.mjs", () => {
  it("makes one code per winner, keeps them in a file and gives only their hashes to upload", async () => {
    const winners = [
      { ref: "S1-ZB-7K2M9Q", amount: "15,000" },
      { ref: "S1-ZB-4H8TXA", amount: "500" },
    ];
    const codes = makeCodes(winners);
    expect(codes.map((c: { code: string }) => c.code)).toEqual([expect.stringMatching(/^ZC-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/), expect.anything()]);
    expect(new Set(codes.map((c: { code: string }) => c.code)).size).toBe(2);
    for (const c of codes) expect(c.codeSha256).toBe(toHex(await sha256(normalizeClaimCode(c.code)!)));

    const file = path.join(folder(), "codigos.txt");
    const upload = writeCodes(codes, file);
    expect(upload).toEqual({ codes: codes.map(({ codeSha256, ref, amount }: { codeSha256: string; ref: string; amount: string }) => ({ codeSha256, ref, amount })) });
    expect(JSON.stringify(upload)).not.toContain(codes[0].code);
    const plain = readFileSync(file, "utf8");
    expect(plain).toContain(`S1-ZB-7K2M9Q\t15,000\t${codes[0].code}`);
    expect(() => writeCodes(codes, file)).toThrow();
    expect(() => writeCodes(codes, path.join(root, "codigos-de-prueba.txt"))).toThrow("dentro de un repositorio git");
    expect(existsSync(path.join(root, "codigos-de-prueba.txt"))).toBe(false);

    // The upload works on the Worker, and a code from the file claims once.
    const { fetcher, db } = await adminWorker();
    const answer = await fetcher("https://zoka.network/api/bounty/admin/claims", {
      method: "POST",
      headers: { Authorization: `Bearer ${ADMIN}`, "Content-Type": "application/json" },
      body: JSON.stringify(upload),
    });
    expect(await answer.json()).toEqual({ added: 2, sent: 2 });
    expect(await db.getClaim(hashCode(codes[1].code.toLowerCase()))).toMatchObject({ ref: "S1-ZB-4H8TXA", amount: "500", payout: null });

    expect(() => makeCodes([{ ref: "bad ref", amount: "1" }])).toThrow("ref no válida");
    expect(() => makeCodes([{ ref: "S1-1", amount: "-5" }])).toThrow("monto no válido");
    expect(winnersFrom("3")).toEqual([{ ref: "S1-001", amount: "0" }, { ref: "S1-002", amount: "0" }, { ref: "S1-003", amount: "0" }]);
  });

  it("prints only the hashes when run", () => {
    const dir = folder();
    const list = path.join(dir, "ganadores.json");
    writeFileSync(list, JSON.stringify([{ ref: "S1-ZB-7K2M9Q", amount: "15,000" }]));
    const file = path.join(dir, "codigos.txt");
    const run = spawnSync(process.execPath, [path.join(tools, "codigos.mjs"), list, file], { encoding: "utf8" });
    expect(run.status).toBe(0);
    const code = /\t(ZC-\S+)/.exec(readFileSync(file, "utf8"))![1];
    expect(run.stdout).not.toContain(code);
    expect(JSON.parse(run.stdout)).toEqual({ codes: [{ codeSha256: hashCode(code), ref: "S1-ZB-7K2M9Q", amount: "15,000" }] });
    const again = spawnSync(process.execPath, [path.join(tools, "codigos.mjs"), list, file], { encoding: "utf8" });
    expect(again.status).toBe(1);
  });
});

describe("descifrar.mjs", () => {
  /** An export with what triage must catch: a shared address, a burst, a thin report, a broken one. */
  async function exportFolder() {
    const db = new MemoryDB();
    const add = async (id: string, githubId: number, receivedAt: number, message: string, status = "received", sha?: string) =>
      db.insertReport(
        { id, githubId, receivedAt, component: "Checkpoints", severity: "High", tag: "v5.7.0", ran: true, sha256: sha ?? toHex(await sha256(message)), size: message.length, status, note: "", message },
        { since: 0, perDay: 99, maxOpen: 99 },
      );
    await db.saveAccount(1, "ada", T0 - 900 * 24 * HOUR, T0);
    await db.saveAccount(2, "bob", T0 - 400 * 24 * HOUR, T0);
    await db.saveAccount(3, "cy", T0 - 300 * 24 * HOUR, T0);
    await db.setPayout(1, await seal(X), T0);
    await db.setPayout(2, await seal(` ${X}\n`), T0 + HOUR);
    await db.setPayout(3, await seal("not an address"), T0);
    await add("ZB-AAAAAA", 1, T0, await seal(fullReport("Checkpoint accepted with one signature")));
    await add("ZB-BBBBBB", 1, T0 + HOUR, await seal("Just a description, nothing else."));
    for (let i = 0; i < 4; i++) await add(`ZB-C${i}C${i}C${i}`, 2, T0 + i * 5 * HOUR, await seal(fullReport(`Burst ${i}`)));
    await add("ZB-DDDDDD", 3, T0, await seal(fullReport("Sealed elsewhere"), otherKey));
    await add("ZB-EEEEEE", 3, T0 + 2 * HOUR, await seal(fullReport("Tampered")), "reproducing", "0".repeat(64));
    await db.addClaims([
      { codeSha256: "a".repeat(64), ref: "S1-001", amount: "15,000" },
      { codeSha256: "b".repeat(64), ref: "S1-002", amount: "500" },
      { codeSha256: "e".repeat(64), ref: "S1-003", amount: "3,000" },
    ]);
    await db.claim("a".repeat(64), await seal(X), T0);
    await db.claim("b".repeat(64), await seal(Y), T0);
    const dir = folder();
    writeFileSync(path.join(dir, "reports.json"), JSON.stringify({ exportedAt: new Date(T0).toISOString(), since: 0, ...(await db.exportAll(0)) }));
    return dir;
  }

  it("writes each report, the index and the alerts, and returns only counts", async () => {
    const dir = await exportFolder();
    const out = path.join(folder(), "triage");
    const counts = await descifrar({ armoredKey: key.privateKey, input: dir, output: out });
    expect(counts).toEqual({
      output: out,
      reports: 8,
      opened: 7,
      accounts: 3,
      claims: 3,
      payouts: 5,
      alerts: { samePayout: 1, overQuota: 1, missingSections: 1, sha256Mismatch: 1, undecryptable: 1, invalidPayout: 1 },
    });
    expect(JSON.stringify(counts)).not.toMatch(/Checkpoint accepted|ZQ3cbj/);

    expect(readFileSync(path.join(out, "texto", "ZB-AAAAAA.txt"), "utf8")).toBe(fullReport("Checkpoint accepted with one signature"));
    expect(existsSync(path.join(out, "texto", "ZB-DDDDDD.txt"))).toBe(false);

    const index = JSON.parse(readFileSync(path.join(out, "indice.json"), "utf8"));
    const first = index.reports.find((r: { id: string }) => r.id === "ZB-AAAAAA");
    expect(first).toMatchObject({
      receivedAt: new Date(T0).toISOString(),
      githubId: 1,
      login: "ada",
      component: "Checkpoints",
      severity: "High",
      tag: "v5.7.0",
      ran: true,
      status: "received",
      sha256Ok: true,
      payoutHash: payoutHash(X),
      decrypted: true,
      header: true,
      sections: { missing: [] },
    });
    expect(payoutHash(X)).toMatch(/^[0-9a-f]{10}$/);
    expect(first.sections.present).toEqual(expect.arrayContaining(["Title", "Reproduction", "Output", "Root cause at"]));
    expect(index.accounts.find((a: { githubId: number }) => a.githubId === 1)).toMatchObject({ payoutHash: payoutHash(X), payoutMasked: `${X.slice(0, 6)}…${X.slice(-4)}`, payoutValid: true, reports: 2 });
    expect(index.claims).toEqual([
      expect.objectContaining({ ref: "S1-001", amount: "15,000", payoutHash: payoutHash(X), payoutValid: true }),
      expect.objectContaining({ ref: "S1-002", payoutHash: payoutHash(Y) }),
      expect.objectContaining({ ref: "S1-003", payoutHash: null, claimedAt: null }),
    ]);
    const everything = readFileSync(path.join(out, "indice.json"), "utf8") + readFileSync(path.join(out, "alertas.json"), "utf8");
    expect(everything).not.toContain(X);
    expect(everything).not.toContain(Y);
    expect(everything).not.toContain("duplicate signers");

    const alerts = JSON.parse(readFileSync(path.join(out, "alertas.json"), "utf8"));
    expect(alerts.samePayout).toEqual([
      { payoutHash: payoutHash(X), accounts: [{ githubId: 1, login: "ada" }, { githubId: 2, login: "bob" }], claims: ["S1-001"], severalAccounts: true },
    ]);
    expect(alerts.overQuota).toEqual([{ githubId: 2, login: "bob", reason: "more than 3 reports within 24 hours" }]);
    expect(alerts.missingSections).toEqual([
      expect.objectContaining({ id: "ZB-BBBBBB", login: "ada", header: false, missing: expect.arrayContaining(["Reproduction", "Output", "Tested tag or commit"]) }),
    ]);
    expect(alerts.sha256Mismatch).toEqual([{ id: "ZB-EEEEEE" }]);
    expect(alerts.undecryptable).toEqual([{ kind: "report", ref: "ZB-DDDDDD" }]);
    expect(alerts.invalidPayout).toEqual([{ kind: "account payout", ref: 3 }]);
  });

  it("opens a key with a passphrase only when given one", async () => {
    const dir = await exportFolder();
    const locked = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "locked@example.invalid" }], passphrase: "correct horse", format: "armored" });
    await expect(descifrar({ armoredKey: locked.privateKey, input: dir, output: path.join(folder(), "a") })).rejects.toThrow("ZOKA_BOUNTY_KEY_PASSPHRASE");
    const done = await descifrar({ armoredKey: locked.privateKey, passphrase: "correct horse", input: dir, output: path.join(folder(), "b") });
    expect(done.opened).toBe(0);
    await expect(descifrar({ armoredKey: key.publicKey, input: dir, output: path.join(folder(), "c") })).rejects.toThrow("no trae una clave privada");
    await expect(descifrar({ armoredKey: key.privateKey, input: dir, output: path.join(root, "triage-de-prueba") })).rejects.toThrow("dentro de un repositorio git");
    expect(existsSync(path.join(root, "triage-de-prueba"))).toBe(false);
  });

  it("takes the key only from standard input and prints nothing decrypted", async () => {
    const dir = await exportFolder();
    const script = path.join(tools, "descifrar.mjs");
    const run = spawnSync(process.execPath, [script, dir], { input: `\uFEFF${key.privateKey.replace(/\n/g, "\r\n")}`, encoding: "utf8" });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("7 de 8 reportes abiertos, 3 cuentas, 3 reclamos, 5 direcciones");
    expect(run.stdout).toContain("alertas: samePayout 1, overQuota 1, missingSections 1, sha256Mismatch 1, undecryptable 1, invalidPayout 1");
    for (const secret of ["Checkpoint accepted", "duplicate signers", "Just a description", X, Y, "PRIVATE KEY"]) {
      expect(run.stdout).not.toContain(secret);
      expect(run.stderr).not.toContain(secret);
    }
    expect(existsSync(path.join(dir, "texto", "ZB-AAAAAA.txt"))).toBe(true);

    const noKey = spawnSync(process.execPath, [script, dir], { input: "", encoding: "utf8" });
    expect(noKey.status).toBe(1);
    expect(noKey.stderr).toContain("no trae una clave privada");
    const extra = spawnSync(process.execPath, [script, dir, path.join(dir, "x"), key.privateKey], { input: "", encoding: "utf8" });
    expect(extra.status).toBe(2);
  });
});
