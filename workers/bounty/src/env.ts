// Turns the Worker's bindings and variables (wrangler.toml, secrets) into
// the handler's Config. Anything required that is missing or still a
// placeholder is listed, and index.ts answers 503 instead of serving.

import { mainnetHeightReader, type Config, type KV } from "./handler.ts";
import { d1Database, type D1Like } from "./d1.ts";

export interface Env {
  DB?: D1Like;
  BOUNTY?: KV;
  BOUNTY_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  REDIRECT_URI?: string;
  ADMIN_TOKEN_SHA256?: string;
  ALLOWED_ORIGINS?: string;
  RECIPIENT_KEY_IDS?: string;
  FROM?: string;
  TO?: string;
  DIFFICULTY?: string;
  MAX_BYTES?: string;
  PER_IP_HOUR?: string;
  DAILY_CAP?: string;
  SEASON_OPENS?: string;
  SEASON_CLOSES?: string;
  SEASON_CLOSED?: string;
  MIN_ACCOUNT_AGE_DAYS?: string;
  PER_ACCOUNT_DAY?: string;
  MAX_OPEN?: string;
  MAINNET_STATUS_URL?: string;
  PAYOUT_DEADLINE_HEIGHT?: string;
  CLAIMS_OPEN?: string;
  CLAIM_PER_IP_HOUR?: string;
  CLAIM_DELAY_MS?: string;
}

export interface Runtime {
  send: (raw: string) => Promise<void>;
  fetch: typeof fetch;
  now: () => number;
}

const placeholder = (value: string | undefined) => !value || value.trim() === "" || /^(PENDING|REEMPLAZAR)/i.test(value.trim());

let reader: { url: string; read: () => Promise<number | null> } | null = null;

/** The mainnet height reader, kept between requests so its cache lasts. */
function heightReader(url: string, runtime: Runtime) {
  if (!reader || reader.url !== url) reader = { url, read: mainnetHeightReader(url, runtime.fetch, runtime.now) };
  return reader.read;
}

export function readConfig(env: Env, runtime: Runtime): { config: Config } | { missing: string[] } {
  const missing: string[] = [];
  const text = (name: keyof Env) => {
    const value = env[name];
    if (typeof value !== "string" || placeholder(value)) {
      missing.push(name);
      return "";
    }
    return value.trim();
  };
  const number = (name: keyof Env) => {
    const value = Number(env[name]);
    if (typeof env[name] !== "string" || env[name] === "" || !Number.isFinite(value) || value < 0) {
      missing.push(name);
      return 0;
    }
    return value;
  };
  /** Epoch milliseconds, or null when left empty. */
  const time = (name: keyof Env) => {
    const value = (env[name] as string | undefined)?.trim() ?? "";
    if (value === "") return null;
    if (!/^\d{1,16}$/.test(value)) {
      missing.push(name);
      return null;
    }
    return Number(value);
  };

  if (!env.DB) missing.push("DB");
  if (!env.BOUNTY) missing.push("BOUNTY");
  const secret = text("BOUNTY_SECRET");
  if (secret && secret.length < 32) missing.push("BOUNTY_SECRET (at least 32 characters)");
  const clientId = text("GITHUB_CLIENT_ID");
  const clientSecret = text("GITHUB_CLIENT_SECRET");
  const redirectUri = text("REDIRECT_URI");
  const adminTokenSha256 = text("ADMIN_TOKEN_SHA256").toLowerCase();
  if (adminTokenSha256 && !/^[0-9a-f]{64}$/.test(adminTokenSha256)) missing.push("ADMIN_TOKEN_SHA256 (64 hex characters)");
  const allowedOrigins = text("ALLOWED_ORIGINS").split(",").map((o) => o.trim()).filter(Boolean);
  const keyIds = text("RECIPIENT_KEY_IDS").split(",").map((id) => id.trim().toLowerCase()).filter(Boolean);
  if (keyIds.some((id) => !/^[0-9a-f]{16}$/.test(id))) missing.push("RECIPIENT_KEY_IDS (16 hex characters each)");
  const from = text("FROM");
  const to = text("TO");
  const difficulty = number("DIFFICULTY");
  const maxBytes = number("MAX_BYTES");
  const perIpHour = number("PER_IP_HOUR");
  const dailyCap = number("DAILY_CAP");
  const minAccountAgeDays = number("MIN_ACCOUNT_AGE_DAYS");
  const perAccountDay = number("PER_ACCOUNT_DAY");
  const maxOpen = number("MAX_OPEN");
  const payoutDeadlineHeight = number("PAYOUT_DEADLINE_HEIGHT");
  const claimPerIpHour = number("CLAIM_PER_IP_HOUR");
  const claimDelayMs = number("CLAIM_DELAY_MS");
  const opens = time("SEASON_OPENS");
  const closes = time("SEASON_CLOSES");
  const statusUrl = (env.MAINNET_STATUS_URL ?? "").trim();
  if (statusUrl && !/^https?:\/\//.test(statusUrl)) missing.push("MAINNET_STATUS_URL (an http(s) URL, or empty)");

  if (missing.length) return { missing };
  return {
    config: {
      secret,
      difficulty,
      maxBytes,
      perIpHour,
      dailyCap,
      keyIds,
      from,
      to,
      kv: env.BOUNTY as KV,
      db: d1Database(env.DB as D1Like),
      send: runtime.send,
      now: runtime.now,
      github: { clientId, clientSecret, redirectUri, fetch: runtime.fetch },
      allowedOrigins,
      season: { opens, closes, closed: /^(1|true|yes)$/i.test((env.SEASON_CLOSED ?? "").trim()) },
      minAccountAgeDays,
      perAccountDay,
      maxOpen,
      adminTokenSha256,
      mainnetHeight: heightReader(statusUrl, runtime),
      payoutDeadlineHeight,
      claimsOpen: /^(1|true|yes)$/i.test((env.CLAIMS_OPEN ?? "").trim()),
      claimPerIpHour,
      claimDelayMs,
    },
  };
}
