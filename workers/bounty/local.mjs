// The bug bounty Worker on this computer, to try the form before deploying.
// It runs the same handler.ts as Cloudflare, with the values of wrangler.toml,
// a KV kept in memory and, instead of sending mail, the message written to
// workers/bounty/.correo-local/ (ignored by git).
//
//   node workers/bounty/local.mjs            (listens on 127.0.0.1:8788)
//   BOUNTY_PROXY=http://127.0.0.1:8788 npm run build && npx vite preview
//
// Needs Node 23.6 or newer, which runs the .ts files as they are.

import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { handle } from "./src/handler.ts";

const here = dirname(fileURLToPath(import.meta.url));
const toml = readFileSync(join(here, "wrangler.toml"), "utf8");
const vars = Object.fromEntries(
  [...toml.slice(toml.indexOf("[vars]")).matchAll(/^([A-Z_]+)\s*=\s*"([^"]*)"/gm)].map((m) => [m[1], m[2]]),
);
const setting = (name) => process.env[name] ?? vars[name];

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

const mailbox = join(here, ".correo-local");
mkdirSync(mailbox, { recursive: true });

const config = {
  secret: process.env.BOUNTY_SECRET ?? randomBytes(32).toString("hex"),
  difficulty: Number(setting("DIFFICULTY")),
  maxBytes: Number(setting("MAX_BYTES")),
  perIpHour: Number(setting("PER_IP_HOUR")),
  dailyCap: Number(setting("DAILY_CAP")),
  keyIds: setting("RECIPIENT_KEY_IDS").split(",").map((id) => id.trim()),
  from: setting("FROM"),
  to: setting("TO"),
  kv,
  async send(raw) {
    const id = /^X-Zoka-Report: (\S+)/m.exec(raw)?.[1] ?? `sin-numero-${Date.now()}`;
    const file = join(mailbox, `${id}.eml`);
    writeFileSync(file, raw);
    console.log(`correo de ${config.from} a ${config.to}: ${file}`);
  },
  now: () => Date.now(),
};

const port = Number(process.env.PORT ?? 8788);
createServer(async (req, res) => {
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
  console.log(`${req.method} ${req.url} -> ${response.status}`);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, "127.0.0.1", () => {
  console.log(`Worker de recompensas local en http://127.0.0.1:${port} (dificultad ${config.difficulty}, clave ${config.keyIds.join(",")})`);
});
