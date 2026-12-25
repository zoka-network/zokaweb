export const REPO_BASE = "https://github.com/zoka-network";
export const EXPLORER_URL = "https://zokascan.cc";
export const NETWORK_STATUS_URL = `${EXPLORER_URL}/network`;
export const PUBLIC_API_URL = `${EXPLORER_URL}/api`;
export const GITLAB_URL = "https://gitlab.com/zokanetwork";
export const NETWORK_REPO = `${REPO_BASE}/zokanetwork`;
export const WALLET_REPO = `${REPO_BASE}/zsilent-core`;
export const MOBILE_REPO = `${REPO_BASE}/zkapriv`;
export const WEB_WALLET_REPO = `${REPO_BASE}/zokawallet`;
export const WEB_WALLET_URL = "https://wallet.zoka.network";
export const FAUCET_URL = "https://faucet.zoka.network";
export const FAUCET_REPO = `${REPO_BASE}/zokafaucet`;
export const POOL_URL = "https://testnet-pool.zoka.network";
export const ZSILENT_VERSION = "5.5.1";
export const NODE_VERSION = "5.5.1";
export const ZKAPRIV_VERSION = "4.2.4";
export const WALLET_RELEASE = `${WALLET_REPO}/releases/tag/v${ZSILENT_VERSION}`;
export const MINER_RELEASE = `${NETWORK_REPO}/releases/tag/v${NODE_VERSION}`;
export const WALLET_DOWNLOAD = `${WALLET_REPO}/releases/download/v${ZSILENT_VERSION}/ZSilent-Core-${ZSILENT_VERSION}.msi`;
export const MINER_WINDOWS = `${NETWORK_REPO}/releases/download/v${NODE_VERSION}/zoka-cli-miner-${NODE_VERSION}-windows-x64.zip`;
export const MINER_LINUX = `${NETWORK_REPO}/releases/download/v${NODE_VERSION}/zoka-cli-miner-${NODE_VERSION}-linux-x64.tar.gz`;
export const ZKAPRIV_RELEASE = `${MOBILE_REPO}/releases/tag/v${ZKAPRIV_VERSION}`;
export const ZKAPRIV_DOWNLOAD = `${MOBILE_REPO}/releases/download/v${ZKAPRIV_VERSION}/ZKAPriv-${ZKAPRIV_VERSION}.apk`;
export const MINER_GUIDE = `${NETWORK_REPO}/blob/main/packaging/cli-miner/README.md`;
export const RELEASE_VERIFICATION = `${NETWORK_REPO}/blob/main/docs/release-verification.md`;
export const EXCHANGE_GUIDE = `${NETWORK_REPO}/blob/main/docs/EXCHANGE-INTEGRATION.md`;
export const EXCHANGE_GUIDE_MAINNET = `${EXCHANGE_GUIDE}#9-on-the-mainnet`;
export const MAINNET_CAPACITY = `${NETWORK_REPO}/blob/main/docs/MAINNET-CAPACITY.md`;
export const AUTHORITY_GUIDE = `${NETWORK_REPO}/blob/main/docs/AUTHORITY-OPERATOR.md`;
// The mainnet's public API, web wallet and explorer (names chosen on 23
// December 2026). Not linked until they answer, at launch.
export const MAINNET_API_HOST = "api.zoka.network";
export const MAINNET_WALLET_HOST = "app.zoka.network";
export const MAINNET_EXPLORER_HOST = "explorer.zoka.network";
// The mainnet pool: its page and the Stratum XMRig points at (port 4444; the
// testnet pool keeps 3333 on the same server).
export const MAINNET_POOL_HOST = "pool.zoka.network";
export const MAINNET_STRATUM = "stratum.pool.zoka.network:4444";
export const MAINNET_WALLET_URL = `https://${MAINNET_WALLET_HOST}`;
export const MAINNET_EXPLORER_URL = `https://${MAINNET_EXPLORER_HOST}`;
export const MAINNET_API_URL = `${MAINNET_EXPLORER_URL}/api`;
export const MAINNET_POOL_URL = `https://${MAINNET_POOL_HOST}`;
// The mainnet releases: tags mainnet-v<version> on the same repositories as
// the testnet's, filled in on launch day with the versions that carry the
// genesis. Empty until then: MAINNET_LIVE (network.ts) needs all three, and the
// site links each release page, never a file name guessed ahead.
export const MAINNET_NODE_VERSION = "";
export const MAINNET_ZSILENT_VERSION = "";
export const MAINNET_ZKAPRIV_VERSION = "";
export const MAINNET_MINER_RELEASE = `${NETWORK_REPO}/releases/tag/mainnet-v${MAINNET_NODE_VERSION}`;
export const MAINNET_WALLET_RELEASE = `${WALLET_REPO}/releases/tag/mainnet-v${MAINNET_ZSILENT_VERSION}`;
export const MAINNET_ZKAPRIV_RELEASE = `${MOBILE_REPO}/releases/tag/mainnet-v${MAINNET_ZKAPRIV_VERSION}`;
// SHA-256 of the hybrid (Ed25519 + ML-DSA-65) release key, in groups of eight.
export const RELEASE_KEY_FINGERPRINT = "61c2afa5 67d79ad5 c43a89c5 82656f55 ffc888a5 4ac06ddc 8445dece 63ed5c99";
// SHA-256 of the SLH-DSA-SHA2-128s release key (the third signature, from 5.5.1 on), in groups of eight.
export const RELEASE_SLH_DSA_FINGERPRINT = "cb389e36 689772db e7b817ec 2281fb96 604b7648 0fffab36 7205f711 4ac65bc7";

export const papers = [
  { name: "Whitepaper", description: "The protocol, the mainnet's frozen parameters, cryptography, network architecture and security assumptions.", version: "3.0 · Mainnet parameters", href: "/ZOKA_Quantic_Whitepaper.pdf" },
  { name: "Litepaper", description: "Our origins, private payments and the mainnet at a glance, in plain language.", version: "3.0 · Plain language", href: "/ZOKA_Quantic_Litepaper.pdf" },
];
