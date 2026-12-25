// Zoka has two networks, both started from zero (21 October 2026).
export const MAINNET_NAME = "Zoka Quantic Mainnet";
export const TESTNET_NAME = "Zoka Quantic Testnet";
// The only mainnet date the site gives: the quarter. The exact day is announced a week before.
export const MAINNET_TARGET = "First quarter of 2027";
export const MAINNET_TARGET_SHORT = "Q1 2027";
// The opening time in Unix seconds, set only on the day the date is announced:
// until then null, and the site shows "Coming soon" with the quarter and no
// date anywhere. With a value, the hero and the mainnet window count down to it.
export const MAINNET_OPENING_UNIX: number | null = null;

// Flip to true when the testnet genesis and its first seed are running: every
// "launching" / "live" text on the site follows this one value.
export const TESTNET_LIVE = true;
export const TESTNET_STATUS = TESTNET_LIVE ? "Live" : "Launching";

// Flip to true on launch day, once the release with the genesis is published
// and api.zoka.network, app.zoka.network and explorer.zoka.network serve it:
// the hero, the Ecosystem menu, the downloads and the mainnet window follow
// this one value. The test suite refuses it while a mainnet release version
// in links.ts is still empty.
export const MAINNET_LIVE = false;
