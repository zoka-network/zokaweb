import {
  EXCHANGE_GUIDE,
  EXCHANGE_GUIDE_MAINNET,
  EXPLORER_URL,
  FAUCET_URL,
  MAINNET_API_HOST,
  MAINNET_API_URL,
  MAINNET_EXPLORER_HOST,
  MAINNET_EXPLORER_URL,
  MAINNET_POOL_HOST,
  MAINNET_POOL_URL,
  MAINNET_STRATUM,
  MAINNET_WALLET_HOST,
  MAINNET_WALLET_URL,
  POOL_URL,
  PUBLIC_API_URL,
  REPO_BASE,
  WEB_WALLET_URL,
  papers,
} from "./links";
import { MAINNET_LIVE } from "./network";
import { bountyMenuLine } from "./bounty/program";

// Everything Zoka runs on its own addresses, in one place: the Ecosystem menu
// and the footer read from here, so a new site is added once. Until the
// mainnet is live (MAINNET_LIVE) the menu has a "Mainnet · Coming soon" column
// whose items open the mainnet window (#mainnet), never a mainnet host, next to
// the testnet's apps and the tools; from launch day, the Mainnet column links
// the mainnet's sites.

export interface EcosystemLink {
  name: string;
  /** What the visitor reads as the address: a host, or what the link opens. */
  where: string;
  href: string;
  description: string;
  tag?: string;
}

const whitepaper = papers.find((p) => p.name === "Whitepaper") ?? papers[0];

export const ecosystemApps: EcosystemLink[] = [
  {
    name: "Web wallet",
    where: "wallet.zoka.network",
    href: WEB_WALLET_URL,
    description: "A private wallet in your browser, nothing to install.",
  },
  {
    name: "ZokaScan",
    where: "zokascan.cc",
    href: EXPLORER_URL,
    description: "Blocks, network charts and your balance by view key.",
  },
  {
    name: "Mining pool",
    where: "testnet-pool.zoka.network",
    href: POOL_URL,
    description: "Mine with XMRig; each block pays its miners in its own coinbase.",
    tag: "New",
  },
  {
    name: "Faucet",
    where: "faucet.zoka.network",
    href: FAUCET_URL,
    description: "10 test ZKA a day, without mining.",
  },
];

/** The mainnet's sites, linked from launch day. */
export const ecosystemMainnet: EcosystemLink[] = [
  {
    name: "Web wallet",
    where: MAINNET_WALLET_HOST,
    href: MAINNET_WALLET_URL,
    description: "Your ZOKA in the browser: words, balance and proofs stay on your device.",
  },
  {
    name: "ZokaScan",
    where: MAINNET_EXPLORER_HOST,
    href: MAINNET_EXPLORER_URL,
    description: "Blocks, the circulating supply and the Treasury's three view keys.",
  },
  {
    name: "Mining pool",
    where: MAINNET_POOL_HOST,
    href: MAINNET_POOL_URL,
    description: `XMRig at ${MAINNET_STRATUM}; paid in each block's coinbase, 1% fee.`,
  },
];

/**
 * The mainnet before launch: what opens on launch day, named, each item opening
 * the mainnet window. The public API is named without its host: until launch it
 * serves rehearsals, not the mainnet.
 */
export const ecosystemMainnetSoon: EcosystemLink[] = [
  ...ecosystemMainnet.map((item) => ({ ...item, href: "#mainnet", tag: "Soon" })),
  {
    name: "Node API",
    where: "Public API · at launch",
    href: "#mainnet",
    description: "Status, blocks, supply and the scan pages for light wallets.",
    tag: "Soon",
  },
  {
    name: "Exchange kit",
    where: "Wallet RPC · --network mainnet",
    href: "#mainnet",
    description: "The testnet's integration kit, on the mainnet from launch day.",
    tag: "Soon",
  },
];

export const ecosystemBuild: EcosystemLink[] = [
  {
    name: "Public API",
    where: MAINNET_LIVE ? `${MAINNET_API_HOST} · zokascan.cc/api` : "zokascan.cc/api",
    href: MAINNET_LIVE ? MAINNET_API_URL : PUBLIC_API_URL,
    description: MAINNET_LIVE
      ? "Read-only HTTP access to blocks and network data, on both networks."
      : "Read-only HTTP access to blocks and network data.",
  },
  {
    name: "Integration kit",
    where: "Wallet RPC · guide",
    href: MAINNET_LIVE ? EXCHANGE_GUIDE_MAINNET : EXCHANGE_GUIDE,
    description: "Deposits and withdrawals for exchanges and services.",
  },
  {
    name: "Whitepaper",
    where: `PDF · ${whitepaper.version.split(" · ")[0]}`,
    href: whitepaper.href,
    description: "The protocol, its cryptography and security assumptions.",
  },
  {
    name: "Bug bounty",
    // This line until Season 2 is open; then the season's own amount, read
    // each time the menu renders (bounty/program.ts).
    get where() {
      return bountyMenuLine("Up to 50,000 ZOKA · report form");
    },
    href: "#bounty",
    description: "Report a flaw privately; paid from the Community treasury wallet.",
  },
  {
    name: "Source code",
    where: "github.com/zoka-network",
    href: REPO_BASE,
    description: "The node, the wallets and the faucet, open source.",
  },
];

export interface EcosystemGroup {
  title: string;
  items: EcosystemLink[];
}

/** The menu's columns, in order. */
export const ecosystemGroups: EcosystemGroup[] = MAINNET_LIVE
  ? [
      { title: "Mainnet", items: ecosystemMainnet },
      { title: "Testnet", items: ecosystemApps.map(({ tag: _tag, ...item }) => item) },
      { title: "Build", items: ecosystemBuild },
    ]
  : [
      { title: "Mainnet · Coming soon", items: ecosystemMainnetSoon },
      { title: "Testnet", items: ecosystemApps },
      { title: "Build", items: ecosystemBuild },
    ];

/** The line under the menu: which network the coins are worth something on. */
export const ecosystemFoot = MAINNET_LIVE
  ? "Quantic Mainnet live · testnet coins have no value"
  : "Quantic Testnet · test coins have no value";
