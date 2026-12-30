// Makes the one-time claim codes of Season 1: one per winner, sent to each
// privately. The plain codes go to a file for the maintainer (never inside
// a git repository, never overwritten); the output is only the JSON with
// their SHA-256, which `rewards.py load` takes. The rewards service never
// sees a code until its winner types it.
//
//   node workers/bounty/tools/codigos.mjs <ganadores.json | cantidad> <archivo-de-codigos> > hashes.json
//
// ganadores.json: [{"ref": "S1-ZB-7K2M9Q", "amount": "15,000"}, ...]. With a
// number instead, the refs are S1-001… and the amounts 0, to fill in before
// the upload.

import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { newClaimCode, normalizeClaimCode } from "../../../src/lib/bounty-meta.ts";

const REF = /^[A-Za-z0-9._#:-]{1,64}$/;
const AMOUNT = /^[0-9][0-9,]{0,14}$/;

/** The closest folder above `path` that holds a .git, or null. */
export function insideGit(path) {
  for (let dir = resolve(path); ; dir = dirname(dir)) {
    if (existsSync(resolve(dir, ".git"))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

export const hashCode = (code) => createHash("sha256").update(normalizeClaimCode(code) ?? "").digest("hex");

/** One code per winner: [{ref, amount, code, codeSha256}]. */
export function makeCodes(winners, random = (n) => randomBytes(n)) {
  const seen = new Set();
  return winners.map(({ ref, amount }) => {
    if (typeof ref !== "string" || !REF.test(ref)) throw new Error(`ref no válida: ${JSON.stringify(ref)}`);
    if (typeof amount !== "string" || !AMOUNT.test(amount)) throw new Error(`monto no válido para ${ref}: ${JSON.stringify(amount)}`);
    let code;
    do code = newClaimCode(random(8));
    while (seen.has(code));
    seen.add(code);
    return { ref, amount, code, codeSha256: hashCode(code) };
  });
}

export function winnersFrom(arg) {
  if (/^\d{1,4}$/.test(arg)) {
    const count = Number(arg);
    if (count < 1 || count > 500) throw new Error("entre 1 y 500 códigos");
    return Array.from({ length: count }, (_, i) => ({ ref: `S1-${String(i + 1).padStart(3, "0")}`, amount: "0" }));
  }
  const list = JSON.parse(readFileSync(arg, "utf8"));
  if (!Array.isArray(list) || list.length < 1 || list.length > 500) throw new Error("ganadores.json tiene que ser una lista de 1 a 500 {ref, amount}");
  const refs = new Set(list.map((w) => w.ref));
  if (refs.size !== list.length) throw new Error("hay refs repetidas en ganadores.json");
  return list;
}

/** Writes the plain codes (refusing to overwrite or to write inside git) and returns the upload JSON. */
export function writeCodes(codes, file) {
  const repo = insideGit(dirname(resolve(file)));
  if (repo) throw new Error(`${file} queda dentro de un repositorio git (${repo}): elegí una carpeta fuera`);
  const lines = [
    "# Códigos de reclamo de la Season 1: uno por ganador, de un solo uso. Mandá cada uno en privado.",
    "# ref\tmonto (ZOKA)\tcódigo",
    ...codes.map((c) => `${c.ref}\t${c.amount}\t${c.code}`),
    "",
  ];
  writeFileSync(file, lines.join("\n"), { flag: "wx", mode: 0o600 });
  return { codes: codes.map(({ codeSha256, ref, amount }) => ({ codeSha256, ref, amount })) };
}

function main(argv) {
  const [source, file] = argv;
  if (!source || !file) {
    console.error("uso: node codigos.mjs <ganadores.json | cantidad> <archivo-de-codigos> > hashes.json");
    return 2;
  }
  try {
    const winners = winnersFrom(source);
    const upload = writeCodes(makeCodes(winners), resolve(file));
    console.log(JSON.stringify(upload, null, 2));
    console.error(`${upload.codes.length} códigos en ${resolve(file)}; arriba, solo sus hashes para rewards.py load`);
    if (winners.some((w) => w.amount === "0")) console.error("los montos quedaron en 0: completalos en el JSON antes de subirlo");
    return 0;
  } catch (error) {
    console.error(`no se generaron códigos: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
