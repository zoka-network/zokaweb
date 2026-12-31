// What the bug bounty page, the Worker (workers/bounty) and the maintainer's
// scripts (workers/bounty/tools) must agree on: the lists a report's
// metadata is checked against, the sections of a Season 2 report and the
// formats of payout addresses and Season 1 claim codes.
//
// Plain TypeScript with no imports, so Node runs it as it is.

export const components = [
  "Transfer circuit / proof",
  "Consensus & ledger",
  "Node & networking",
  "Checkpoints",
  "Addresses & note encryption",
  "Wallet engine",
  "ZSilent",
  "ZKAPriv",
  "Web wallet",
  "ZokaScan",
  "Mining pool",
  "Exchange RPC kit",
  "Release signing",
  "Other",
] as const;

export const severities = ["Critical", "High", "Medium", "Low", "Not sure"] as const;

/** A release tag or a commit: what the reporter tested. */
export const TAG_PATTERN = /^[A-Za-z0-9._/-]{1,80}$/;

/** Where a report stands. The reporter sees it on the account page. */
export const statuses = ["received", "reproducing", "duplicate", "invalid", "out-of-scope", "accepted", "fixed", "paid"] as const;
/** The statuses that count as open for the limit of open reports. */
export const openStatuses = ["received", "reproducing"] as const;

/** The first line of a Season 2 report, before encryption. */
export const SEASON2_HEADER = "Zoka bug bounty report — season 2";

/**
 * The sections of a Season 2 report, in order, as `== Name ==` headers.
 * `required` ones are checked by the form and again by the triage script.
 */
export const reportSections = [
  { name: "Title", required: true },
  { name: "Component", required: true },
  { name: "Claimed severity", required: true },
  { name: "Tested tag or commit", required: true },
  { name: "I ran this reproduction", required: true },
  { name: "Root cause at", required: true },
  { name: "Root cause", required: true },
  { name: "What is wrong", required: false },
  { name: "Reproduction", required: true },
  { name: "Output", required: true },
  { name: "Impact", required: false },
  { name: "Credit", required: true },
  { name: "GitHub account", required: false },
  { name: "Sent", required: false },
] as const;

/** Splits a decrypted Season 2 report into its sections; empty ones are left out. */
export function parseReport(text: string): Record<string, string> {
  const sections: Record<string, string> = {};
  let name = "";
  let lines: string[] = [];
  const close = () => {
    const body = lines.join("\n").trim();
    if (name && body) sections[name] = body;
  };
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const header = /^== (.+) ==$/.exec(line);
    if (header) {
      close();
      name = header[1];
      lines = [];
    } else if (name) {
      lines.push(line);
    }
  }
  close();
  return sections;
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** A mainnet address: ZQ, then 61 Base58 characters (63 in all). */
export function isMainnetAddress(address: string): boolean {
  const value = address.trim();
  return value.length === 63 && value.startsWith("ZQ") && [...value].every((c) => BASE58.includes(c));
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * A Season 1 claim code, `ZC-XXXX-XXXX-XXXX`: 12 Crockford Base32 characters,
 * 60 bits. Spaces, dashes and case do not matter, and O, I and L read as 0, 1
 * and 1, as Crockford's alphabet says. Returns null when it is not a code.
 */
export function normalizeClaimCode(input: string): string | null {
  let body = input.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (body.startsWith("ZC")) body = body.slice(2);
  body = body.replace(/O/g, "0").replace(/[IL]/g, "1");
  if (body.length !== 12 || ![...body].every((c) => CROCKFORD.includes(c))) return null;
  return `ZC-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8)}`;
}

/** A new claim code from 60 random bits (8 bytes, the top 4 bits unused). */
export function newClaimCode(random: Uint8Array): string {
  if (random.length < 8) throw new Error("a claim code needs 8 random bytes");
  let value = 0n;
  for (let i = 0; i < 8; i++) value = (value << 8n) | BigInt(random[i]);
  let body = "";
  for (let i = 0; i < 12; i++) {
    body = CROCKFORD[Number(value & 31n)] + body;
    value >>= 5n;
  }
  return `ZC-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8)}`;
}
