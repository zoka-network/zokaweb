import { EXCHANGE_GUIDE, EXPLORER_URL, FAUCET_URL, POOL_URL, PUBLIC_API_URL, REPO_BASE, WEB_WALLET_URL, papers } from "./links";

// Everything Zoka runs on its own addresses, in one place: the Ecosystem menu
// and the footer read from here, so a new site is added once.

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

export const ecosystemBuild: EcosystemLink[] = [
  {
    name: "Public API",
    where: "zokascan.cc/api",
    href: PUBLIC_API_URL,
    description: "Read-only HTTP access to blocks and network data.",
  },
  {
    name: "Integration kit",
    where: "Wallet RPC · guide",
    href: EXCHANGE_GUIDE,
    description: "Deposits and withdrawals for exchanges and services.",
  },
  {
    name: "Whitepaper",
    where: `PDF · ${whitepaper.version.split(" · ")[0]}`,
    href: whitepaper.href,
    description: "The protocol, its cryptography and security assumptions.",
  },
  {
    name: "Source code",
    where: "github.com/zoka-network",
    href: REPO_BASE,
    description: "The node, the wallets and the faucet, open source.",
  },
];
