// How the bug bounty page talks to the Worker (workers/bounty): the same
// origin in production, a proxy to local.mjs on this computer.

import { solve } from "@/lib/bounty-pow";

export const BOUNTY_API = (import.meta.env.VITE_BOUNTY_API as string | undefined)?.replace(/\/+$/, "") || "/api/bounty";

export interface Answer {
  error?: string;
  detail?: string;
  [key: string]: unknown;
}

export const readAnswer = async (response: Response): Promise<Answer> => response.json().catch(() => ({}));

const sentence = (answer: Answer) => {
  if (!answer.error) return "";
  const text = answer.detail ? `${answer.error}: ${answer.detail}` : answer.error;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

/** What to tell the researcher when the Worker says no. */
export function explain(status: number, answer: Answer): string {
  switch (status) {
    case 401:
      return "Your session has ended. Sign in with GitHub again.";
    case 403:
      return sentence(answer) || "This account cannot do that now.";
    case 409:
      return sentence(answer) || "That was done already.";
    case 413:
      return "It is too long: shorten the longest fields.";
    case 429:
      return sentence(answer) || "Too many attempts. Try again later.";
    case 502:
    case 503:
    case 504:
      return "The report service is not available right now. Try again later.";
    default:
      return sentence(answer) || `The report service answered ${status}.`;
  }
}

export class ServiceError extends Error {
  constructor(
    readonly status: number,
    readonly answer: Answer,
  ) {
    super(explain(status, answer));
  }
}

/** Gets a challenge and does the proof of work for it. */
export async function proveWork(api: string, send: typeof fetch, onTries?: (tries: number) => void) {
  const response = await send(`${api}/challenge`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new ServiceError(response.status >= 500 ? response.status : 503, await readAnswer(response));
  const { challenge, difficulty } = await response.json();
  return { challenge: challenge as string, nonce: await solve(challenge, difficulty, onTries) };
}

/** POSTs JSON with the session cookie; throws a ServiceError with the reason when it is refused. */
export async function postJson(api: string, send: typeof fetch, route: string, body: unknown): Promise<Answer> {
  let response: Response;
  try {
    response = await send(`${api}/${route}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ServiceError(503, {});
  }
  const answer = await readAnswer(response);
  if (!response.ok) throw new ServiceError(response.status, answer);
  return answer;
}
