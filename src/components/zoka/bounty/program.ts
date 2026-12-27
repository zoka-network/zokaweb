// The bug bounty program as the site shows it (#bounty). It says what
// SECURITY.md in the node repository says, with the scope of
// docs/EXTERNAL-REVIEW.md: the amounts, the rules and the timings are the
// same, and a test compares the amounts with SECURITY.md when it can read it.
// Change both together.

import { NETWORK_REPO } from "../links";

export const SECURITY_POLICY = `${NETWORK_REPO}/blob/main/SECURITY.md`;
export const REVIEW_SCOPE = `${NETWORK_REPO}/blob/main/docs/EXTERNAL-REVIEW.md`;
export const CONTACT = "zokanetwork@proton.me";

/** Flip to false to reopen the report form on zoka.network. */
export const BOUNTY_PAUSED = true;
export const BOUNTY_PAUSED_NOTICE =
  "New submissions are temporarily paused (27 December 2026) while we review existing reports and prepare release 5.6.0. Reports already received are still being triaged under the rules below.";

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

export const payoutRules: string[] = [
  "The amount within each level depends on the impact and on the report: a test or a short program that reproduces the issue earns more than a description.",
  "The first report of an issue is the one rewarded. Reports of the same root cause count as one.",
  "Reports sent before the program opened count, under these same rules.",
  "Issues found on the testnet count when the same code runs on the mainnet.",
  `In the first year after the mainnet launch the program pays at most ${YEARLY_CAP} ZOKA in total, 20% of the Community wallet's ${COMMUNITY_WALLET}.`,
  "We pay once the fix has shipped, to a mainnet ZQ… address that you give us, and never before the mainnet is live.",
  "For reports received from 27 December 2026 on, a reward above 3,000 ZOKA is paid in three equal parts: the first when it would be paid in full, the other two one and two months later.",
  "The team and people paid to work on Zoka are not eligible.",
  "Breaking the rules for testing, using an issue against other people's funds or publishing it before the fix rules out the reward.",
];

/** Rewards paid, with the reporter's consent, once each fix is public. */
export const hallOfFame: { name: string; title: string; severity: Reward["severity"]; amount: string; date: string }[] = [];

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
