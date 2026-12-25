#!/usr/bin/env node
// The "Coming soon" pages of app.zoka.network, explorer.zoka.network and
// pool.zoka.network, until launch day (proximamente/README.md).
//
//   node proximamente/build.mjs [--out proximamente/dist] [--abre <unix>]
//
// Without --abre the pages say "Coming soon · Q1 2027" and give no date. From
// the day the date is announced, --abre with the opening time (Unix seconds,
// the same value as MAINNET_OPENING_UNIX in src/components/zoka/network.ts)
// writes the opening, in UTC, instead.
//
// One static page per site, in zoka.network's style (black, glass, pills;
// pink only on QUANTIC), with no script and a strict CSP. It writes
// <out>/billetera, <out>/explorador and <out>/pool, and <out>/sitios.json in
// the format of the node repository's scripts/mainnet-sitios.py, so
// `mainnet-sitios.py publicar --salida <out>` puts the first two in the same
// Pages projects launch day uses (zokawallet-mainnet, zokascan-mainnet). The
// pool goes to zokapool-mainnet by hand (README). On launch day the real sites
// replace these pages in the same projects: nothing to create or move then.

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const TARGET = "Q1 2027";
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const args = process.argv.slice(2);
const outArg = args.indexOf("--out");
const out = resolve(outArg >= 0 ? args[outArg + 1] : join(here, "dist"));
const abreArg = args.indexOf("--abre");
const abre = abreArg >= 0 ? Number(args[abreArg + 1]) : null;
if (abre !== null && !(Number.isInteger(abre) && abre > 1_700_000_000)) {
  console.error("--abre takes the opening time in Unix seconds");
  process.exit(1);
}
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n) => String(n).padStart(2, "0");
// The same text as openingLabel() in MainnetCountdown.tsx.
const openingLabel = (unix) => {
  const d = new Date(unix * 1000);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
};
const when = abre === null ? `Coming soon · ${TARGET}` : `Opens ${openingLabel(abre)}`;

const sites = [
  {
    key: "billetera",
    host: "app.zoka.network",
    project: "zokawallet-mainnet",
    label: "Web wallet",
    title: "The mainnet's web wallet",
    text: "Your ZOKA in the browser, nothing to install: your recovery words, your balance and the proof of every payment stay on your device.",
    testnet: { host: "wallet.zoka.network", label: "Try the web wallet on the testnet" },
  },
  {
    key: "explorador",
    host: "explorer.zoka.network",
    project: "zokascan-mainnet",
    label: "ZokaScan",
    title: "The mainnet's explorer",
    text: "Blocks, network charts, the circulating supply and the Treasury page with its three view keys, from the mainnet's first block.",
    testnet: { host: "zokascan.cc", label: "Explore the testnet on ZokaScan" },
  },
  {
    key: "pool",
    host: "pool.zoka.network",
    project: "zokapool-mainnet",
    label: "Mining pool",
    title: "The mainnet's mining pool",
    text: "Mine with XMRig at stratum.pool.zoka.network:4444. Each block the pool finds pays its miners in its own coinbase, so the pool never holds their coins. Fee: 1%.",
    testnet: { host: "testnet-pool.zoka.network", label: "Mine on the testnet pool" },
  },
];

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const github = '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>';
const x = '<path d="M4 3h4.5L20 21h-4.5L4 3Z"/><path d="m20 3-7 8M4 21l7-8"/>';
const discord = '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>';
const icon = (paths, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const page = (s) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escape(s.label)} · Zoka Quantic Mainnet · ${escape(abre === null ? "Coming soon" : `Opens ${openingLabel(abre)}`)}</title>
    <meta name="description" content="${escape(`${s.title}, at ${s.host}. ${when}. ${s.text}`)}" />
    <link rel="canonical" href="https://${s.host}/" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <link rel="apple-touch-icon" href="/zoka-icon.png" />
    <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/style.css" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${escape(`${s.label} · Zoka Quantic Mainnet`)}" />
    <meta property="og:description" content="${escape(`${when}. ${s.text}`)}" />
    <meta property="og:url" content="https://${s.host}/" />
    <meta property="og:image" content="https://zoka.network/zoka-icon.png" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:site" content="@zokanetwork" />
  </head>
  <body>
    <header class="top">
      <a class="brand" href="https://zoka.network/">ZOKA QUANTIC</a>
      <a class="top-link" href="https://zoka.network/#mainnet">The mainnet</a>
    </header>
    <main class="stage">
      <div class="halo" aria-hidden="true"></div>
      <section class="card" aria-labelledby="title">
        <p class="eyebrow"><span class="dot" aria-hidden="true"></span>Zoka <span class="pink">Quantic</span> Mainnet</p>
        <h1 id="title">${escape(s.label)}</h1>
        <p class="host">${escape(s.host)}</p>
        <p class="soon">${escape(when)}</p>
        <p class="text">${escape(s.text)}</p>
        <p class="note">This page becomes the mainnet's ${escape(s.label === "ZokaScan" ? "explorer" : s.label.toLowerCase())} ${abre === null ? "on launch day. The date is announced a week before, on zoka.network." : "at the opening."}</p>
        <div class="actions">
          <a class="cta cta-primary" href="https://zoka.network/#mainnet">The mainnet on zoka.network</a>
          <a class="cta" href="https://${s.testnet.host}/">${escape(s.testnet.label)} <span aria-hidden="true">↗</span></a>
        </div>
        <p class="testnet">Testnet coins have no value and never become mainnet coins.</p>
      </section>
    </main>
    <footer class="foot">
      <span>© Zoka Quantic</span>
      <nav class="social" aria-label="Zoka elsewhere">
        <a href="https://github.com/zoka-network" aria-label="GitHub">${icon(github, 18)}</a>
        <a href="https://x.com/zokanetwork" aria-label="X / Twitter">${icon(x, 17)}</a>
        <a href="https://discord.gg/uZRPcNb3m7" aria-label="Discord">${icon(discord, 18)}</a>
      </nav>
    </footer>
  </body>
</html>
`;

const headers = `# no-transform: Cloudflare serves the page exactly as built, with no script
# of its own, and mainnet-sitios.py can compare it byte by byte.
/*
  Cache-Control: public, max-age=0, must-revalidate, no-transform
  Content-Security-Policy: default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
`;

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

let commit = "sin-commit";
try {
  commit = execSync("git rev-parse HEAD", { cwd: root }).toString().trim();
  if (execSync("git status --porcelain -- proximamente", { cwd: root }).toString().trim()) commit += " (con cambios sin commit)";
} catch {
  // Not in a git checkout: sitios.json says so.
}

if (existsSync(out)) rmSync(out, { recursive: true });
const manifest = { proximamente: true, abre, sitios: {} };
for (const s of sites) {
  const dir = join(out, s.key);
  mkdirSync(join(dir, "fonts"), { recursive: true });
  writeFileSync(join(dir, "index.html"), page(s));
  writeFileSync(join(dir, "_headers"), headers);
  copyFileSync(join(here, "style.css"), join(dir, "style.css"));
  copyFileSync(join(root, "public", "favicon.ico"), join(dir, "favicon.ico"));
  copyFileSync(join(root, "public", "zoka-icon.png"), join(dir, "zoka-icon.png"));
  for (const f of ["inter-latin.woff2", "jetbrains-mono-latin.woff2"]) copyFileSync(join(root, "public", "fonts", f), join(dir, "fonts", f));
  const archivos = Object.fromEntries(walk(dir).map((f) => [relative(dir, f).split("\\").join("/"), sha256(f)]));
  manifest.sitios[s.key] = { url: `https://${s.host}`, proyecto: s.project, commit, archivos };
}
writeFileSync(join(out, "sitios.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Coming soon pages in ${out}:`);
for (const s of sites) console.log(`  ${s.key.padEnd(10)} ${s.host.padEnd(22)} -> Pages ${s.project}  index.html ${manifest.sitios[s.key].archivos["index.html"].slice(0, 16)}…`);
