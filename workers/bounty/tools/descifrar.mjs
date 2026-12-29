// Opens an export of exportar.mjs with the season's private key, for triage.
//
//   <the private key, armored> | node workers/bounty/tools/descifrar.mjs <export folder> [output folder]
//
// The key is read only from standard input: never from a file path or an
// argument, so it stays out of the shell history and the process list. If
// it has a passphrase, put it in ZOKA_BOUNTY_KEY_PASSPHRASE.
//
// It writes, in the output folder (the export folder by default, never
// inside a git repository):
//   texto/<id>.txt  each report as the researcher wrote it
//   indice.json     reports, accounts and claims with their metadata; payout
//                   addresses only as payoutHash (the first 10 hex of the
//                   SHA-256 of the address) and masked
//   alertas.json    the same address on more than one account or claim,
//                   accounts over their limits, reports missing required
//                   sections, hashes that do not match, what did not open
// The console only gets counts: nothing decrypted is ever printed.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as openpgp from "openpgp";
import { SEASON2_HEADER, isMainnetAddress, openStatuses, parseReport, reportSections } from "../../../src/lib/bounty-meta.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const iso = (ms) => (typeof ms === "number" ? new Date(ms).toISOString() : null);

/** The closest folder above `path` that holds a .git, or null. */
export function insideGit(path) {
  for (let dir = resolve(path); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

/** The first 10 hex characters of the SHA-256 of the address, to compare without showing it. */
export const payoutHash = (address) => sha256(address.trim()).slice(0, 10);
const masked = (address) => (address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : "…");

export async function readKey(armoredKey, passphrase) {
  const text = armoredKey.replace(/^\uFEFF/, "").trim();
  if (!text.includes("BEGIN PGP PRIVATE KEY BLOCK")) throw new Error("la entrada estándar no trae una clave privada OpenPGP");
  let key = await openpgp.readPrivateKey({ armoredKey: text });
  if (!key.isDecrypted()) {
    if (!passphrase) throw new Error("la clave tiene frase: ponela en ZOKA_BOUNTY_KEY_PASSPHRASE");
    key = await openpgp.decryptKey({ privateKey: key, passphrase });
  }
  return key;
}

/**
 * Opens the export in `input` with `armoredKey` and writes the triage files
 * to `output`. Returns only counts.
 */
export async function descifrar({ armoredKey, passphrase, input, output = input, perDay = 3, maxOpen = 10 }) {
  const out = resolve(output);
  const repo = insideGit(out);
  if (repo) throw new Error(`la carpeta de salida queda dentro de un repositorio git (${repo}): elegí una fuera`);
  const data = JSON.parse(readFileSync(join(resolve(input), "reports.json"), "utf8"));
  const key = await readKey(armoredKey, passphrase);
  const open = async (armored) => {
    const message = await openpgp.readMessage({ armoredMessage: armored });
    const { data: bytes } = await openpgp.decrypt({ message, decryptionKeys: key, format: "binary" });
    return new TextDecoder().decode(bytes);
  };

  const alerts = { samePayout: [], overQuota: [], missingSections: [], sha256Mismatch: [], undecryptable: [], invalidPayout: [] };
  const holders = new Map();
  const hold = (hash, kind, who) => {
    if (!holders.has(hash)) holders.set(hash, { payoutHash: hash, accounts: [], claims: [] });
    holders.get(hash)[kind].push(who);
  };
  const payoutOf = async (armored, kind, ref) => {
    if (!armored) return { payoutHash: null, payoutMasked: null, payoutValid: null };
    try {
      const address = (await open(armored)).trim();
      const valid = isMainnetAddress(address);
      if (!valid) alerts.invalidPayout.push({ kind, ref });
      return { payoutHash: payoutHash(address), payoutMasked: masked(address), payoutValid: valid };
    } catch {
      alerts.undecryptable.push({ kind, ref });
      return { payoutHash: null, payoutMasked: null, payoutValid: false };
    }
  };

  const logins = new Map(data.accounts.map((a) => [a.githubId, a.login]));
  const accounts = [];
  for (const account of data.accounts) {
    const payout = await payoutOf(account.payout, "account payout", account.githubId);
    if (payout.payoutHash) hold(payout.payoutHash, "accounts", { githubId: account.githubId, login: account.login });
    const own = data.reports.filter((r) => r.githubId === account.githubId);
    accounts.push({
      githubId: account.githubId,
      login: account.login,
      accountCreatedAt: iso(account.accountCreatedAt),
      firstSeen: iso(account.firstSeen),
      invalidCount: account.invalidCount,
      banned: account.banned,
      payoutReceivedAt: iso(account.payoutReceivedAt),
      ...payout,
      reports: own.length,
    });

    const times = own.map((r) => r.receivedAt).sort((a, b) => a - b);
    // The Worker counts a report received exactly 24 hours earlier too.
    const burst = times.some((t, i) => i + perDay < times.length && times[i + perDay] - t <= DAY_MS);
    if (burst) alerts.overQuota.push({ githubId: account.githubId, login: account.login, reason: `more than ${perDay} reports within 24 hours` });
    const openNow = own.filter((r) => openStatuses.includes(r.status)).length;
    if (openNow > maxOpen) alerts.overQuota.push({ githubId: account.githubId, login: account.login, reason: `${openNow} reports open, more than ${maxOpen}` });
  }

  const claims = [];
  for (const claim of data.claims) {
    const payout = await payoutOf(claim.payout, "claim", claim.ref);
    if (payout.payoutHash) hold(payout.payoutHash, "claims", claim.ref);
    claims.push({ ref: claim.ref, amount: claim.amount, codeSha256: String(claim.codeSha256).slice(0, 12), claimedAt: iso(claim.claimedAt), ...payout });
  }

  mkdirSync(join(out, "texto"), { recursive: true });
  const required = reportSections.filter((s) => s.required).map((s) => s.name);
  const reports = [];
  let opened = 0;
  for (const report of data.reports) {
    const id = String(report.id);
    const safe = /^ZB-[0-9A-Z]{6}$/.test(id);
    const sha256Ok = sha256(report.message) === report.sha256;
    if (!sha256Ok) alerts.sha256Mismatch.push({ id });
    const account = accounts.find((a) => a.githubId === report.githubId);
    let text = null;
    try {
      text = await open(report.message);
      opened++;
    } catch {
      alerts.undecryptable.push({ kind: "report", ref: id });
    }
    let present = [];
    let missing = required;
    let header = false;
    if (text !== null) {
      if (safe) writeFileSync(join(out, "texto", `${id}.txt`), text, { mode: 0o600 });
      header = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] === SEASON2_HEADER;
      const sections = parseReport(text);
      present = Object.keys(sections);
      missing = required.filter((name) => !sections[name]);
      if (missing.length || !header) alerts.missingSections.push({ id, githubId: report.githubId, login: logins.get(report.githubId) ?? null, missing, header });
    }
    reports.push({
      id,
      receivedAt: iso(report.receivedAt),
      githubId: report.githubId,
      login: logins.get(report.githubId) ?? null,
      component: report.component,
      severity: report.severity,
      tag: report.tag,
      ran: report.ran,
      status: report.status,
      note: report.note,
      sha256: report.sha256,
      sha256Ok,
      size: report.size,
      payoutHash: account?.payoutHash ?? null,
      decrypted: text !== null,
      header,
      sections: { present, missing },
    });
  }

  for (const group of holders.values()) {
    if (group.accounts.length + group.claims.length > 1) alerts.samePayout.push({ ...group, severalAccounts: group.accounts.length > 1 });
  }

  writeFileSync(join(out, "indice.json"), `${JSON.stringify({ exportedAt: data.exportedAt ?? null, reports, accounts, claims }, null, 2)}\n`, { mode: 0o600 });
  writeFileSync(join(out, "alertas.json"), `${JSON.stringify(alerts, null, 2)}\n`, { mode: 0o600 });
  return {
    output: out,
    reports: data.reports.length,
    opened,
    accounts: accounts.length,
    payouts: accounts.filter((a) => a.payoutHash).length + claims.filter((c) => c.payoutHash).length,
    claims: claims.length,
    alerts: Object.fromEntries(Object.entries(alerts).map(([name, list]) => [name, list.length])),
  };
}

async function main(argv) {
  const [input, output] = argv;
  if (!input || argv.length > 2) {
    console.error("uso: <clave privada> | node descifrar.mjs <carpeta del export> [carpeta de salida]");
    return 2;
  }
  if (process.stdin.isTTY) {
    console.error("la clave privada va por la entrada estándar (un pipe), nunca escrita en la consola ni como argumento");
    return 2;
  }
  let armoredKey = "";
  for await (const chunk of process.stdin) armoredKey += chunk;
  try {
    const done = await descifrar({ armoredKey, passphrase: process.env.ZOKA_BOUNTY_KEY_PASSPHRASE, input, output: output ?? input });
    armoredKey = "";
    const alerts = Object.entries(done.alerts).map(([name, count]) => `${name} ${count}`).join(", ");
    console.log(`${done.output}: ${done.opened} de ${done.reports} reportes abiertos, ${done.accounts} cuentas, ${done.claims} reclamos, ${done.payouts} direcciones`);
    console.log(`alertas: ${alerts}`);
    return 0;
  } catch (error) {
    console.error(`no se pudo descifrar: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
