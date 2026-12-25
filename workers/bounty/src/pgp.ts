// Checks, without decrypting, that a report is an OpenPGP message encrypted to
// the project's key: an ASCII-armored message whose first packets are
// public-key encrypted session keys for one of the expected key ids,
// followed by the encrypted data. The Worker relays nothing else, so it can
// never be used to mail plain text, and a form that skipped encryption fails
// here.

const ARMOR =
  /^-----BEGIN PGP MESSAGE-----\r?\n((?:[A-Za-z][A-Za-z0-9-]*: [^\r\n]*\r?\n)*)\r?\n([A-Za-z0-9+/=\r\n]+?)\r?\n(?:=[A-Za-z0-9+/]{4}\r?\n)?-----END PGP MESSAGE-----\s*$/;

export function dearmor(armored: string): Uint8Array | null {
  const match = ARMOR.exec(armored);
  if (!match) return null;
  const body = match[2].replace(/[\r\n]/g, "");
  if (body.length % 4 !== 0) return null;
  try {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

interface Header {
  tag: number;
  /** Where the body starts. */
  start: number;
  /** Body length; null for partial or indeterminate lengths. */
  length: number | null;
}

function header(bytes: Uint8Array, at: number): Header | null {
  const first = bytes[at];
  if (first === undefined || (first & 0x80) === 0) return null;
  if (first & 0x40) {
    const tag = first & 0x3f;
    const o = bytes[at + 1];
    if (o === undefined) return null;
    if (o < 192) return { tag, start: at + 2, length: o };
    if (o < 224) {
      const o2 = bytes[at + 2];
      if (o2 === undefined) return null;
      return { tag, start: at + 3, length: ((o - 192) << 8) + o2 + 192 };
    }
    if (o === 255) {
      if (at + 6 > bytes.length) return null;
      const length = ((bytes[at + 2] << 24) | (bytes[at + 3] << 16) | (bytes[at + 4] << 8) | bytes[at + 5]) >>> 0;
      return { tag, start: at + 6, length };
    }
    return { tag, start: at + 2, length: null };
  }
  const tag = (first >> 2) & 0x0f;
  const kind = first & 0x03;
  if (kind === 3) return { tag, start: at + 1, length: null };
  const size = [1, 2, 4][kind];
  if (at + 1 + size > bytes.length) return null;
  let length = 0;
  for (let i = 0; i < size; i++) length = length * 256 + bytes[at + 1 + i];
  return { tag, start: at + 1 + size, length };
}

export type Check = { ok: true; keyIds: string[] } | { ok: false; reason: string };

/** `keyIds`: lowercase hex of the encryption subkeys the report may be sealed to. */
export function checkEncrypted(armored: string, keyIds: string[]): Check {
  const bytes = dearmor(armored);
  if (!bytes) return { ok: false, reason: "not an ASCII-armored OpenPGP message" };
  const wanted = new Set(keyIds.map((id) => id.toLowerCase()));
  const found: string[] = [];
  let at = 0;
  for (;;) {
    const h = header(bytes, at);
    if (!h) return { ok: false, reason: "malformed OpenPGP packet" };
    if (h.tag === 1) {
      if (h.length === null || h.start + h.length > bytes.length) return { ok: false, reason: "malformed session key packet" };
      // Version 3: one version byte, then the 8-byte id of the key it is sealed to.
      if (bytes[h.start] !== 3 || h.length < 10) return { ok: false, reason: "unsupported session key packet" };
      let id = "";
      for (let i = 1; i <= 8; i++) id += bytes[h.start + i].toString(16).padStart(2, "0");
      found.push(id);
      at = h.start + h.length;
      continue;
    }
    if (found.length === 0) return { ok: false, reason: "no encrypted session key: the message is not encrypted" };
    // Symmetrically encrypted integrity-protected data (18) or AEAD data (20).
    if (h.tag !== 18 && h.tag !== 20) return { ok: false, reason: "no encrypted data after the session keys" };
    if (!found.some((id) => wanted.has(id))) return { ok: false, reason: "not encrypted to the project's key" };
    return { ok: true, keyIds: found };
  }
}
