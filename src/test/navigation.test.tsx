import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Index from "@/pages/Index";
import { EXCHANGE_GUIDE, EXPLORER_URL, FAUCET_URL, POOL_URL, PUBLIC_API_URL, WALLET_DOWNLOAD, WEB_WALLET_URL, ZKAPRIV_DOWNLOAD } from "@/components/zoka/links";

vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));

beforeEach(() => window.history.replaceState(null, "", "/"));
afterEach(cleanup);

/** A column of the Ecosystem menu (desktop or phone), by its title. */
const column = (menu: HTMLElement, title: string) => within(menu).getByRole("heading", { name: title }).parentElement!;

const navigateHash = (hash: string) => {
  window.history.pushState(null, "", hash);
  fireEvent(window, new HashChangeEvent("hashchange"));
};

describe("section navigation", () => {
  it("opens an accessible dialog and restores focus when Escape closes it", async () => {
    render(<Index />);
    const downloads = screen.getByRole("button", { name: "Tech" });
    downloads.focus();
    fireEvent.click(downloads);

    const dialog = screen.getByRole("dialog", { name: /private by default. built to evolve/i });
    const close = within(dialog).getByRole("button", { name: "Close" });
    await waitFor(() => expect(close).toHaveFocus());
    fireEvent.keyDown(close, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(downloads).toHaveFocus());
  });

  it("closes a section with the visible close button", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: "Tech", hidden: false }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("hides collapsed mobile navigation from keyboard and accessibility navigation", () => {
    render(<Index />);
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    const menu = document.getElementById(toggle.getAttribute("aria-controls")!);
    expect(menu).toHaveAttribute("hidden");
    fireEvent.click(toggle);
    expect(menu).not.toHaveAttribute("hidden");
    fireEvent.click(within(menu!).getByRole("button", { name: "Tech" }));
    expect(menu).toHaveAttribute("hidden");
    expect(screen.getByRole("dialog")).toHaveAccessibleName(/private by default. built to evolve/i);
  });

  it("groups every Zoka site under Ecosystem, and closes it with Escape", async () => {
    render(<Index />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    const toggle = within(nav).getByRole("button", { name: "Ecosystem" });
    const panel = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("hidden");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(panel).not.toHaveAttribute("hidden");
    const menu = within(panel).getByRole("navigation", { name: "Ecosystem" });
    expect(within(menu).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Mainnet · Coming soon", "Testnet", "Build"]);
    // Before launch the Mainnet column names what opens on launch day, and every item opens the mainnet window.
    const soon = column(menu, "Mainnet · Coming soon");
    for (const host of ["app.zoka.network", "explorer.zoka.network", "pool.zoka.network"]) expect(soon).toHaveTextContent(host);
    expect(soon).not.toHaveTextContent("api.zoka.network");
    for (const link of within(soon).getAllByRole("link")) {
      expect(link).toHaveAttribute("href", "#mainnet");
      expect(link).not.toHaveAttribute("target");
    }
    expect(within(soon).getAllByRole("link").map((l) => l.querySelector(".eco-item-name")?.textContent)).toEqual(["Web wallet", "ZokaScan", "Mining pool", "Node API", "Exchange kit"]);
    const testnet = column(menu, "Testnet");
    const build = column(menu, "Build");
    const expected: [RegExp, string, HTMLElement][] = [
      [/^Web wallet/, WEB_WALLET_URL, testnet],
      [/^ZokaScan/, EXPLORER_URL, testnet],
      [/^Mining pool/, POOL_URL, testnet],
      [/^Faucet/, FAUCET_URL, testnet],
      [/^Public API/, PUBLIC_API_URL, build],
      [/^Integration kit/, EXCHANGE_GUIDE, build],
      [/^Whitepaper/, "/ZOKA_Quantic_Whitepaper.pdf", build],
      [/^Source code/, "https://github.com/zoka-network", build],
    ];
    for (const [name, href, where] of expected) {
      const link = within(where).getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    const bounty = within(build).getByRole("link", { name: /^Bug bounty/ });
    expect(bounty).toHaveAttribute("href", "#bounty");
    expect(bounty).not.toHaveAttribute("target");
    expect(within(testnet).getByRole("link", { name: /^Mining pool/ })).toHaveTextContent("testnet-pool.zoka.network");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(panel).toHaveAttribute("hidden");
    await waitFor(() => expect(toggle).toHaveFocus());
  });

  it("keeps the web wallet in Download and the faucet guide in Docs", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    const open = within(screen.getByRole("dialog")).getByRole("link", { name: "Open the web wallet" });
    expect(open).toHaveAttribute("href", WEB_WALLET_URL);
    expect(open).toHaveAttribute("rel", "noopener noreferrer");
    navigateHash("#docs/faucet");
    const dialog = await screen.findByRole("dialog", { name: /make the network your own/i });
    expect(within(dialog).getByRole("heading", { name: "Get test ZKA" })).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Open the faucet" })).toHaveAttribute("href", FAUCET_URL);
    navigateHash("#docs/web-wallet");
    expect(await within(await screen.findByRole("dialog")).findByRole("heading", { name: "Web wallet" })).toBeInTheDocument();
  });

  it("lists the same sites in the phone menu", () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const sheet = document.getElementById("mobile-navigation")!;
    const menu = within(sheet).getByRole("navigation", { name: "Ecosystem" });
    expect(within(column(menu, "Testnet")).getByRole("link", { name: /^Mining pool/ })).toHaveAttribute("href", POOL_URL);
    expect(within(column(menu, "Mainnet · Coming soon")).getByRole("link", { name: /^Mining pool/ })).toHaveAttribute("href", "#mainnet");
    fireEvent.click(within(column(menu, "Testnet")).getByRole("link", { name: /^Web wallet/ }));
    expect(sheet).toHaveAttribute("hidden");
  });

  it("sends the home CTAs to the wallet installer and the declared public explorer", () => {
    render(<Index />);
    expect(screen.getByRole("link", { name: "Download ZSilent for Windows" })).toHaveAttribute("href", WALLET_DOWNLOAD);
    expect(screen.getByRole("link", { name: "Download ZKAPriv for Android" })).toHaveAttribute("href", ZKAPRIV_DOWNLOAD);
    const pool = screen.getByRole("link", { name: /^Join the mining pool \(testnet/ });
    expect(pool).toHaveAttribute("href", POOL_URL);
    expect(pool).toHaveAttribute("target", "_blank");
    const explorer = screen.getByRole("link", { name: "Explore the network" });
    expect(explorer).toHaveAttribute("href", "https://zokascan.cc");
    expect(explorer).not.toHaveAccessibleDescription("ZokaScan is temporarily offline.");
  });

  it("keeps tutorials out of Download and opens the linked CLI guide inside Docs", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    let dialog = screen.getByRole("dialog");
    const link = within(dialog).getByRole("link", { name: /set up the cli miner/i });
    expect(link).toHaveAttribute("href", "#docs/cli-miner");
    expect(dialog.querySelector("pre")).toBeNull();
    navigateHash(link.getAttribute("href")!);
    dialog = await screen.findByRole("dialog", { name: /make the network your own/i });
    expect(within(dialog).getByRole("heading", { name: "Set up the CLI miner" })).toBeInTheDocument();
    expect(dialog.textContent).toContain("./zoka-miner.sh mine --threads 4");
    expect(within(dialog).getByRole("link", { name: /whitepaper.*protocol/i })).toHaveAttribute("href", "/ZOKA_Quantic_Whitepaper.pdf");
  });

  it("opens a shared guide URL and follows browser history changes", async () => {
    window.history.replaceState(null, "", "/#docs/stratum");
    render(<Index />);
    expect(screen.getByRole("heading", { name: "XMRig & Stratum" })).toBeInTheDocument();
    navigateHash("#download");
    expect(screen.getByRole("dialog", { name: "Your keys. Your silence." })).toBeInTheDocument();
    window.history.replaceState(null, "", "/#docs/stratum");
    fireEvent(window, new PopStateEvent("popstate"));
    expect(screen.getByRole("heading", { name: "XMRig & Stratum" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(window.location.hash).toBe("");
  });
});
