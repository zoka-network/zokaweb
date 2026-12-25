// The bug bounty Worker (zoka.network/api/bounty/*). See ../README.md
// before deploying: it needs a KV namespace and the BOUNTY_SECRET secret.

import { EmailMessage } from "cloudflare:email";
import { handle } from "./handler.ts";

interface Env {
  BOUNTY: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
  MAIL: { send(message: EmailMessage): Promise<void> };
  BOUNTY_SECRET: string;
  FROM: string;
  TO: string;
  DIFFICULTY: string;
  MAX_BYTES: string;
  PER_IP_HOUR: string;
  DAILY_CAP: string;
  RECIPIENT_KEY_IDS: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.BOUNTY_SECRET) return new Response("not configured", { status: 503 });
    return handle(request, {
      secret: env.BOUNTY_SECRET,
      difficulty: Number(env.DIFFICULTY),
      maxBytes: Number(env.MAX_BYTES),
      perIpHour: Number(env.PER_IP_HOUR),
      dailyCap: Number(env.DAILY_CAP),
      keyIds: env.RECIPIENT_KEY_IDS.split(",").map((id) => id.trim()),
      from: env.FROM,
      to: env.TO,
      kv: env.BOUNTY,
      send: (raw) => env.MAIL.send(new EmailMessage(env.FROM, env.TO, raw)),
      now: () => Date.now(),
    });
  },
};
