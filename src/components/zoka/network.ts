// Zoka has two networks, both started from zero (21 October 2026).
export const MAINNET_NAME = "Zoka Quantic Mainnet";
export const TESTNET_NAME = "Zoka Quantic Testnet";
// The only mainnet date the site gives: the quarter. The exact day is announced a week before.
export const MAINNET_TARGET = "First quarter of 2027";
export const MAINNET_TARGET_SHORT = "Q1 2027";

// Flip to true when the testnet genesis and its first seed are running: every
// "launching" / "live" text on the site follows this one value.
export const TESTNET_LIVE = true;
export const TESTNET_STATUS = TESTNET_LIVE ? "Live" : "Launching";
