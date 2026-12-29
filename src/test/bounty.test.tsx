import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as openpgp from "openpgp";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Index from "@/pages/Index";
import BountyForm from "@/components/zoka/bounty/BountyForm";
import { KEY_ENCRYPTION_ID, KEY_FINGERPRINT, SEASON, YEARLY_CAP, rewards } from "@/components/zoka/bounty/program";
import { emptyReport, formatFingerprint, projectKey, reportText, validPayout, validate } from "@/components/zoka/bounty/report";

// jsdom puts its own Uint8Array on the global object, while TextEncoder and
// OpenPGP.js make Node's; `instanceof` fails across the two. Browsers have one.
vi.hoisted(() => {
  globalThis.Uint8Array = Object.getPrototypeOf(Buffer.prototype).constructor;
});

vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));

beforeEach(() => window.history.replaceState(null, "", "/"));
afterEach(cleanup);

const root = path.resolve(__dirname, "../..");

describe("bug bounty section", () => {
  it("opens at #bounty with the rewards of SECURITY.md", async () => {
    window.history.replaceState(null, "", "/#bounty");
    render(<Index />);
    const dialog = await screen.findByRole("dialog", { name: /break it before anyone else does/i });
    const table = within(dialog).getByRole("table", { name: /bug bounty rewards/i });
    const rows = within(table).getAllByRole("row").slice(1).map((row) => row.textContent);
    expect(rows[0]).toMatch(/^Critical50,000 ZOKA/);
    expect(rows[1]).toMatch(/^High15,000 ZOKA/);
    expect(rows[2]).toMatch(/^Medium3,000 ZOKA/);
    expect(rows[3]).toMatch(/^Low500 ZOKA/);
    expect(dialog).toHaveTextContent("No rewards paid yet.");
    expect(dialog).toHaveTextContent("200,000 ZOKA in total, 20% of the Community wallet's 1,000,000");
    expect(within(dialog).getByRole("link", { name: /the same rules on github/i })).toHaveAttribute(
      "href",
      "https://github.com/zoka-network/zokanetwork/blob/main/SECURITY.md",
    );
    expect(within(dialog).getAllByText(/temporarily paused/i).length).toBeGreaterThan(0);
    expect(within(dialog).queryByRole("button", { name: /encrypt and send the report/i })).not.toBeInTheDocument();
    expect(dialog).not.toHaveTextContent(/February|not audited/i);
  });

  it("is linked from the Ecosystem menu, the footer and the roadmap", async () => {
    render(<Index />);
    fireEvent.click(screen.getAllByRole("button", { name: /ecosystem/i })[0]);
    const menu = await screen.findByRole("navigation", { name: /ecosystem/i });
    const build = within(menu).getByRole("heading", { name: "Build" }).parentElement!;
    const item = within(build).getByRole("link", { name: /^Bug bounty/ });
    expect(item).toHaveAttribute("href", "#bounty");
    expect(item).not.toHaveAttribute("target");
    fireEvent.keyDown(document, { key: "Escape" });

    const footer = screen.getByRole("navigation", { name: "Site map" });
    expect(within(footer).getByRole("link", { name: "Bug bounty" })).toHaveAttribute("href", "#bounty");

    window.history.pushState(null, "", "/#docs/roadmap");
    fireEvent(window, new HashChangeEvent("hashchange"));
    const roadmap = await screen.findByRole("dialog");
    expect(within(roadmap).getByRole("link", { name: /rules, rewards and the report form/i })).toHaveAttribute("href", "#bounty");
  });

  it("says the same amounts as SECURITY.md in the node repository", () => {
    // ZOKA_NODE_REPO points at an up-to-date checkout of the node repository.
    const file = process.env.ZOKA_NODE_REPO ? path.join(process.env.ZOKA_NODE_REPO, "SECURITY.md") : "";
    if (!file || !existsSync(file)) {
      console.warn("Set ZOKA_NODE_REPO to compare with SECURITY.md: only the fixed amounts are checked.");
    } else {
      const policy = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
      for (const reward of rewards) expect(policy).toContain(`| ${reward.severity} | ${reward.amount} ZOKA |`);
      expect(policy).toContain(`at most\n  ${YEARLY_CAP} ZOKA in total`);
      expect(policy).toContain("We answer within 3 working days");
      expect(policy).toContain("at most 90 days after your\nreport");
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

describe("the report form", () => {
  it("checks the payout address: ZQ and 63 Base58 characters, or nothing", () => {
    const address = `ZQ${"3cbjBpALU9xEGTzXKJQsPq6NzmTAs3Pte1ZAkVGw62we6paBa7NbrGTPvroH3".slice(0, 61)}`;
    expect(address).toHaveLength(63);
    expect(validPayout(address)).toBe(true);
    expect(validPayout("")).toBe(true);
    expect(validPayout(address.slice(0, 62))).toBe(false);
    expect(validPayout(`zq${address.slice(2)}`)).toBe(false);
    expect(validPayout(`${address.slice(0, 62)}0`)).toBe(false);
    expect(validPayout(`zqtest2${address.slice(7)}`)).toBe(false);
  });

  it("asks for what is missing and sends nothing", async () => {
    const fetcher = vi.fn();
    render(<BountyForm fetcher={fetcher as unknown as typeof fetch} />);
    fireEvent.click(screen.getByRole("button", { name: /encrypt and send/i }));
    expect(await screen.findByText("Give the issue a short title.")).toBeInTheDocument();
    expect(screen.getByText("Describe the issue in a few sentences.")).toBeInTheDocument();
    expect(screen.getAllByText("Required.")).toHaveLength(2);
    expect(fetcher).not.toHaveBeenCalled();
    expect(validate({ ...emptyReport, credit: "anonymous" }).creditName).toBeUndefined();
  });

  it("writes the report with every field", () => {
    const text = reportText(
      { ...emptyReport, title: "A title", component: "Checkpoints", severity: "High", description: "Long enough description.", credit: "anonymous" },
      new Date(Date.UTC(2026, 11, 25)),
    );
    expect(text).toContain("Title: A title");
    expect(text).toContain("Component: Checkpoints");
    expect(text).toContain("Credit: anonymous");
    expect(text).toContain("== Description ==\nLong enough description.");
    expect(text).not.toContain("== Impact ==");
  });
});

describe("from the form to the mailbox", () => {
  let testKey: { publicKey: string; privateKey: string; keyId: string };
  beforeAll(async () => {
    const made = await openpgp.generateKey({ type: "curve25519", userIDs: [{ email: "test@example.invalid" }], format: "armored" });
    const parsed = await openpgp.readKey({ armoredKey: made.publicKey });
    testKey = { publicKey: made.publicKey, privateKey: made.privateKey, keyId: (await parsed.getEncryptionKey()).getKeyID().toHex() };
  });

  it("keeps the encrypted copy to mail by hand when the service fails", async () => {
    const fetcher = (async () => new Response("down", { status: 503 })) as typeof fetch;
    render(<BountyForm recipientKey={testKey.publicKey} fetcher={fetcher} />);
    fireEvent.change(screen.getByLabelText(/^title$/i), { target: { value: "Something wrong" } });
    fireEvent.change(screen.getByLabelText(/^component$/i), { target: { value: "Other" } });
    fireEvent.change(screen.getByLabelText(/severity, as you see it/i), { target: { value: "Not sure" } });
    fireEvent.change(screen.getByLabelText(/what is wrong/i), { target: { value: "A description that is long enough." } });
    fireEvent.click(screen.getByLabelText(/anonymous/i));
    fireEvent.click(screen.getByLabelText(/i followed the rules for testing/i));
    fireEvent.click(screen.getByLabelText(/i will not publish/i));
    fireEvent.click(screen.getByRole("button", { name: /encrypt and send/i }));
    const copy = await screen.findByRole("textbox", { name: /the encrypted report/i }, { timeout: 20000 });
    expect((copy as HTMLTextAreaElement).value).toMatch(/^-----BEGIN PGP MESSAGE-----/);
    expect(screen.getByRole("link", { name: "zokanetwork@proton.me" })).toHaveAttribute("href", expect.stringMatching(/^mailto:zokanetwork@proton\.me/));
  }, 30000);
});
