// The bug bounty Worker on this computer, to try the page before deploying.
// It runs the same handler.ts as Cloudflare, with the values of
// wrangler.toml, the storage in memory (memory-db.ts) and, instead of
// sending mail, each notice written to workers/bounty/.correo-local/
// (ignored by git).
//
//   BOUNTY_FAKE_GITHUB=1 node workers/bounty/local.mjs     (127.0.0.1:8788)
//   VITE_BOUNTY_PREVIEW=1 npx vite build
//   BOUNTY_PROXY=http://127.0.0.1:8788 npx vite preview
//
// BOUNTY_FAKE_GITHUB=1 signs in without GitHub: the sign-in button comes
// straight back as BOUNTY_FAKE_LOGIN (created BOUNTY_FAKE_CREATED). Without
// it, GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET of an OAuth App whose
// callback is ${BOUNTY_SITE}/api/bounty/callback are needed.
// BOUNTY_DEMO=1 adds a few reports to that account, for screenshots.
//
// Needs Node 23.6 or newer, which runs the .ts files as they are.

import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes } from "node:crypto";
import { handle, mainnetHeightReader } from "./src/handler.ts";
import { MemoryDB } from "./src/memory-db.ts";

const here = dirname(fileURLToPath(import.meta.url));
const toml = readFileSync(join(here, "wrangler.toml"), "utf8");
const vars = Object.fromEntries(
  [...toml.slice(toml.indexOf("[vars]")).matchAll(/^([A-Z_0-9]+)\s*=\s*"([^"]*)"/gm)].map((m) => [m[1], m[2]]),
);
const setting = (name) => process.env[name] ?? vars[name];

const port = Number(process.env.PORT ?? 8788);
const site = (process.env.BOUNTY_SITE ?? "http://localhost:4173").replace(/\/+$/, "");
const fake = process.env.BOUNTY_FAKE_GITHUB === "1";
const fakeUser = {
  id: Number(process.env.BOUNTY_FAKE_ID ?? 4242),
  login: process.env.BOUNTY_FAKE_LOGIN ?? "ada-lovelace",
  created_at: process.env.BOUNTY_FAKE_CREATED ?? "2019-03-01T10:00:00Z",
};
const FAKE_AUTHORIZE = "/api/bounty/__fake-github/authorize";

const store = new Map();
const kv = {
  async get(key) {
    const item = store.get(key);
    if (!item || item.until < Date.now()) return null;
    return item.value;
  },
  async put(key, value, options) {
    store.set(key, { value, until: options?.expirationTtl ? Date.now() + options.expirationTtl * 1000 : Infinity });
  },
};
const db = new MemoryDB();

const mailbox = join(here, ".correo-local");
mkdirSync(mailbox, { recursive: true });

// The local season is open from now for four weeks unless SEASON_OPENS and
// SEASON_CLOSES say otherwise.
const startedAt = Date.now();
const time = (name, fallback) => (setting(name) ? Number(setting(name)) : fallback);

const fakeFetch = async (input, init) => {
  const url = String(input);
  if (url === "https://github.com/login/oauth/access_token") return Response.json({ access_token: "fake-token", token_type: "bearer", scope: "" });
  if (url === "https://api.github.com/user") return Response.json(fakeUser);
  return fetch(input, init);
};

let adminToken = process.env.ZOKA_BOUNTY_ADMIN_TOKEN;
if (!adminToken) {
  adminToken = randomBytes(24).toString("hex");
  console.log(`token de admin de esta sesión local: ${adminToken}`);
}

const config = {
  secret: process.env.BOUNTY_SECRET ?? randomBytes(32).toString("hex"),
  difficulty: Number(setting("DIFFICULTY")),
  maxBytes: Number(setting("MAX_BYTES")),
  perIpHour: Number(setting("PER_IP_HOUR")),
  dailyCap: Number(setting("DAILY_CAP")),
  keyIds: setting("RECIPIENT_KEY_IDS").split(",").map((id) => id.trim().toLowerCase()),
  from: setting("FROM"),
  to: setting("TO"),
  kv,
  db,
  async send(raw) {
    const id = /^X-Zoka-Report: (\S+)/m.exec(raw)?.[1] ?? `sin-numero-${Date.now()}`;
    const file = join(mailbox, `${id}.eml`);
    writeFileSync(file, raw);
    console.log(`aviso de ${config.from} a ${config.to}: ${file}`);
  },
  now: () => Date.now(),
  github: {
    clientId: fake ? "fake-client" : process.env.GITHUB_CLIENT_ID ?? "",
    clientSecret: fake ? "fake-secret" : process.env.GITHUB_CLIENT_SECRET ?? "",
    redirectUri: process.env.REDIRECT_URI ?? `${site}/api/bounty/callback`,
    authorizeUrl: fake ? `${site}${FAKE_AUTHORIZE}` : undefined,
    fetch: fake ? fakeFetch : (input, init) => fetch(input, init),
  },
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? `${site},http://127.0.0.1:4173,http://localhost:8080,http://127.0.0.1:8080`)
    .split(",")
    .map((o) => o.trim()),
  season: {
    opens: time("SEASON_OPENS", startedAt - 60_000),
    closes: time("SEASON_CLOSES", startedAt + 28 * 24 * 60 * 60 * 1000),
    closed: /^(1|true|yes)$/i.test(setting("SEASON_CLOSED") ?? ""),
  },
  minAccountAgeDays: Number(setting("MIN_ACCOUNT_AGE_DAYS")),
  perAccountDay: Number(setting("PER_ACCOUNT_DAY")),
  maxOpen: Number(setting("MAX_OPEN")),
  adminTokenSha256: createHash("sha256").update(adminToken).digest("hex"),
  mainnetHeight: mainnetHeightReader(setting("MAINNET_STATUS_URL") ?? "", (input, init) => fetch(input, init), () => Date.now()),
  payoutDeadlineHeight: Number(setting("PAYOUT_DEADLINE_HEIGHT")),
  claimPerIpHour: Number(setting("CLAIM_PER_IP_HOUR")),
  claimDelayMs: Number(setting("CLAIM_DELAY_MS")),
  secureCookies: false,
};

if (!fake && (!config.github.clientId || !config.github.clientSecret)) {
  console.log("Sin BOUNTY_FAKE_GITHUB=1 ni GITHUB_CLIENT_ID/GITHUB_CLIENT_SECRET el botón de GitHub no va a andar.");
}

if (process.env.BOUNTY_DEMO === "1") {
  const hour = 60 * 60 * 1000;
  await db.saveAccount(fakeUser.id, fakeUser.login, Date.parse(fakeUser.created_at), startedAt - 3 * 24 * hour);
  const demo = [
    ["ZB-7K2M9Q", 50, "Consensus & ledger", "Critical", "accepted", "Confirmed on the season tag. Critical, fixed in the next release."],
    ["ZB-4H8TXA", 30, "Node & networking", "Medium", "duplicate", "Same root cause as known issue KI-03."],
    ["ZB-Q1N6RD", 6, "Wallet engine", "High", "reproducing", ""],
    ["ZB-W3C0EP", 1, "Checkpoints", "Low", "received", ""],
  ];
  for (const [id, hoursAgo, component, severity, status, note] of demo) {
    const receivedAt = startedAt - hoursAgo * hour;
    await db.insertReport(
      { id, githubId: fakeUser.id, receivedAt, component, severity, tag: "mainnet-congelado-2812", ran: true, sha256: createHash("sha256").update(id).digest("hex"), size: 4096, status: "received", note: "", message: "demo" },
      { since: 0, perDay: 99, maxOpen: 99 },
    );
    await db.setStatus(id, status, note);
  }
  console.log(`cuenta de muestra ${fakeUser.login} con ${demo.length} reportes`);
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  if (fake && url.pathname === FAKE_AUTHORIZE) {
    // GitHub's sign-in page, already accepted: straight back to the callback.
    const back = new URL(url.searchParams.get("redirect_uri") ?? `${site}/api/bounty/callback`);
    back.searchParams.set("code", "fake-code");
    back.searchParams.set("state", url.searchParams.get("state") ?? "");
    res.writeHead(302, { Location: back.toString() });
    res.end();
    console.log(`GET ${url.pathname} -> 302 (GitHub falso, ${fakeUser.login})`);
    return;
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(name, value);
  headers.set("CF-Connecting-IP", req.socket.remoteAddress ?? "unknown");
  const request = new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
  });
  const response = await handle(request, config);
  console.log(`${req.method} ${url.pathname} -> ${response.status}`);
  const out = {};
  for (const [name, value] of response.headers) if (name !== "set-cookie") out[name] = value;
  const cookies = response.headers.getSetCookie();
  if (cookies.length) out["set-cookie"] = cookies;
  res.writeHead(response.status, out);
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, "127.0.0.1", () => {
  const season = `${new Date(config.season.opens).toISOString()} a ${new Date(config.season.closes).toISOString()}`;
  console.log(`Worker de recompensas local en http://127.0.0.1:${port} para ${site} (season ${season}, clave ${config.keyIds.join(",")}${fake ? ", GitHub falso" : ""})`);
});
