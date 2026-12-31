// The bug bounty program as the site shows it (#bounty). It says what
// SECURITY.md in the node repository says, with the scope of
// docs/EXTERNAL-REVIEW.md: the amounts, the rules and the timings are the
// same, and a test compares the amounts with SECURITY.md when it can read it.
// Change both together.

import { NETWORK_REPO } from "../links";
import { components, severities } from "@/lib/bounty-meta";
import { dayMonth } from "./dates";

export { components, severities };

export const SECURITY_POLICY = `${NETWORK_REPO}/blob/main/SECURITY.md`;
export const REVIEW_SCOPE = `${NETWORK_REPO}/blob/main/docs/EXTERNAL-REVIEW.md`;
export const CONTACT = "zokanetwork@proton.me";

/** True shows the paused Season 1 page instead: no form, and nothing of Season 2. */
export const BOUNTY_PAUSED = false;
export const BOUNTY_PAUSED_NOTICE =
  "New submissions are paused since 27 December 2026. The Season 1 reports have been reviewed, and its rewards are decided.";

/** The project's OpenPGP key (zokanetwork@proton.me), as Proton publishes it. */
export const KEY_FINGERPRINT = "C60B 9C20 9671 39CC 2BE8  2242 77E9 A24E 8444 9877";
/** The encryption subkey reports are sealed to; the Worker checks it. */
export const KEY_ENCRYPTION_ID = "e94265a395be17f1";
export const KEY_DOWNLOAD = "/pgp/zokanetwork.asc";

export const FIRST_REPLY = "3 working days";
export const DISCLOSURE_DAYS = 90;
export const YEARLY_CAP = "200,000";
export const COMMUNITY_WALLET = "1,000,000";

export interface Reward {
  severity: "Critical" | "High" | "Medium" | "Low";
  amount: string;
  examples: string;
}

export const rewards: Reward[] = [
  {
    severity: "Critical",
    amount: "50,000",
    examples:
      "Creating value (inflation), spending someone else's notes, a double spend that a node accepts, a proof that verifies for a false statement",
  },
  {
    severity: "High",
    amount: "15,000",
    examples:
      "Revealing who paid whom or how much in a transfer; making nodes accept a checkpoint without k valid hybrid signatures; a chain split between up-to-date nodes; a wallet paying twice or paying an address it did not check",
  },
  {
    severity: "Medium",
    amount: "3,000",
    examples:
      "Crashing or stalling nodes or wallets with small inputs; making a wallet show a wrong balance; leaking a view key or wallet file contents",
  },
  { severity: "Low", amount: "500", examples: "Issues that need unlikely conditions, or that leak little" },
];

export const steps: [string, string, string][] = [
  [
    "01",
    "Report it privately",
    `Use the encrypted form on this page, or write to ${CONTACT}. Never in a public issue, a chat or a post.`,
  ],
  [
    "02",
    "We answer",
    `Within ${FIRST_REPLY} you get a reply with your report number, and we keep you informed until the fix ships.`,
  ],
  [
    "03",
    "We fix it",
    "We reproduce it on the testnet or a local chain, agree the severity with you using the table below and ship the fix.",
  ],
  [
    "04",
    "You get paid",
    `Once the fix has shipped, the reward goes to your mainnet ZQ… address. The details are published after the fix, at most ${DISCLOSURE_DAYS} days after your report unless we agree another date with you.`,
  ],
];

export const inScope: string[] = [
  "The transfer circuit and its proof configuration: ownership, membership, nullifiers, balance, padding, FRI and the transcript",
  "The ledger and consensus rules: double spends across branches, the anchor window, maturity, emission, fees, payment shapes, activation by height",
  "The node: block validation, storage, reorganisations, the mempool, proof of work and ASERT",
  "The networking code: the peer protocol, message limits, hybrid TLS, relays and the address directory",
  "Checkpoints: k-of-n hybrid signatures, key rotation by height, which nodes obey them",
  "Address formats, key derivation from the 24 words, view keys and note encryption",
  "The wallet engine and the wallets built on it: command line, the exchange JSON-RPC server, ZSilent, ZKAPriv and the browser wallet",
  "Release signing",
];

export const outOfScope: string[] = [
  "Zenith, the retired network, and the code only it uses",
  "Third-party libraries used as intended (Plonky3, RandomX, ml-kem, x-wing, ml-dsa, iroh, Arti…). How Zoka uses them is in scope",
  "Attacks that need control of the victim's device, and social engineering",
  "Plain volume: spam and bandwidth floods, unless a small input causes large work",
  "The hosted websites, except where they serve the browser wallet's code",
];

export const testingRules: string[] = [
  "Test on the testnet or on a local chain (--network regtest). Never against mainnet funds or other people's wallets.",
  "Do not attack the public seed nodes, relays, explorer or faucet with traffic floods. Run your own node to test denial-of-service ideas.",
  "Do not publish a vulnerability before it is fixed.",
];

export const SAFE_HARBOR = "Research done in good faith under these rules is welcome. We will not take legal action against it.";

/** No instalments, in either season. */
export const PAID_WHOLE = "Every reward is paid whole, in a single payment, whatever its amount.";

export const payoutRules: string[] = [
  "The amount within each level depends on the impact and on the report: a test or a short program that reproduces the issue earns more than a description.",
  "The first report of an issue is the one rewarded. Reports of the same root cause count as one.",
  "Reports sent before the program opened count, under these same rules.",
  "Issues found on the testnet count when the same code runs on the mainnet.",
  `In the first year after the mainnet launch the program pays at most ${YEARLY_CAP} ZOKA in total, 20% of the Community wallet's ${COMMUNITY_WALLET}.`,
  "We pay once the fix has shipped, to a mainnet ZQ… address that you give us, and never before the mainnet is live.",
  PAID_WHOLE,
  "The team and people paid to work on Zoka are not eligible.",
  "Breaking the rules for testing, using an issue against other people's funds or publishing it before the fix rules out the reward.",
];

/** The Season 1 results, as published in the Docs repository. */
export const SEASON1_RESULTS = "https://github.com/zoka-network/Docs/blob/main/Zoka_Quantic_Bug_Bounty_Season_1_EN.pdf";
export const SEASON1_TOTAL = "35,750";

export interface Finding {
  title: string;
  severity: Reward["severity"];
  fixedIn: string;
}

/**
 * The Season 1 winners. A name appears only when the person asked to be
 * credited; `null` is shown as Anonymous.
 */
export const hallOfFame: { name: string | null; findings: Finding[]; amount: string }[] = [
  {
    name: "Froogies",
    amount: "15,000",
    findings: [
      { title: "Resent block could erase a spent-coin record", severity: "High", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "Akbar",
    amount: "4,000",
    findings: [
      { title: "False balance on ZKAPriv from a learned peer", severity: "Medium", fixedIn: "ZKAPriv 4.2.8" },
      { title: "Orphaned deposit finalized early (watch-only RPC)", severity: "Low", fixedIn: "Node 5.6.0" },
      { title: "Uncertain send in web wallet released reservation", severity: "Low", fixedIn: "Web wallet" },
    ],
  },
  {
    name: null,
    amount: "4,000",
    findings: [
      { title: "Block header validation gap", severity: "Medium", fixedIn: "Node 5.6.0" },
      { title: "Fake peer height stalled mining and checkpoints", severity: "Low", fixedIn: "Node 5.6.0" },
      { title: "ZSilent dropped Tor mode on restart", severity: "Low", fixedIn: "ZSilent 5.6.0" },
    ],
  },
  {
    name: null,
    amount: "3,000",
    findings: [
      { title: "Pending payment reservation lost on chain rewind", severity: "Medium", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "fio",
    amount: "1,750",
    findings: [
      { title: "Node stall via P2P permits taken before body read", severity: "Medium", fixedIn: "Node 5.6.0 / 5.6.2" },
      { title: "Wallet restore omitted additional addresses", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "zec3on",
    amount: "1,750",
    findings: [
      { title: "Pool payout advance diverted across miners", severity: "Medium", fixedIn: "Node 5.6.3" },
      { title: "Payment link could swap recipient on PIN screen", severity: "Low", fixedIn: "ZKAPriv 4.2.5" },
    ],
  },
  {
    name: "Fachruz Rizal",
    amount: "1,500",
    findings: [
      { title: "Wrong recovery phrase during ZSilent wallet setup", severity: "Medium", fixedIn: "ZSilent 5.6.0" },
    ],
  },
  {
    name: "Indrajuni",
    amount: "750",
    findings: [
      { title: "Exhaustible pool registry and idle Stratum links", severity: "Low", fixedIn: "Node 5.6.0" },
      { title: "Release verifier succeeded with zero files checked", severity: "Low", fixedIn: "Node 5.6.0" },
      { title: "Exported view key covered only one address", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "achmadr",
    amount: "500",
    findings: [
      { title: "Chain pruning deleted latest signed checkpoint", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "nóir",
    amount: "500",
    findings: [
      { title: "Ledger edge case (mitigated operationally at launch)", severity: "Low", fixedIn: "Launch runbook" },
    ],
  },
  {
    name: null,
    amount: "500",
    findings: [
      { title: "CLI typo printed the full view key", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: null,
    amount: "500",
    findings: [
      { title: "Tagged self-payments miscounted", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "ferinode",
    amount: "250",
    findings: [
      { title: "Tiny dust outputs blocked consolidation", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: "bagusmaulana1337",
    amount: "250",
    findings: [
      { title: "Costly block stats and fetch queries", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: null,
    amount: "250",
    findings: [
      { title: "Invalid-body block re-verified under lock on resend", severity: "Low", fixedIn: "Node 5.6.3" },
    ],
  },
  {
    name: null,
    amount: "250",
    findings: [
      { title: "One authority key could evict honest partials", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: null,
    amount: "250",
    findings: [
      { title: "Decimal comma changed amount in web wallet", severity: "Low", fixedIn: "Web wallet" },
    ],
  },
  {
    name: null,
    amount: "250",
    findings: [
      { title: "Double-pay risk on ZKAPriv after rejected relay", severity: "Low", fixedIn: "ZKAPriv 4.2.5" },
    ],
  },
  {
    name: null,
    amount: "250",
    findings: [
      { title: "Fresh pool first block paid idle connections", severity: "Low", fixedIn: "Node 5.6.0" },
    ],
  },
  {
    name: null,
    amount: "250",
    findings: [
      { title: "Stream-transport token shared across Tor peers", severity: "Low", fixedIn: "Node 5.6.2 / ZKAPriv 4.2.8" },
    ],
  },
];

export const faq: [string, string][] = [
  [
    "Can I report without giving my name?",
    "Yes. Leave the contact empty and choose to stay anonymous. Without a way to reach you we cannot ask questions or pay you, so a throwaway address you can read is a good middle ground.",
  ],
  [
    "The mainnet is not live yet. Does my report count?",
    "Yes. Reports count from today under these rules. Rewards are paid in ZOKA once the fix has shipped and the mainnet is live.",
  ],
  [
    "Does a bug found on the testnet count?",
    "Yes, when the same code runs on the mainnet, which is the point of the testnet. Testnet coins themselves have no value.",
  ],
  [
    "Who reads my report?",
    `Only the project's mailbox, ${CONTACT}. The form encrypts the report in your browser with the project's OpenPGP key before anything leaves it; the server that relays it only sees encrypted text.`,
  ],
  [
    "How is the amount decided?",
    "With the table: the severity sets the ceiling, and the impact and the quality of the report set the amount within it. We agree the severity with you before the fix ships.",
  ],
  [
    "What if someone else reported it first?",
    "The first report of an issue is the one rewarded, and reports of the same root cause count as one. We tell you if yours is a duplicate.",
  ],
  [
    "I am not sure it is in scope.",
    "Report it anyway. If it is out of scope we say so and explain why.",
  ],
  [
    "Can I publish my research?",
    `Yes, after the fix: we publish the details at most ${DISCLOSURE_DAYS} days after your report unless we agree another date, and you are free to write about it then.`,
  ],
];

// ---------------------------------------------------------------------------
// Season 2: reports only through the form, signed in with GitHub, stored by
// the Worker (workers/bounty) encrypted to a key of its own. While
// BOUNTY_PAUSED is false the page shows its rules, and the form by itself
// between its dates. The dates are the same in workers/bounty/wrangler.toml.

export interface SeasonConfig {
  number: number;
  /** ISO time it opens; null while it is not scheduled. */
  opensAt: string | null;
  /** ISO time it closes: one week after it opens when left null. */
  closesAt: string | null;
  /** The frozen tag reproductions must run on. */
  tag: string;
  /** The most the season pays, in ZOKA, written as in the table ("17,250"); null until it is set. */
  capZoka: string | null;
  /** True once the cap is used up: the season closes early. */
  closed: boolean;
  keyFingerprint: string;
  /** The encryption subkey reports are sealed to; the Worker checks it. */
  keyEncryptionId: string;
  keyDownload: string;
}

export const SEASON: SeasonConfig = {
  number: 2,
  opensAt: "2027-01-20T16:00:00Z",
  closesAt: "2027-01-27T16:00:00Z",
  tag: "v5.6.4 (ZKAPriv: v4.2.8)",
  capZoka: "17,875",
  closed: false,
  keyFingerprint: "34A3 70A0 868A 6C55 AB0B  53F9 622E 5DBD CC08 5A1B",
  keyEncryptionId: "b63a93427c993306",
  keyDownload: "/pgp/zoka-bounty-season2.asc",
};

/** Every reward, Critical included, stays inside the season's cap. */
export const CAP_RULE = "If a reward is larger than what is left of the season's cap, it is paid what is left and the season closes.";

const zokaAmount = (text: string) => Number(text.replace(/,/g, ""));

/**
 * A severity's reward, up to, in the season: the program's amount, or the
 * season's cap when the cap is smaller. While the cap is not set (capZoka
 * null) it is the program's amount.
 */
export function seasonAmount(severity: Reward["severity"], season: SeasonConfig = SEASON): { amount: string; capped: boolean } {
  const { amount } = rewards.find((row) => row.severity === severity)!;
  const cap = season.capZoka ? zokaAmount(season.capZoka) : NaN;
  if (Number.isFinite(cap) && cap < zokaAmount(amount)) return { amount: season.capZoka!.trim(), capped: true };
  return { amount, capped: false };
}

/** The rewards table for the season: each amount as seasonAmount gives it. */
export function seasonRewards(season: SeasonConfig = SEASON): (Reward & { capped: boolean })[] {
  return rewards.map((row) => ({ ...row, ...seasonAmount(row.severity, season) }));
}

/**
 * The season the page shows. A preview build (VITE_BOUNTY_PREVIEW=1) can set
 * the cap it shows with VITE_BOUNTY_PREVIEW_CAP ("17,250"), for screenshots;
 * any other build shows SEASON as it is.
 */
export function shownSeason(season: SeasonConfig = SEASON): SeasonConfig {
  const cap = import.meta.env.VITE_BOUNTY_PREVIEW === "1" ? import.meta.env.VITE_BOUNTY_PREVIEW_CAP : undefined;
  return typeof cap === "string" && cap.trim() ? { ...season, capZoka: cap.trim() } : season;
}

export const SEASON_LENGTH_MS = 7 * 24 * 60 * 60 * 1000;

export type SeasonStatus = "upcoming" | "open" | "closed";

export function seasonCloses(season: SeasonConfig = SEASON): number | null {
  if (season.closesAt) return Date.parse(season.closesAt);
  return season.opensAt ? Date.parse(season.opensAt) + SEASON_LENGTH_MS : null;
}

export function seasonStatus(season: SeasonConfig = SEASON, now = Date.now()): SeasonStatus {
  if (season.closed) return "closed";
  const opens = season.opensAt ? Date.parse(season.opensAt) : NaN;
  if (!Number.isFinite(opens) || now < opens) return "upcoming";
  const closes = seasonCloses(season);
  return closes !== null && Number.isFinite(closes) && now < closes ? "open" : "closed";
}

/** Open only between its dates and with the program not paused. */
export function seasonOpen(season: SeasonConfig = SEASON, now = Date.now(), paused = BOUNTY_PAUSED): boolean {
  return !paused && seasonStatus(season, now) === "open";
}

/**
 * Shows the Season 2 page whatever the config, for screenshots: a build made
 * with VITE_BOUNTY_PREVIEW=1, or `?preview=season2` on the dev server only.
 */
export function bountyPreview(): boolean {
  if (import.meta.env.VITE_BOUNTY_PREVIEW === "1") return true;
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("preview") === "season2";
}

/** The bounty window shows the Season 2 page once the program is not paused, or in a preview. */
export function showsSeason2(paused = BOUNTY_PAUSED, preview = bountyPreview()): boolean {
  return !paused || preview;
}

/**
 * What the window's eyebrow says after "VIII. BUG BOUNTY" on the Season 2
 * page: the season's Critical amount once the cap is set, no figure before.
 */
export function season2Headline(season: SeasonConfig = shownSeason()): string {
  return season.capZoka ? `UP TO ${seasonAmount("Critical", season).amount} ZOKA` : "SEASON 2";
}

/**
 * The Ecosystem menu's line for the bug bounty, read each time the menu
 * renders: the day the season opens, its Critical amount while the form is
 * open (or in a preview), and that it is closed once it is over.
 */
export function bountyMenuLine(season: SeasonConfig = shownSeason(), now = Date.now(), paused = BOUNTY_PAUSED, preview = bountyPreview()): string {
  const name = `Season ${season.number}`;
  if (preview || seasonOpen(season, now, paused)) {
    return `${season.capZoka ? `Up to ${seasonAmount("Critical", season).amount} ZOKA` : name} · report form`;
  }
  if (paused) return "Submissions paused";
  if (seasonStatus(season, now) === "closed") return `${name} · closed`;
  return season.opensAt ? `${name} · opens ${dayMonth(Date.parse(season.opensAt))}` : `${name} · opens soon`;
}

const blocks = (height: number) => height.toLocaleString("en-US");

/** Season 1 rewards can be claimed from this mainnet block; the service (rewards/) keeps the same one. */
export const CLAIM_OPENS_BLOCK = 5_000;
/** Claims and addresses given after this mainnet block are refused, and the reward is forfeited. */
export const PAYOUT_DEADLINE_BLOCK = 20_000;
/** Season 2 payments go out from this block, each one whole. */
export const PAYOUT_BLOCK = 22_000;

const DEADLINE = `mainnet block ${blocks(PAYOUT_DEADLINE_BLOCK)}`;

/** Root causes already known: a report of one of them counts as a duplicate. */
export const knownIssues: { id: string; component: string; title: string; fixedIn: string }[] = [
  { id: "S1", component: "All", title: "Every Season 1 finding in the Hall of fame, on this page", fixedIn: "As listed there" },
  { id: "K-01", component: "Node & networking", title: "The public API's shared quotas can be used up with many invalid requests", fixedIn: "After the launch" },
  { id: "K-02", component: "Node & networking", title: "Side branches are stored without a limit, each block paid with its proof of work", fixedIn: "After the launch" },
  { id: "K-03", component: "Node & networking", title: "Many new short address records, each with its work stamp, push out the oldest ones", fixedIn: "After the launch" },
];

export const season2Steps: [string, string, string][] = [
  ["01", "Sign in with GitHub", "Your account must be at least 180 days old. We read only its public profile: the id, the login and when it was created."],
  ["02", "Report with a reproduction", "The form asks for the tag you tested, the file and line of the cause, the reproduction and the output it gave. It is encrypted in your browser."],
  ["03", "We triage it", "Your account page shows each report's number, hash and time of arrival, and its status as we reproduce it."],
  ["04", "You get paid", `Give your mainnet ZQ… address before ${DEADLINE}. Payments go out automatically from block ${blocks(PAYOUT_BLOCK)}.`],
];

export const season2Rules: string[] = [
  "Reports come only through the form on this page, signed in with GitHub. Reports sent by email or any other channel are not reviewed.",
  "Your GitHub account must be at least 180 days old. One person, one account: several accounts of the same person void all of their reports.",
  "Up to 3 reports a day per account, and 10 open at a time.",
  "Every report gives the tag or commit you tested (the season's tag or a newer one), the file and line of the root cause, the root cause in one sentence, a reproduction (a test, a short program or the exact commands), the output it gave and whether you ran it.",
  "Only a report whose reproduction runs on the season's tag and shows the problem is rewarded. A description alone is welcome and acknowledged, not rewarded.",
  "Three reports closed as invalid (not a bug, out of scope, claims that do not hold) exclude the account for the rest of the season.",
  "Root causes on the public list of known issues count as duplicates.",
  "The first report of an issue is the one that reached the server first: its number, hash and time are on your account page.",
  `The dates, the tag and the cap are fixed. If the cap is used up the season closes early, and reports that arrive after it are not reviewed. ${CAP_RULE}`,
  `Your payout ZQ… address is given once per account, from your account page or with a report, before ${DEADLINE}, and cannot change. The same address on two accounts means the same person.`,
  "You may use AI tools. You answer for every claim in your report.",
  `Payment comes after the mainnet launch: automatically from block ${blocks(PAYOUT_BLOCK)}, each reward whole, in a single payment.`,
];

/** The lines under the Season 2 rewards table: the cap rule first. */
export const season2RewardRules: string[] = [
  CAP_RULE,
  "The severity sets the ceiling; the impact and the quality of the reproduction set the amount within it.",
  "Issues found on the testnet count when the same code runs on the mainnet.",
  `In the first year after the mainnet launch the program pays at most ${YEARLY_CAP} ZOKA in total, 20% of the Community wallet's ${COMMUNITY_WALLET}.`,
  "The team and people paid to work on Zoka are not eligible.",
  "Breaking the rules for testing, using an issue against other people's funds or publishing it before the fix rules out the reward.",
];

/** When rewards are paid, Season 1 and Season 2 alike. No calendar dates: mainnet blocks. */
export const paymentSchedule: string[] = [
  `Season 1: claim your reward on this page with the code we email you, from mainnet block ${blocks(CLAIM_OPENS_BLOCK)} to block ${blocks(PAYOUT_DEADLINE_BLOCK)}. It is paid whole, minutes after you claim it.`,
  `Season 2: give your mainnet ZQ… address once, from your account page or with a report, before ${DEADLINE}, about 28 days after the launch. Payments go out automatically from block ${blocks(PAYOUT_BLOCK)}, once the fix has shipped.`,
  `A reward not claimed, or whose address was not given, by block ${blocks(PAYOUT_DEADLINE_BLOCK)} is forfeited.`,
  PAID_WHOLE,
];

/** The claim of a Season 1 reward, step by step. */
export const claimSteps: string[] = [
  "Make a wallet with ZSilent or ZKAPriv once the mainnet is running, and keep its 24 words safe.",
  `From mainnet block ${blocks(CLAIM_OPENS_BLOCK)}, enter the claim code from our email and the ZQ… address of that wallet.`,
  "Check the amount and the address, and confirm. The reward reaches your wallet in minutes.",
];

/** Said under the claim form. */
export const CLAIM_LIMIT = `Claims close at mainnet block ${blocks(PAYOUT_DEADLINE_BLOCK)}, about 28 days after the launch. A reward not claimed by then is forfeited.`;

export const season1Closed = {
  summary:
    "Season 1 took reports by email and through an encrypted form until 27 December 2026. It accepts no new reports, and its rewards are decided.",
  rules: [
    "The first report of an issue is the one rewarded. Reports of the same root cause count as one.",
    "The amount within each level depends on the impact and on the report: a test or a short program that reproduces the issue earns more than a description.",
    "Each winner gets a one-time claim code by email. The reward is paid whole, with the form above.",
  ],
};

export const season2Faq: [string, string][] = [
  [
    "When am I paid?",
    `After the mainnet launch. A Season 1 reward is paid minutes after you claim it on this page, from block ${blocks(CLAIM_OPENS_BLOCK)} to block ${blocks(PAYOUT_DEADLINE_BLOCK)}. For Season 2, give your ZQ… address from your account page before ${DEADLINE}, about 28 days after the launch: payments go out automatically from block ${blocks(PAYOUT_BLOCK)}. ${PAID_WHOLE} A reward not claimed, or whose address was not given, by block ${blocks(PAYOUT_DEADLINE_BLOCK)} is forfeited.`,
  ],
  [
    "Why do I need GitHub?",
    "It is a sign-in most researchers already have, and it tells us how old the account is. We read only the public profile (the id, the login and the creation date), ask for no permissions and do not keep GitHub's token.",
  ],
  [
    "Can I still report by email?",
    `Not in Season 2. Only reports sent through this form while signed in are reviewed; mail to ${CONTACT} about a vulnerability is not.`,
  ],
  [
    "Who reads my report?",
    "Only the project, with the Season 2 key. The form encrypts the report and your payout address in your browser; the server stores the encrypted text and only the details your account page shows: component, claimed severity, tag, whether you ran it, hash and size.",
  ],
  [
    "What counts as a reproduction?",
    "A test, a short program or the exact commands that run on the season's tag and show the problem, with the output they gave you. A description alone is acknowledged, not rewarded.",
  ],
  [
    "What if someone else reported it first?",
    "The first report is the one that reached the server first; the number, hash and time on your account page show when yours did. Root causes on the known issues list count as duplicates.",
  ],
  [
    "What if the season's cap runs out?",
    `Every reward, Critical included, comes out of the cap. ${CAP_RULE} Reports that arrive after the season closes are not reviewed.`,
  ],
  [
    "Can I use AI tools?",
    "Yes. You answer for every claim in the report, and claims that do not hold count toward the three invalid reports that exclude an account.",
  ],
  [
    "I was rewarded in Season 1. What do I do?",
    `We email you a claim code. Once the mainnet is running, make your wallet, and from block ${blocks(CLAIM_OPENS_BLOCK)} enter the code and your ZQ… address under "Claim your reward" on this page, before ${DEADLINE}.`,
  ],
  [
    "Can I publish my research?",
    `Yes, after the fix: we publish the details at most ${DISCLOSURE_DAYS} days after your report unless we agree another date, and you are free to write about it then.`,
  ],
];
