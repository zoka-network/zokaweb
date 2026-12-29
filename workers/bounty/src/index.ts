// The bug bounty Worker (zoka.network/api/bounty/*). See ../README.md
// before deploying: it needs the D1 database, the KV namespace, the GitHub
// OAuth App and the secrets. Without all of them it answers 503.

import { EmailMessage } from "cloudflare:email";
import { handle } from "./handler.ts";
import { readConfig, type Env } from "./env.ts";

interface Bindings extends Env {
  MAIL: { send(message: EmailMessage): Promise<void> };
}

export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    const read = readConfig(env, {
      send: (raw) => env.MAIL.send(new EmailMessage(env.FROM ?? "", env.TO ?? "", raw)),
      fetch: (input, init) => fetch(input, init),
      now: () => Date.now(),
    });
    if ("missing" in read) {
      // Only the names, in the Worker's own log; the answer says nothing.
      console.error(`zoka-bounty is not configured: ${read.missing.join(", ")}`);
      return new Response(JSON.stringify({ error: "not configured" }), {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    return handle(request, read.config);
  },
};
