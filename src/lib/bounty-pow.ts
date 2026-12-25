// Hashcash for the bug bounty form, shared by the page and the Worker that
// receives reports (workers/bounty). The Worker hands out a challenge it
// signed; the browser looks for a nonce whose SHA-256, taken over
// `challenge:nonce`, starts with `difficulty` zero bits. No third party, no
// cookie: a few seconds of one CPU core per report keeps scripts from
// flooding the project's mailbox.

const encoder = new TextEncoder();

export async function sha256(data: string | Uint8Array): Promise<Uint8Array> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

export function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

/** How many zero bits a hash starts with. */
export function leadingZeroBits(bytes: Uint8Array): number {
  let bits = 0;
  for (const byte of bytes) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    return bits + Math.clz32(byte) - 24;
  }
  return bits;
}

export async function meetsDifficulty(challenge: string, nonce: string, difficulty: number): Promise<boolean> {
  return leadingZeroBits(await sha256(`${challenge}:${nonce}`)) >= difficulty;
}

/** Time the page may hash before it lets the browser paint and run timers. */
const SLICE_MS = 40;

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Finds a nonce for the challenge. Hashes go in batches, so WebCrypto works
 * on many at once; `onProgress` gets the number of tries so far.
 *
 * WebCrypto's promises settle one after another without a gap: measured in
 * Chrome, a loop of batches alone painted no frame and ran no timer until it
 * ended, so the page froze for the whole proof. Every SLICE_MS it hands the
 * browser a turn, which costs a few percent of the speed.
 */
export async function solve(
  challenge: string,
  difficulty: number,
  onProgress?: (tries: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  const batch = 2048;
  let slice = Date.now();
  for (let start = 0; ; start += batch) {
    if (signal?.aborted) throw new DOMException("The proof of work was cancelled.", "AbortError");
    const hashes = await Promise.all(
      Array.from({ length: batch }, (_, i) => sha256(`${challenge}:${start + i}`)),
    );
    for (let i = 0; i < batch; i++) {
      if (leadingZeroBits(hashes[i]) >= difficulty) return String(start + i);
    }
    onProgress?.(start + batch);
    if (Date.now() - slice >= SLICE_MS) {
      await yieldToBrowser();
      slice = Date.now();
    }
  }
}
