// Downloads everything the bug bounty Worker keeps (accounts, reports and
// Season 1 claims), still encrypted, to <folder>/reports.json. Nothing in it
// can be read without the season's private key: descifrar.mjs opens it.
//
//   $env:ZOKA_BOUNTY_ADMIN_TOKEN = <the admin token>
//   node workers/bounty/tools/exportar.mjs https://zoka.network <folder> [--since <ms>]
//
// The token only travels in the Authorization header: it is never printed
// nor written to the folder.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Only https, or http to this computer (local.mjs). */
export function checkBase(base) {
  const url = new URL(base);
  const local = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new Error("la dirección tiene que ser https (o http a 127.0.0.1 o localhost)");
  }
  return url;
}

export async function exportar({ base, token, out, since = 0, fetcher = fetch }) {
  if (!token) throw new Error("falta el token de admin en ZOKA_BOUNTY_ADMIN_TOKEN");
  if (!Number.isSafeInteger(since) || since < 0) throw new Error("--since va en milisegundos desde 1970");
  const url = new URL(`/api/bounty/admin/export?since=${since}`, checkBase(base));
  const response = await fetcher(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!response.ok) {
    const answer = await response.json().catch(() => ({}));
    throw new Error(`el Worker respondió ${response.status}${typeof answer.error === "string" ? ` (${answer.error})` : ""}`);
  }
  const data = await response.json();
  if (!Array.isArray(data.accounts) || !Array.isArray(data.reports) || !Array.isArray(data.claims)) {
    throw new Error("la respuesta no tiene accounts, reports y claims");
  }
  mkdirSync(out, { recursive: true });
  const file = join(out, "reports.json");
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  return { file, accounts: data.accounts.length, reports: data.reports.length, claims: data.claims.length };
}

async function main(argv) {
  const args = [...argv];
  let since = 0;
  const at = args.indexOf("--since");
  if (at >= 0) {
    since = Number(args[at + 1]);
    args.splice(at, 2);
  }
  const [base, out] = args;
  if (!base || !out) {
    console.error("uso: node exportar.mjs <https://zoka.network> <carpeta> [--since <ms>]  (token en ZOKA_BOUNTY_ADMIN_TOKEN)");
    return 2;
  }
  try {
    const done = await exportar({ base, token: process.env.ZOKA_BOUNTY_ADMIN_TOKEN ?? "", out: resolve(out), since });
    console.log(`${done.file}: ${done.accounts} cuentas, ${done.reports} reportes, ${done.claims} reclamos (todo cifrado)`);
    return 0;
  } catch (error) {
    console.error(`no se pudo exportar: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
