import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EcosystemMenu from "@/components/zoka/EcosystemMenu";
import Hero from "@/components/zoka/Hero";
import MainnetSection from "@/components/zoka/MainnetSection";
import {
  MAINNET_API_URL,
  MAINNET_EXPLORER_URL,
  MAINNET_NODE_VERSION,
  MAINNET_POOL_URL,
  MAINNET_WALLET_URL,
  MAINNET_ZKAPRIV_VERSION,
  MAINNET_ZSILENT_VERSION,
} from "@/components/zoka/links";

// The site as it is on launch day: the same components with MAINNET_LIVE on.
// The real value stays false until the release with the genesis is out.
const real = vi.hoisted(() => ({ live: false }));
vi.mock("@/components/zoka/network", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/zoka/network")>();
  real.live = actual.MAINNET_LIVE;
  return { ...actual, MAINNET_LIVE: true };
});
vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));

afterEach(cleanup);

describe("launch day (MAINNET_LIVE)", () => {
  it("is not switched on while a mainnet release version is missing", () => {
    const versions = [MAINNET_NODE_VERSION, MAINNET_ZSILENT_VERSION, MAINNET_ZKAPRIV_VERSION];
    expect(!real.live || versions.every((v) => /^\d+\.\d+\.\d+$/.test(v))).toBe(true);
  });

  it("puts a Mainnet column first in the Ecosystem menu, with the testnet next to it", () => {
    render(<EcosystemMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Ecosystem" }));
    const menu = screen.getByRole("navigation", { name: "Ecosystem" });
    const titles = within(menu).getAllByRole("heading").map((h) => h.textContent);
    expect(titles).toEqual(["Mainnet", "Testnet", "Build"]);

    const hrefs = within(menu).getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs.slice(0, 3)).toEqual([MAINNET_WALLET_URL, MAINNET_EXPLORER_URL, MAINNET_POOL_URL]);
    expect(hrefs).toContain("https://wallet.zoka.network");
    expect(hrefs).toContain("https://faucet.zoka.network");
    expect(hrefs).toContain(MAINNET_API_URL);
    expect(screen.getByText(/Quantic Mainnet live · testnet coins have no value/)).toBeInTheDocument();
  });

  it("says the mainnet is live in the hero and explores it", () => {
    render(<Hero active={false} />);
    expect(screen.getByText("Quantic Mainnet live")).toBeInTheDocument();
    expect(screen.queryByText("Mainnet coming soon")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /explore the network/i })).toHaveAttribute("href", MAINNET_EXPLORER_URL);
    expect(screen.getByRole("link", { name: /download zsilent/i }).getAttribute("href")).toMatch(
      /\/zsilent-core\/releases\/tag\/mainnet-v/,
    );
    expect(screen.getByRole("link", { name: /download zkapriv/i }).getAttribute("href")).toMatch(/\/zkapriv\/releases\/tag\/mainnet-v/);
    expect(screen.getByRole("link", { name: /join the mining pool \(mainnet/i })).toHaveAttribute("href", "https://pool.zoka.network");
  });

  it("turns every At launch card of the mainnet window into a link", () => {
    render(<MainnetSection />);
    expect(screen.queryByText("At launch")).not.toBeInTheDocument();
    const apps = screen.getByRole("heading", { name: "Apps and services." }).closest("section")!;
    const hrefs = within(apps).getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining([MAINNET_WALLET_URL, MAINNET_EXPLORER_URL, MAINNET_API_URL, MAINNET_POOL_URL]));
    expect(hrefs.filter((h) => h?.includes("/releases/tag/mainnet-v"))).toHaveLength(3);
  });
});
