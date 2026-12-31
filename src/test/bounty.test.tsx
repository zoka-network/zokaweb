import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as openpgp from "openpgp";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Index from "@/pages/Index";
import BountySection from "@/components/zoka/BountySection";
import BountyForm from "@/components/zoka/bounty/BountyForm";
import BountyAccount from "@/components/zoka/bounty/BountyAccount";
import ClaimForm from "@/components/zoka/bounty/ClaimForm";
import { explain } from "@/components/zoka/bounty/api";
import { dateTime } from "@/components/zoka/bounty/dates";
import {
  CAP_RULE,
  CLAIM_OPENS_BLOCK,
  KEY_ENCRYPTION_ID,
  KEY_FINGERPRINT,
  PAID_WHOLE,
  PAYOUT_BLOCK,
  PAYOUT_DEADLINE_BLOCK,
  SEASON,
  YEARLY_CAP,
  hallOfFame,
  knownIssues,
  rewards,
  season2RewardRules,
  season2Rules,
  bountyMenuLine,
  seasonAmount,
  seasonCloses,
  seasonOpen,
  seasonRewards,
  seasonStatus,
  shownSeason,
} from "@/components/zoka/bounty/program";
import { emptyReport, formatFingerprint, projectKey, reportText, validPayout, validate } from "@/components/zoka/bounty/report";
import { SEASON2_HEADER, parseReport, reportSections } from "@/lib/bounty-meta";
import { sha256, toHex } from "@/lib/bounty-pow";
import { handle, type Config } from "../../workers/bounty/src/handler.ts";
import { MemoryDB } from "../../workers/bounty/src/memory-db.ts";

// jsdom puts its own Uint8Array on the global object, while TextEncoder and
// OpenPGP.js make Node's; `instanceof` fails across the two. Browsers have one.
vi.hoisted(() => {
  globalThis.Uint8Array = Object.getPrototypeOf(Buffer.prototype).constructor;
});

vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));

// The site as it is published: before the season opens, and with the live
// service answering 404 to what only Season 2 asks for.
const BEFORE = Date.UTC(2026, 11, 31, 12, 0, 0);
const notYet = (async () => Response.json({ error: "not found" }, { status: 404 })) as typeof fetch;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  // Only the date is fixed: the timers the page and the tests wait on stay real.
  vi.useFakeTimers({ toFake: ["Date"], now: BEFORE });
  vi.stubGlobal("fetch", notYet);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const root = path.resolve(__dirname, "../..");

describe("bug bounty section", () => {
  it("opens at #bounty with the rules of Season 2 and the form closed until its day", async () => {
    window.history.replaceState(null, "", "/#bounty");
    render(<Index />);
    const dialog = await screen.findByRole("dialog", { name: /break it before anyone else does/i });
    expect(dialog).toHaveTextContent("VIII. BUG BOUNTY · UP TO 17,875 ZOKA");
    const table = within(dialog).getByRole("table", { name: /bug bounty rewards/i });
    const rows = within(table).getAllByRole("row").slice(1).map((row) => row.textContent);
    expect(rows[0]).toMatch(/^Critical17,875 ZOKA, the season's cap/);
    expect(rows[1]).toMatch(/^High15,000 ZOKA/);
    expect(rows[2]).toMatch(/^Medium3,000 ZOKA/);
    expect(rows[3]).toMatch(/^Low500 ZOKA/);
    expect(dialog).not.toHaveTextContent("50,000 ZOKA");
    expect(dialog).toHaveTextContent("200,000 ZOKA in total, 20% of the Community wallet's 1,000,000");
    expect(within(dialog).getByRole("link", { name: /the same rules on github/i })).toHaveAttribute(
      "href",
      "https://github.com/zoka-network/zokanetwork/blob/main/SECURITY.md",
    );
    // Closed, with its day, and nothing that reads like a failure or a pause.
    expect(await within(dialog).findByText("The form opens on 20 January 2027, 16:00 UTC.")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Season 2 opens 20 Jan" })).toHaveAttribute("href", "#bounty/report");
    expect(dialog).toHaveTextContent("Season 2 opens on 20 January 2027, 16:00 UTC, for one week.");
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /encrypt and send the report/i })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("link", { name: /sign in with github/i })).not.toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/paused|not available right now|February|March|not audited|three equal parts|instalment|prepare release/i);
    expect(dialog).toHaveTextContent("Every reward is paid whole, in a single payment");
    // Season 1: its winners, and its rewards claimed here whatever the season.
    const winners = within(within(dialog).getByRole("table", { name: "Season 1 winners" })).getAllByRole("row").slice(1);
    expect(winners).toHaveLength(20);
    expect(winners[0]).toHaveTextContent(/^Froogies.*High · Node 5\.6\.0.*15,000 ZOKA$/);
    expect(winners.filter((row) => row.textContent!.startsWith("Anonymous"))).toHaveLength(10);
    expect(hallOfFame.flatMap((winner) => winner.findings)).toHaveLength(28);
    expect(hallOfFame.reduce((sum, winner) => sum + Number(winner.amount.replace(",", "")), 0)).toBe(35_750);
    expect(dialog).toHaveTextContent("20 winners, 28 findings and 35,750 ZOKA in rewards");
    expect(within(dialog).getByRole("link", { name: "Claim a Season 1 reward" })).toHaveAttribute("href", "#bounty/claim");
    expect(within(dialog).getByRole("heading", { name: "Claim your reward." })).toBeInTheDocument();
  });

  it("goes back to the paused Season 1 page, with nothing of Season 2, when the program is paused", () => {
    const { container } = render(<BountySection paused preview={false} />);
    const rows = within(screen.getByRole("table", { name: /bug bounty rewards/i })).getAllByRole("row").slice(1).map((row) => row.textContent);
    expect(rows.map((row) => row!.split(" ZOKA")[0])).toEqual(["Critical50,000", "High15,000", "Medium3,000", "Low500"]);
    expect(screen.getByText("Submissions are temporarily paused.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Submissions paused" })).toHaveAttribute("href", "#bounty/report");
    expect(screen.queryByRole("link", { name: /sign in with github/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /encrypt and send the report/i })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent(/Season 2|block 22,000|three equal parts|instalment/i);
    expect(container).toHaveTextContent("Every reward is paid whole, in a single payment");
    expect(screen.getByRole("heading", { name: "Claim your reward." })).toBeInTheDocument();
  });

  it("is linked from the Ecosystem menu, the footer and the roadmap", async () => {
    render(<Index />);
    fireEvent.click(screen.getAllByRole("button", { name: /ecosystem/i })[0]);
    const menu = await screen.findByRole("navigation", { name: /ecosystem/i });
    const build = within(menu).getByRole("heading", { name: "Build" }).parentElement!;
    const item = within(build).getByRole("link", { name: /^Bug bounty/ });
    expect(item).toHaveAttribute("href", "#bounty");
    expect(item).not.toHaveAttribute("target");
    expect(item).toHaveTextContent("Season 2 · opens 20 Jan");
    fireEvent.keyDown(document, { key: "Escape" });

    const footer = screen.getByRole("navigation", { name: "Site map" });
    expect(within(footer).getByRole("link", { name: "Bug bounty" })).toHaveAttribute("href", "#bounty");

    window.history.pushState(null, "", "/#docs/roadmap");
    fireEvent(window, new HashChangeEvent("hashchange"));
    const roadmap = await screen.findByRole("dialog");
    expect(within(roadmap).getByRole("link", { name: /rules, rewards and winners/i })).toHaveAttribute("href", "#bounty");
  });

  it("says the same amounts as SECURITY.md in the node repository", () => {
    // ZOKA_NODE_REPO points at an up-to-date checkout of the node repository.
    const file = process.env.ZOKA_NODE_REPO ? path.join(process.env.ZOKA_NODE_REPO, "SECURITY.md") : "";
    if (!file || !existsSync(file)) {
      console.warn("Set ZOKA_NODE_REPO to compare with SECURITY.md: only the fixed amounts are checked.");
    } else {
      const policy = readFileSync(file, "utf8").replace(/[\s>]+/g, " ");
      for (const reward of seasonRewards()) {
        expect(policy).toContain(`| ${reward.severity} | ${reward.amount} ZOKA${reward.capped ? ", the season's cap" : ""} |`);
      }
      for (const text of [
        `opens on ${dateTime(Date.parse(SEASON.opensAt!))}, and closes on ${dateTime(seasonCloses()!)}`,
        "`v5.6.4` (ZKAPriv: `v4.2.8`)",
        `Season 2 pays at most ${SEASON.capZoka} ZOKA in total. ${CAP_RULE}`,
        `at most ${YEARLY_CAP} ZOKA in total`,
        "at most 90 days after your report",
        "GitHub account must be at least 180 days old",
        "Up to 3 reports a day per account, and 10 open at a time",
        `before mainnet block ${PAYOUT_DEADLINE_BLOCK.toLocaleString("en-US")}`,
        `automatically from block ${PAYOUT_BLOCK.toLocaleString("en-US")}`,
        PAID_WHOLE,
      ]) {
        expect(policy).toContain(text);
      }
      expect(policy).not.toMatch(/instalment|three equal parts|paused/i);
    }
    expect(rewards.map((r) => r.amount)).toEqual(["50,000", "15,000", "3,000", "500"]);
  });
});

describe("the project's OpenPGP key", () => {
  it("is the key Proton publishes for zokanetwork@proton.me, and the download is the same file", async () => {
    const key = await openpgp.readKey({ armoredKey: projectKey });
    expect(formatFingerprint(key.getFingerprint())).toBe(KEY_FINGERPRINT);
    expect(key.getFingerprint()).toBe("c60b9c20967139cc2be8224277e9a24e84449877");
    expect((await key.getEncryptionKey()).getKeyID().toHex()).toBe(KEY_ENCRYPTION_ID);
    expect(key.getUserIDs()).toEqual(["zokanetwork@proton.me <zokanetwork@proton.me>"]);
    const download = readFileSync(path.join(root, "public/pgp/zokanetwork.asc"), "utf8");
    expect(download.replace(/\r\n/g, "\n")).toBe(projectKey.replace(/\r\n/g, "\n"));
  });

  it("Season 2 seals reports to the season's key, served for download and checked by the Worker", async () => {
    const bundled = readFileSync(path.join(root, "src/components/zoka/bounty/season2-key.asc"), "utf8");
    const key = await openpgp.readKey({ armoredKey: bundled });
    expect(key.isPrivate()).toBe(false);
    expect(key.getFingerprint()).toBe("34a370a0868a6c55ab0b53f9622e5dbdcc085a1b");
    expect(formatFingerprint(key.getFingerprint())).toBe(SEASON.keyFingerprint);
    expect((await key.getEncryptionKey()).getKeyID().toHex()).toBe(SEASON.keyEncryptionId);
    const download = readFileSync(path.join(root, "public", SEASON.keyDownload), "utf8");
    expect(download.replace(/\r\n/g, "\n")).toBe(bundled.replace(/\r\n/g, "\n"));
    const worker = readFileSync(path.join(root, "workers/bounty/wrangler.toml"), "utf8");
    expect(worker).toContain(`RECIPIENT_KEY_IDS = "${SEASON.keyEncryptionId}"`);
  });
});


const ADDRESS = `ZQ${"3cbjBpALU9xEGTzXKJQsPq6NzmTAs3Pte1ZAkVGw62we6paBa7NbrGTPvroH3".slice(0, 61)}`;

/** A season with nothing set yet. */
const UNSET = { ...SEASON, opensAt: null, closesAt: null, tag: "", capZoka: null };

describe("the season's amounts", () => {
  const withCap = (capZoka: string | null) => ({ ...UNSET, capZoka });
  const table = (capZoka: string | null) => seasonRewards(withCap(capZoka)).map(({ severity, amount, capped }) => [severity, amount, capped]);

  it("are the program's amounts while the cap is not set", () => {
    expect(seasonAmount("Critical", UNSET)).toEqual({ amount: "50,000", capped: false });
    expect(table(null)).toEqual([["Critical", "50,000", false], ["High", "15,000", false], ["Medium", "3,000", false], ["Low", "500", false]]);
  });

  it("are the cap where the cap is smaller", () => {
    // Below High: Critical and High both pay at most the cap.
    expect(table("10,000")).toEqual([["Critical", "10,000", true], ["High", "10,000", true], ["Medium", "3,000", false], ["Low", "500", false]]);
    // Between High and Critical: only Critical does.
    expect(table("17,250")).toEqual([["Critical", "17,250", true], ["High", "15,000", false], ["Medium", "3,000", false], ["Low", "500", false]]);
    expect(seasonAmount("Critical", withCap("17,250"))).toEqual({ amount: "17,250", capped: true });
    expect(seasonAmount("High", withCap("15,000"))).toEqual({ amount: "15,000", capped: false });
    // Above Critical: none does.
    expect(table("60,000")).toEqual([["Critical", "50,000", false], ["High", "15,000", false], ["Medium", "3,000", false], ["Low", "500", false]]);
    expect(seasonAmount("Critical", withCap("50,000"))).toEqual({ amount: "50,000", capped: false });
  });

  it("reach the Ecosystem menu while the season is open; before it, its day", () => {
    const opens = Date.UTC(2027, 0, 20, 16, 0, 0);
    const open = { ...UNSET, opensAt: new Date(opens).toISOString() };
    // The committed season, from today to its close.
    expect(bountyMenuLine()).toBe("Season 2 · opens 20 Jan");
    expect(bountyMenuLine(SEASON, opens - 1, false, false)).toBe("Season 2 · opens 20 Jan");
    expect(bountyMenuLine(SEASON, opens, false, false)).toBe("Up to 17,875 ZOKA · report form");
    expect(bountyMenuLine(SEASON, opens + 7 * 86_400_000, false, false)).toBe("Season 2 · closed");
    // Paused, whatever the date; and a season without one.
    expect(bountyMenuLine(SEASON, opens + 1, true, false)).toBe("Submissions paused");
    expect(bountyMenuLine(UNSET, opens, false, false)).toBe("Season 2 · opens soon");
    // The season's Critical amount, or no figure while the cap is not set.
    expect(bountyMenuLine(open, opens + 1, false, false)).toBe("Season 2 · report form");
    expect(bountyMenuLine({ ...open, capZoka: "60,000" }, opens + 1, false, false)).toBe("Up to 50,000 ZOKA · report form");
    // A preview shows the open season's line whatever the dates.
    expect(bountyMenuLine(UNSET, opens - 1, true, true)).toBe("Season 2 · report form");
  });

  it("take a cap from a preview build only, never from the committed config", () => {
    vi.stubEnv("VITE_BOUNTY_PREVIEW_CAP", "17,250");
    try {
      expect(shownSeason()).toBe(SEASON);
      vi.stubEnv("VITE_BOUNTY_PREVIEW", "1");
      expect(shownSeason()).toEqual({ ...SEASON, capZoka: "17,250" });
      expect(SEASON.capZoka).toBe("17,875");
    } finally {
      vi.unstubAllEnvs();
    }
    expect(shownSeason()).toBe(SEASON);
  });
});

describe("the Season 2 page", () => {
  const signedOut = (async () => Response.json({ error: "sign in with GitHub first" }, { status: 401 })) as typeof fetch;
  const opens = Date.UTC(2027, 0, 20, 16, 0, 0);
  const season = { ...UNSET, opensAt: new Date(opens).toISOString(), tag: "bounty-s2-2027-01", capZoka: "17,250" };

  it("is open only between its dates and with the program not paused", () => {
    expect(seasonStatus(UNSET)).toBe("upcoming");
    expect(seasonOpen(UNSET, opens + 1, false)).toBe(false);
    // The committed season: one week, with the same dates in the Worker.
    expect(Date.parse(SEASON.opensAt!)).toBe(opens);
    expect(seasonCloses(SEASON)).toBe(opens + 7 * 86_400_000);
    const worker = readFileSync(path.join(root, "workers/bounty/wrangler.toml"), "utf8");
    expect(worker).toContain(`SEASON_OPENS = "${opens}"`);
    expect(worker).toContain(`SEASON_CLOSES = "${opens + 7 * 86_400_000}"`);
    expect(seasonStatus(season, opens - 1)).toBe("upcoming");
    expect(seasonStatus(season, opens)).toBe("open");
    expect(seasonStatus(season, opens + 7 * 86_400_000 - 1)).toBe("open");
    expect(seasonStatus(season, opens + 7 * 86_400_000)).toBe("closed");
    expect(seasonStatus({ ...season, closed: true }, opens + 1)).toBe("closed");
    expect(seasonOpen(season, opens + 1, true)).toBe(false);
    expect(seasonOpen(season, opens + 1, false)).toBe(true);
    expect(SEASON).toMatchObject({ number: 2, tag: "v5.6.4 (ZKAPriv: v4.2.8)", capZoka: "17,875", closed: false, keyEncryptionId: "b63a93427c993306" });
  });

  it("shows in preview (?preview=season2 on the dev server) with the GitHub sign-in, the rules and the Season 1 claim", async () => {
    vi.stubGlobal("fetch", signedOut);
    window.history.replaceState(null, "", "/?preview=season2#bounty/report");
    render(<Index />);
    const dialog = await screen.findByRole("dialog", { name: /break it before anyone else does/i });
    const signIn = await within(dialog).findByRole("link", { name: /sign in with github/i });
    expect(signIn).toHaveAttribute("href", "/api/bounty/login");
    expect(dialog).toHaveTextContent("Preview of Season 2");
    const rules = within(dialog).getByRole("heading", { name: "Season 2 rules." }).parentElement!;
    expect(within(rules).getAllByRole("listitem")).toHaveLength(12);
    expect(season2Rules[0]).toMatch(/only through the form on this page, signed in with GitHub/);
    expect(rules).toHaveTextContent("If a reward is larger than what is left of the season's cap, it is paid what is left and the season closes.");
    expect(within(dialog).getByRole("heading", { name: "Season 1 (closed)." })).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Claim your reward." })).toBeInTheDocument();
    const faq = within(dialog).getByText("When am I paid?").closest("details")!;
    expect(faq).toHaveTextContent("before mainnet block 20,000");
    expect(faq).toHaveTextContent("automatically from block 22,000. Every reward is paid whole");
    expect(dialog).not.toHaveTextContent(/three equal parts|instalment|43,600/i);
    // The season's own dates, and no date for anything of the mainnet.
    expect(dialog).toHaveTextContent("20 January 2027, 16:00 UTC");
    expect(dialog).toHaveTextContent("27 January 2027, 16:00 UTC");
    expect(dialog).not.toHaveTextContent(/February|March/);
    const known = within(dialog).getByRole("table", { name: "Known issues" });
    expect(within(known).getAllByRole("row")).toHaveLength(knownIssues.length + 1);
    expect(dialog).toHaveTextContent("VIII. BUG BOUNTY · UP TO 17,875 ZOKA");
    expect(dialog).not.toHaveTextContent("UP TO 50,000");
    const glance = within(dialog).getByRole("list", { name: "Season 2 at a glance" });
    expect(within(glance).getAllByRole("listitem")[0]).toHaveTextContent("Critical17,875 ZOKA");
    expect(glance).not.toHaveTextContent("50,000");
    expect(glance).toHaveTextContent("Season cap17,875 ZOKA");
    const table = within(dialog).getByRole("table", { name: /bug bounty rewards/i });
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent(/^Critical17,875 ZOKA, the season's cap/);
    const under = within(within(dialog).getByRole("heading", { name: "Rewards, by severity." }).parentElement!).getByRole("list");
    expect(within(under).getAllByRole("listitem")[0]).toHaveTextContent(CAP_RULE);
    vi.unstubAllGlobals();
  });

  it("shows the cap in the glance and in the table where it lowers an amount", async () => {
    vi.stubGlobal("fetch", signedOut);
    try {
      render(<BountySection paused={false} preview={false} season={season} now={opens + 3600_000} />);
      await screen.findByRole("link", { name: /sign in with github/i });
      const [critical, , cap] = within(screen.getByRole("list", { name: "Season 2 at a glance" })).getAllByRole("listitem");
      expect(critical).toHaveTextContent("Critical17,250 ZOKA");
      expect(cap).toHaveTextContent("Season cap17,250 ZOKA");
      const table = screen.getByRole("table", { name: /bug bounty rewards/i });
      const rows = within(table).getAllByRole("row").slice(1).map((row) => row.textContent);
      expect(rows[0]).toMatch(/^Critical17,250 ZOKA, the season's capCreating value/);
      expect(rows[1]).toMatch(/^High15,000 ZOKARevealing/);
      expect(rows[2]).toMatch(/^Medium3,000 ZOKACrashing/);
      expect(rows[3]).toMatch(/^Low500 ZOKAIssues/);
      expect(within(table).getAllByText("the season's cap")).toHaveLength(1);
      const under = within(screen.getByRole("heading", { name: "Rewards, by severity." }).parentElement!).getByRole("list");
      expect(within(under).getAllByRole("listitem").map((item) => item.textContent)).toEqual(season2RewardRules);
      expect(season2RewardRules[0]).toBe(CAP_RULE);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows a preview build's cap (VITE_BOUNTY_PREVIEW_CAP) in the eyebrow, the glance and the table", async () => {
    vi.stubGlobal("fetch", signedOut);
    vi.stubEnv("VITE_BOUNTY_PREVIEW", "1");
    vi.stubEnv("VITE_BOUNTY_PREVIEW_CAP", "17,250");
    try {
      window.history.replaceState(null, "", "/#bounty");
      render(<Index />);
      const dialog = await screen.findByRole("dialog", { name: /break it before anyone else does/i });
      await within(dialog).findByRole("link", { name: /sign in with github/i });
      expect(dialog).toHaveTextContent("VIII. BUG BOUNTY · UP TO 17,250 ZOKA");
      expect(within(within(dialog).getByRole("list", { name: "Season 2 at a glance" })).getAllByRole("listitem")[0]).toHaveTextContent("Critical17,250 ZOKA");
      const table = within(dialog).getByRole("table", { name: /bug bounty rewards/i });
      expect(within(table).getAllByRole("row")[1]).toHaveTextContent(/^Critical17,250 ZOKA, the season's cap/);
      expect(SEASON.capZoka).toBe("17,875");
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });

  it("gives the season's amount in the Ecosystem menu of a preview build", async () => {
    vi.stubGlobal("fetch", signedOut);
    vi.stubEnv("VITE_BOUNTY_PREVIEW", "1");
    vi.stubEnv("VITE_BOUNTY_PREVIEW_CAP", "17,250");
    try {
      render(<Index />);
      fireEvent.click(screen.getAllByRole("button", { name: /ecosystem/i })[0]);
      const menu = await screen.findByRole("navigation", { name: /ecosystem/i });
      const item = within(menu).getByRole("link", { name: /^Bug bounty/ });
      expect(item).toHaveTextContent("Up to 17,250 ZOKA · report form");
      expect(item).not.toHaveTextContent("50,000");
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });

  it("opens the form when the season is open, and says so when it is not", async () => {
    const me = {
      login: "ada",
      eligible: true,
      accountAgeDays: 2860,
      quota: { today: 1, perDay: 3, open: 2, maxOpen: 10 },
      payoutSet: false,
      payoutReceivedAt: null,
      reports: [],
    };
    vi.stubGlobal("fetch", (async () => Response.json(me)) as typeof fetch);
    const { unmount } = render(<BountySection paused={false} preview={false} season={season} now={opens + 3600_000} />);
    expect(await screen.findByRole("button", { name: /encrypt and send the report/i })).toBeInTheDocument();
    expect(screen.getByText(/Season 2 is open until 27 January 2027, 16:00 UTC\. Reproductions must run on bounty-s2-2027-01\./)).toBeInTheDocument();
    const glance = screen.getByRole("list", { name: "Season 2 at a glance" });
    expect(within(glance).getAllByText("17,250 ZOKA")).toHaveLength(2);
    expect(within(glance).getByText("until 27 Jan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Report a vulnerability" })).toBeInTheDocument();
    unmount();

    render(<BountySection paused={false} preview={false} season={season} now={opens - 1} />);
    expect(await screen.findByText("The form opens on 20 January 2027, 16:00 UTC.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /encrypt and send the report/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Season 2 opens on 20 January 2027, 16:00 UTC, for one week\./)).toBeInTheDocument();
    cleanup();

    render(<BountySection paused={false} preview={false} season={season} now={opens + 29 * 86_400_000} />);
    expect(await screen.findByText("Season 2 is closed: it takes no new reports.")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("lists the known issues once there are any", async () => {
    vi.stubGlobal("fetch", signedOut);
    knownIssues.push({ id: "KI-01", component: "Checkpoints", title: "A checkpoint with one signature is accepted", fixedIn: "5.7.0" });
    try {
      render(<BountySection preview />);
      await screen.findByRole("link", { name: /sign in with github/i });
      const table = screen.getByRole("table", { name: "Known issues" });
      expect(within(table).getByRole("row", { name: /KI-01/ })).toHaveTextContent("A checkpoint with one signature is accepted");
    } finally {
      knownIssues.pop();
      vi.unstubAllGlobals();
    }
  });

  it("shows the account: age, quotas, payout and the reports with their status", async () => {
    const me = {
      login: "ada",
      eligible: true,
      accountAgeDays: 2860,
      quota: { today: 2, perDay: 3, open: 3, maxOpen: 10 },
      payoutSet: true,
      payoutReceivedAt: "2027-01-21T10:00:00.000Z",
      reports: [
        { id: "ZB-7K2M9Q", receivedAt: "2027-01-21T09:30:00.000Z", component: "Consensus & ledger", severity: "Critical", tag: "v5.7.0", ran: true, sha256: "ab".repeat(32), status: "out-of-scope", note: "Zenith only." },
      ],
    };
    render(<BountyAccount formOpen status="open" fetcher={(async () => Response.json(me)) as typeof fetch} />);
    expect(await screen.findByText("@ada")).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    expect(screen.getByText("3 of 10")).toBeInTheDocument();
    expect(screen.getByText("Given 2027-01-21 10:00 UTC. It cannot be changed.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/mainnet address for rewards/i)).not.toBeInTheDocument();
    const row = within(screen.getByRole("table", { name: "Your reports" })).getByRole("row", { name: /ZB-7K2M9Q/ });
    expect(row).toHaveTextContent("2027-01-21 09:30 UTC");
    expect(row).toHaveTextContent("Out of scope");
    expect(row).toHaveTextContent("Zenith only.");
    expect(within(row).getByTitle(`SHA-256 ${"ab".repeat(32)}`)).toHaveTextContent("abababababababab…");
  });

  it("explains an account that cannot report, a failed sign-in and a service that is down", async () => {
    const young = { login: "fresh", eligible: false, reason: "the GitHub account must be at least 180 days old (this one is 30)", accountAgeDays: 30, quota: { today: 0, perDay: 3, open: 0, maxOpen: 10 }, payoutSet: false, payoutReceivedAt: null, reports: [] };
    const { unmount } = render(<BountyAccount formOpen status="open" fetcher={(async () => Response.json(young)) as typeof fetch} />);
    expect(await screen.findByText(/This account cannot send reports: the GitHub account must be at least 180 days old/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /encrypt and send the report/i })).not.toBeInTheDocument();
    unmount();
    const second = render(<BountyAccount formOpen status="open" signinFailed fetcher={signedOut} />);
    expect(await screen.findByText("The GitHub sign-in did not finish. Try again.")).toBeInTheDocument();
    second.unmount();
    render(<BountyAccount formOpen status="open" fetcher={(async () => new Response("down", { status: 503 })) as typeof fetch} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The report service is not available right now.");
  });

  it("offers the sign-in before the season once the service runs, with the day the form opens", async () => {
    render(<BountyAccount formOpen={false} status="upcoming" opens="20 January 2027, 16:00 UTC" fetcher={signedOut} />);
    expect(await screen.findByRole("link", { name: /sign in with github/i })).toHaveAttribute("href", "/api/bounty/login");
    expect(screen.getByText(/The form opens on 20 January 2027, 16:00 UTC\. You can sign in now to check that your account can report\./)).toBeInTheDocument();
  });

  it("says what each refusal means", () => {
    expect(explain(401, { error: "sign in with GitHub first" })).toBe("Your session has ended. Sign in with GitHub again.");
    expect(explain(403, { error: "this account cannot report", detail: "this account is excluded from the season" })).toBe(
      "This account cannot report: this account is excluded from the season.",
    );
    expect(explain(409, { error: "payout address already set" })).toBe("Payout address already set.");
    expect(explain(429, { error: "at most 3 reports a day per account", detail: "try again later" })).toBe("At most 3 reports a day per account: try again later.");
    expect(explain(503, { error: "not configured" })).toBe("The report service is not available right now. Try again later.");
    expect(explain(502, { error: "the report service failed" })).toBe("The report service is not available right now. Try again later.");
  });
});

describe("the Season 2 report form", () => {
  it("checks the payout address: ZQ and 63 Base58 characters, or nothing", () => {
    expect(ADDRESS).toHaveLength(63);
    expect(validPayout(ADDRESS)).toBe(true);
    expect(validPayout("")).toBe(true);
    expect(validPayout(ADDRESS.slice(0, 62))).toBe(false);
    expect(validPayout(`zq${ADDRESS.slice(2)}`)).toBe(false);
    expect(validPayout(`${ADDRESS.slice(0, 62)}0`)).toBe(false);
    expect(validPayout(`zqtest2${ADDRESS.slice(7)}`)).toBe(false);
  });

  it("asks for every required field and sends nothing", async () => {
    const fetcher = vi.fn();
    render(<BountyForm login="ada" payoutSet={false} fetcher={fetcher as unknown as typeof fetch} />);
    fireEvent.click(screen.getByRole("button", { name: /encrypt and send/i }));
    for (const message of [
      "Give the issue a short title.",
      "Choose the part it affects.",
      "Choose a severity, or Not sure.",
      "Write the tag or commit you tested: letters, digits, dots, dashes, underscores or slashes.",
      "Write the file and line of the root cause, like src/quantic/ledger.rs:412.",
      "Say the root cause in one sentence.",
      "Paste the test, the short program or the exact commands.",
      "Paste the output the reproduction gave you.",
      "Say whether you ran the reproduction.",
      "Write the name to credit, or choose anonymous.",
    ]) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(screen.getAllByText("Required.")).toHaveLength(2);
    expect(fetcher).not.toHaveBeenCalled();
    expect(validate({ ...emptyReport, credit: "anonymous" }).creditName).toBeUndefined();
    expect(validate({ ...emptyReport, payout: "ZQ123" }).payout).toBe("A mainnet address starts with ZQ and has 63 characters.");
  });

  it("hides the payout field once the account gave its address", () => {
    render(<BountyForm login="ada" payoutSet fetcher={vi.fn() as unknown as typeof fetch} />);
    expect(screen.queryByLabelText(/mainnet address for rewards/i)).not.toBeInTheDocument();
  });

  it("writes every field as a section a script can read", () => {
    const text = reportText(
      {
        ...emptyReport,
        title: "A title",
        component: "Checkpoints",
        severity: "High",
        tag: "v5.7.0",
        rootCauseAt: "src/quantic/checkpoint.rs:88",
        rootCause: "The count of signatures ignores duplicates.",
        reproduction: "cargo test dup\n== Output ==\nnot a real header",
        output: "test passed",
        ran: "yes",
        credit: "anonymous",
      },
      new Date(Date.UTC(2027, 0, 21)),
      "ada",
    );
    expect(text.split("\n")[0]).toBe(SEASON2_HEADER);
    expect([...text.matchAll(/^== (.+) ==$/gm)].map((m) => m[1])).toEqual(reportSections.map((s) => s.name));
    const sections = parseReport(text);
    expect(sections).toMatchObject({
      Title: "A title",
      "Claimed severity": "High",
      "Tested tag or commit": "v5.7.0",
      "I ran this reproduction": "yes",
      "Root cause at": "src/quantic/checkpoint.rs:88",
      Reproduction: "cargo test dup\n == Output ==\nnot a real header",
      Output: "test passed",
      Credit: "anonymous",
      "GitHub account": "ada",
      Sent: "zoka.network/#bounty on 2027-01-21T00:00:00.000Z",
    });
    expect(sections["What is wrong"]).toBeUndefined();
    for (const required of reportSections.filter((s) => s.required)) expect(sections[required.name]).toBeTruthy();
  });

  it("shows the Worker's reason when it refuses, and keeps what was typed", async () => {
    const fetcher = (async (input: RequestInfo | URL) =>
      String(input).endsWith("/challenge")
        ? Response.json({ challenge: "v1.1.1.00000000000000000000000000000000.x", difficulty: 1 })
        : Response.json({ error: "at most 3 reports a day per account", detail: "try again later" }, { status: 429 })) as typeof fetch;
    render(<BountyForm login="ada" payoutSet fetcher={fetcher} recipientKey={projectKey} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: /encrypt and send/i }));
    expect(await screen.findByText("At most 3 reports a day per account: try again later.", {}, { timeout: 20000 })).toBeInTheDocument();
    expect(screen.getByLabelText(/^title$/i)).toHaveValue("Checkpoint accepted with one signature");
  }, 30000);
});

function fill() {
  const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  type(/^title$/i, "Checkpoint accepted with one signature");
  fireEvent.change(screen.getByLabelText(/^component$/i), { target: { value: "Checkpoints" } });
  fireEvent.change(screen.getByLabelText(/claimed severity/i), { target: { value: "High" } });
  type(/tested tag or commit/i, "v5.7.0");
  type(/root cause, file:line/i, "src/quantic/checkpoint.rs:88");
  type(/root cause, in one sentence/i, "The signature count ignores duplicate signers.");
  type(/what is wrong/i, "A node accepts a checkpoint that carries one signature twice.");
  type(/^reproduction$/i, "cargo test checkpoint_single_signature");
  type(/output you got/i, "test checkpoint_single_signature ... ok");
  fireEvent.click(screen.getByLabelText(/^yes$/i));
  type(/name or handle/i, "Ada");
  fireEvent.click(screen.getByLabelText(/i followed the rules for testing/i));
  fireEvent.click(screen.getByLabelText(/i will not publish/i));
}

describe("from the form to the Worker, and only the season key opens it", () => {
  let testKey: { publicKey: string; privateKey: string; keyId: string };
  beforeAll(async () => {
    // Dated before the fixed clock of these tests: a key made "today" would be from its future.
    const date = new Date(BEFORE - 86_400_000);
    const made = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "test@example.invalid" }], date, format: "armored" });
    const parsed = await openpgp.readKey({ armoredKey: made.publicKey });
    testKey = { publicKey: made.publicKey, privateKey: made.privateKey, keyId: (await parsed.getEncryptionKey()).getKeyID().toHex() };
  });

  const ADMIN = "an admin token for the page tests";

  async function worker() {
    const db = new MemoryDB();
    const store = new Map<string, string>();
    const config: Config = {
      secret: "e2e secret that is long enough to sign with",
      difficulty: 8,
      maxBytes: 262144,
      perIpHour: 50,
      dailyCap: 100,
      keyIds: [testKey.keyId],
      from: "alertas@zoka.network",
      to: "zokanetwork@proton.me",
      kv: { get: async (k) => store.get(k) ?? null, put: async (k, v) => void store.set(k, v) },
      db,
      send: async () => {},
      now: () => Date.now(),
      github: {
        clientId: "id",
        clientSecret: "secret",
        redirectUri: "https://zoka.network/api/bounty/callback",
        fetch: (async (input: RequestInfo | URL) =>
          String(input).includes("access_token")
            ? Response.json({ access_token: "t" })
            : Response.json({ id: 77, login: "ada", created_at: "2019-01-01T00:00:00Z" })) as typeof fetch,
      },
      allowedOrigins: ["https://zoka.network"],
      season: { opens: Date.now() - 1000, closes: Date.now() + 86_400_000, closed: false },
      minAccountAgeDays: 180,
      perAccountDay: 3,
      maxOpen: 10,
      adminTokenSha256: toHex(await sha256(ADMIN)),
      mainnetHeight: async () => null,
      payoutDeadlineHeight: 20000,
    };
    const login = await handle(new Request("https://zoka.network/api/bounty/login"), config);
    const state = new URL(login.headers.get("Location")!).searchParams.get("state")!;
    const back = await handle(
      new Request(`https://zoka.network/api/bounty/callback?code=c&state=${state}`, { headers: { Cookie: `zb_state=${state}` } }),
      config,
    );
    // jsdom's Headers has no getSetCookie: the cookies come joined by commas, and none of ours has one.
    const cookie = (back.headers.get("Set-Cookie") ?? "").split(/,\s*(?=zb_)/).find((c) => c.startsWith("zb_session="))!.split(";")[0];
    const bodies: string[] = [];
    // What the browser adds by itself: the Origin of the page and the session cookie.
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.body) bodies.push(String(init.body));
      const headers = new Headers(init?.headers);
      headers.set("Cookie", cookie);
      if (init?.method === "POST") headers.set("Origin", "https://zoka.network");
      return handle(new Request(new URL(String(input), "https://zoka.network"), { ...init, headers }), config);
    }) as typeof fetch;
    return { config, db, fetcher, bodies };
  }

  const decrypt = async (armored: string) => {
    const decryptionKeys = await openpgp.readPrivateKey({ armoredKey: testKey.privateKey });
    const { data } = await openpgp.decrypt({ message: await openpgp.readMessage({ armoredMessage: armored }), decryptionKeys, format: "binary" });
    return new TextDecoder().decode(data as Uint8Array);
  };

  it("sends the report and the payout address encrypted, with only the metadata in the clear", async () => {
    const { db, fetcher, bodies } = await worker();
    render(<BountyAccount formOpen status="open" recipientKey={testKey.publicKey} fetcher={fetcher} />);
    await screen.findByText("@ada");
    fill();
    const [, formPayout] = screen.getAllByLabelText(/mainnet address for rewards/i);
    fireEvent.change(formPayout, { target: { value: ADDRESS } });
    fireEvent.click(screen.getByRole("button", { name: /encrypt and send/i }));

    expect(await screen.findByText("Report received", {}, { timeout: 20000 })).toBeInTheDocument();
    const id = (await screen.findByRole("heading", { name: /^ZB-/ })).textContent ?? "";
    expect(id).toMatch(/^ZB-[0-9A-Z]{6}$/);

    const sent = JSON.parse(bodies.find((b) => b.includes('"meta"'))!);
    expect(sent.meta).toEqual({ component: "Checkpoints", severity: "High", tag: "v5.7.0", ran: true });
    for (const typed of ["Checkpoint accepted", "duplicate signers", "cargo test", "Ada", ADDRESS]) expect(JSON.stringify(sent)).not.toContain(typed);

    const stored = await db.getReport(id);
    expect(stored).toMatchObject({ githubId: 77, component: "Checkpoints", severity: "High", tag: "v5.7.0", ran: true, status: "received" });
    const text = await decrypt(stored!.message);
    expect(text.startsWith(`${SEASON2_HEADER}\n`)).toBe(true);
    expect(parseReport(text)).toMatchObject({
      Title: "Checkpoint accepted with one signature",
      "Root cause at": "src/quantic/checkpoint.rs:88",
      Reproduction: "cargo test checkpoint_single_signature",
      Credit: "Ada",
      "GitHub account": "ada",
    });
    expect(await decrypt((await db.getAccount(77))!.payout!)).toBe(ADDRESS);

    // The account page reloads: the report is listed, the payout field is gone.
    const row = await screen.findByRole("row", { name: new RegExp(id) });
    expect(row).toHaveTextContent("Received");
    expect(screen.queryAllByLabelText(/mainnet address for rewards/i)).toHaveLength(0);
  }, 40000);

  it("saves the payout address from the account page, once", async () => {
    const { db, fetcher } = await worker();
    render(<BountyAccount formOpen={false} status="closed" recipientKey={testKey.publicKey} fetcher={fetcher} />);
    const field = await screen.findByLabelText(/mainnet address for rewards/i);
    fireEvent.change(field, { target: { value: ADDRESS } });
    fireEvent.click(screen.getByRole("button", { name: /encrypt and save the address/i }));
    expect(await screen.findByText("Confirm that it is your address: it cannot be changed.")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/this is my address/i));
    fireEvent.click(screen.getByRole("button", { name: /encrypt and save the address/i }));
    expect(await screen.findByText(/^Given .* UTC\. It cannot be changed\.$/, {}, { timeout: 10000 })).toBeInTheDocument();
    expect(await decrypt((await db.getAccount(77))!.payout!)).toBe(ADDRESS);
    expect(screen.getByText("Season 2 is closed: it takes no new reports.")).toBeInTheDocument();
  }, 20000);
});

describe("the Season 1 claim", () => {
  const API = "https://api.test/rewards";
  const CODE = "ZC-7K2M-9QXA-4H8T";
  const base = { ref: "S1-07", amount: "1,750", ahead: 0, to: null, txid: null, height: null };
  const TXID = "ab".repeat(32);

  /** The rewards service, as rewards/rewards.py answers. */
  function service(state = "open") {
    const calls: { route: string; body: Record<string, string> }[] = [];
    const now = { state, closes: 20000, payment: { ...base, status: "open" } as Record<string, unknown>, refuse: null as null | [number, object], down: false };
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (now.down) throw new TypeError("offline");
      const route = String(input).replace(API, "");
      if (route === "/status") return Response.json({ state: now.state, height: 5100, opens_at: 5000, closes_at: now.closes });
      const body = JSON.parse(String(init?.body));
      calls.push({ route, body });
      if (now.refuse) return Response.json(now.refuse[1], { status: now.refuse[0] });
      if (route === "/claim") now.payment = { ...base, status: "queued", ahead: 2, to: "ZQ3cbjBp…vroH3" };
      return Response.json(now.payment.status === "open" ? { ...now.payment, short_address: ADDRESS } : now.payment);
    }) as typeof fetch;
    return { now, calls, fetcher };
  }
  const fill = async (code: string, address = ADDRESS) => {
    await waitFor(() => expect(screen.getByLabelText(/claim code/i)).toBeEnabled());
    fireEvent.change(screen.getByLabelText(/claim code/i), { target: { value: code } });
    fireEvent.change(screen.getByLabelText(/your mainnet address/i), { target: { value: address } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  };

  it("shows the amount and the address, pays on confirmation and follows the payment", async () => {
    const { now, calls, fetcher } = service();
    render(<ClaimForm live api={API} fetcher={fetcher} followMs={20} />);
    await fill(CODE.toLowerCase().replace(/-/g, " "));
    expect(await screen.findByRole("heading", { name: "1,750 ZOKA" })).toBeInTheDocument();
    expect(screen.getByText(ADDRESS)).toBeInTheDocument();
    expect(calls).toEqual([{ route: "/check", body: { code: CODE, address: ADDRESS } }]);
    fireEvent.click(screen.getByRole("button", { name: "Claim 1,750 ZOKA" }));
    expect(await screen.findByText(/in line, with 2 before it/)).toBeInTheDocument();
    expect(calls.filter((c) => c.route === "/claim")).toEqual([{ route: "/claim", body: { code: CODE, address: ADDRESS } }]);
    now.payment = { ...base, status: "sent", to: "ZQ3cbjBp…vroH3", txid: TXID, height: 5102 };
    expect(await screen.findByText(/In mainnet block 5,102/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /see it in the explorer/i })).toHaveAttribute("href", `https://explorer.zoka.network/tx/${TXID}?block=5102`);
    // A failed look changes nothing.
    now.down = true;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(screen.getByText(/In mainnet block 5,102/)).toBeInTheDocument();
    now.down = false;
    now.payment = { ...now.payment, status: "paid" };
    expect(await screen.findByText("Paid")).toBeInTheDocument();
    const looks = calls.length;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(calls).toHaveLength(looks);
    expect(calls.filter((c) => c.route === "/claim")).toHaveLength(1);
  });

  it("shows the payment of a code already used, without claiming again", async () => {
    const { now, calls, fetcher } = service();
    now.payment = { ...base, status: "paid", to: "ZQ3cbjBp…vroH3", txid: TXID, height: 5102 };
    render(<ClaimForm live api={API} fetcher={fetcher} />);
    await fill(CODE, "");
    expect(await screen.findByText("Paid")).toBeInTheDocument();
    expect(calls.map((c) => c.route)).toEqual(["/check"]);
  });

  it("says what is wrong next to its field, and keeps what was typed", async () => {
    const { now, calls, fetcher } = service();
    render(<ClaimForm live api={API} fetcher={fetcher} />);
    await fill("not a code");
    expect(await screen.findByText("A claim code looks like ZC-XXXX-XXXX-XXXX.")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    now.refuse = [404, { error: "This claim code is not valid. Check it and try again.", field: "code" }];
    await fill(CODE);
    expect(await screen.findByText("This claim code is not valid. Check it and try again.")).toBeInTheDocument();
    now.refuse = [400, { error: "That is an exchange deposit address. Use the address of your own wallet.", field: "address" }];
    await fill(CODE);
    expect(await screen.findByText(/exchange deposit address/)).toBeInTheDocument();
    expect(screen.getByLabelText(/your mainnet address/i)).toHaveValue(ADDRESS);
    now.down = true;
    await fill(CODE);
    expect(await screen.findByText(/Your code is still good/)).toBeInTheDocument();
  });

  it("lets a lost answer be tried again with the same code", async () => {
    const { now, fetcher } = service();
    render(<ClaimForm live api={API} fetcher={fetcher} />);
    await fill(CODE);
    const claim = await screen.findByRole("button", { name: "Claim 1,750 ZOKA" });
    now.down = true;
    fireEvent.click(claim);
    expect(await screen.findByText(/Your code is still good/)).toBeInTheDocument();
    now.down = false;
    fireEvent.click(claim);
    expect(await screen.findByText("Claim accepted")).toBeInTheDocument();
  });

  it("is disabled outside its window, except to see a payment once claims are closed", async () => {
    for (const [state, text] of [["before", /open at mainnet block 5,000/], ["paused", /paused for a moment/], ["odd", /cannot be reached/]] as const) {
      const { fetcher } = service(state);
      const { unmount } = render(<ClaimForm live api={API} fetcher={fetcher} />);
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
      expect(screen.getByLabelText(/claim code/i)).toBeDisabled();
      unmount();
    }
    const { now, fetcher } = service("closed");
    now.closes = 25000;
    render(<ClaimForm live api={API} fetcher={fetcher} />);
    expect(await screen.findByRole("button", { name: "See my payment" })).toBeEnabled();
    expect(screen.getByText(/Claims closed at mainnet block 25,000/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/your mainnet address/i)).not.toBeInTheDocument();
  });

  it("opens by itself on the page left waiting, and then stops asking", async () => {
    const { now, fetcher } = service("before");
    const asked = vi.fn(fetcher);
    render(<ClaimForm live api={API} fetcher={asked as typeof fetch} waitMs={20} />);
    expect(await screen.findByText(/The chain is at block 5,100 now; this form opens by itself/)).toBeInTheDocument();
    now.down = true;
    expect(await screen.findByText(/cannot be reached/)).toBeInTheDocument();
    now.down = false;
    now.state = "open";
    await waitFor(() => expect(screen.getByLabelText(/claim code/i)).toBeEnabled());
    const looks = asked.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(asked).toHaveBeenCalledTimes(looks);
  });

  it("says so when payments take longer than usual", async () => {
    const { now, fetcher } = service();
    now.payment = { ...base, status: "queued", ahead: 3, to: "ZQ3cbjBp…vroH3", delayed: true };
    render(<ClaimForm live api={API} fetcher={fetcher} followMs={20} />);
    await fill(CODE, "");
    expect(await screen.findByText(/taking longer than usual/)).toBeInTheDocument();
    now.payment = { ...now.payment, delayed: false };
    await waitFor(() => expect(screen.queryByText(/taking longer than usual/)).not.toBeInTheDocument());
  });

  it("asks nothing before the mainnet, on the page as it is published", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    window.history.replaceState(null, "", "/#bounty/claim");
    render(<Index />);
    const dialog = await screen.findByRole("dialog", { name: /break it before anyone else does/i });
    const section = within(dialog).getByRole("heading", { name: "Claim your reward." }).parentElement!;
    expect(section).toHaveTextContent("Claims open at mainnet block 5,000");
    expect(section).toHaveTextContent("Claims close at mainnet block 20,000");
    expect(within(section).getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes("/rewards"))).toHaveLength(0);
    vi.unstubAllGlobals();
  });

  it("has the same window as the service", () => {
    const service = readFileSync(path.join(root, "rewards/rewards.py"), "utf8").replace(/_(?=\d)/g, "");
    expect(service).toMatch(new RegExp(`opens_at: int = ${CLAIM_OPENS_BLOCK}\\b`));
    expect(service).toMatch(new RegExp(`closes_at: int = ${PAYOUT_DEADLINE_BLOCK}\\b`));
  });
});
