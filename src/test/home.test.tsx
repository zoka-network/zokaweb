import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Index from "@/pages/Index";
import { docsGuideIds } from "@/components/zoka/DocsSection";
import { WALLET_DOWNLOAD, WEB_WALLET_URL } from "@/components/zoka/links";

vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));
beforeEach(() => window.history.replaceState(null, "", "/"));
afterEach(cleanup);

const sections = ["about", "tech", "mainnet", "download", "explorer", "docs", "github", "bounty"];

/** Opens Docs on one of its pages, as a link to #docs/<id> does. */
const openDocs = (id: string) => {
  window.history.replaceState(null, "", `/#docs/${id}`);
  render(<Index />);
  return screen.getByRole("dialog");
};

describe("the home", () => {
  it("tells privacy first, then the three post-quantum chapters, in order", () => {
    render(<Index />);
    const titles = ["Private Payments by Default", "Private Spending Without ECDSA", "Post-Quantum Encryption for Transactions", "Secure Network and Node Identity"];
    titles.forEach((name, i) => {
      const heading = screen.getByRole("heading", { level: 2, name });
      const chapter = heading.closest("section")!;
      expect(within(chapter).getByText(`${i + 1} / 4`)).toBeInTheDocument();
      expect(within(chapter).getByText(i === 0 ? "Privacy by default" : "Post-quantum technology")).toBeInTheDocument();
      expect(within(chapter).getByRole("link", { name: "How it works →" })).toHaveAttribute("href", "#tech");
    });
    // The privacy chapter says what is hidden, and what is not.
    const hidden = within(screen.getByRole("list", { name: "Hidden on the chain" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(hidden).toEqual(["Recipient", "Amount", "Memo", "Spent note"]);
    expect(screen.getByText(/Fees, timing and size stay public/)).toBeInTheDocument();
    const proof = within(screen.getByRole("list", { name: "Proof system" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(proof).toEqual(["STARKs", "Plonky3", "Poseidon2", "FRI"]);
    expect(within(screen.getByRole("list", { name: "X-Wing combines" })).getByText("ML-KEM-768")).toBeInTheDocument();
    const network = within(screen.getByRole("list", { name: "Network layers" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(network).toEqual(["ML-DSA-65Node Identity", "QUIC / irohX25519MLKEM768", "TorOptional"]);
  });

  it("keeps the home for the technology: no roadmap or tokenomics on it", () => {
    render(<Index />);
    expect(screen.queryByRole("heading", { name: "Roadmap" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    // The main menu stays Tech, Download and Docs.
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).queryByText("Roadmap")).toBeNull();
    expect(within(nav).queryByText("Tokenomics")).toBeNull();
  });

  it("shows the roadmap in Docs, each step in its year, and marks what was done ahead of schedule", () => {
    const docs = openDocs("roadmap");
    expect(within(docs).getByRole("heading", { level: 3, name: "Roadmap" })).toBeInTheDocument();
    expect(within(docs).getByText("Project · Zoka Quantic")).toBeInTheDocument();
    const roadmap = within(docs).getByRole("list", { name: "Roadmap" });
    const years = within(roadmap).getAllByRole("heading", { level: 4 }).map((h) => h.textContent);
    expect(years).toEqual(["2026", "2027", "2028"]);
    expect(within(roadmap).getByText("Zoka Quantic Mainnet")).toBeInTheDocument();
    expect(within(roadmap).getByText("Target: Q1 2027")).toBeInTheDocument();
    expect(within(roadmap).getByText("Team checkpoints retired as the network grows")).toBeInTheDocument();
    expect(within(roadmap).getByText(/An iOS wallet as adoption grows/)).toBeInTheDocument();
    const stage = (year: string) => within(roadmap).getByRole("heading", { level: 4, name: year }).closest("li")!;
    // The official pool and the bug bounty stay in 2027, where they were planned, marked done early.
    const early = within(roadmap).getAllByText("Done, ahead of schedule");
    expect(early).toHaveLength(2);
    for (const mark of early) expect(stage("2027")).toContainElement(mark);
    expect(early[0].closest("li")).toHaveTextContent(/^Mining pools: the official pool, without custody/);
    expect(early[0].closest("li")).toHaveTextContent(/since 18 December 2026, at testnet-pool\.zoka\.network/);
    expect(early[1].closest("li")).toHaveTextContent(/^A bug bounty: the network reviewed by its team and its users/);
    expect(early[1].closest("li")).toHaveTextContent(/20 winners, 28 findings and 35,750 ZOKA in rewards\. Season 2 takes reports from 20 to 27 January 2027/);
    // What the pool does not do yet stays pending, in its year.
    expect(within(stage("2027")).getByText("A pool tab in ZSilent, and support for Monero pool software").closest("li")).not.toHaveTextContent("ahead of schedule");
    expect(within(stage("2028")).getByText(/Decentralized shared mining in the style of P2Pool/).closest("li")).not.toHaveTextContent("ahead of schedule");
    // The mainnet's quarter is the only target, and nothing waits for an outside review.
    const text = docs.textContent ?? "";
    expect(text).not.toMatch(/February|Q4 2027/);
    expect(text).not.toMatch(/external review|audit/i);
  });

  it("guides miners to the official pool, and points the XMRig guide to it", () => {
    const docs = openDocs("pool");
    expect(within(docs).getByRole("heading", { level: 3, name: "Mine with the pool" })).toBeInTheDocument();
    const text = docs.textContent ?? "";
    expect(text).toContain("stratum.testnet.pool.zoka.network:3333");
    expect(text).toMatch(/-u zqtest2… --rig-id/);
    expect(text).toMatch(/no minimum while you mine\. If you stop, you are paid first, from 0\.1 ZKA up/);
    expect(text).toMatch(/spendable after 60 blocks/);
    expect(text).toMatch(/fee on the testnet is 0%/);
    for (const link of within(docs).getAllByRole("link", { name: "Connect page" })) {
      expect(link).toHaveAttribute("href", "https://testnet-pool.zoka.network/connect");
    }
    cleanup();
    const stratum = openDocs("stratum");
    expect(within(stratum).getByRole("link", { name: "the official pool" })).toHaveAttribute("href", "#docs/pool");
  });

  it("dates the mainnet by its quarter in Technology, and says who signs checkpoints", () => {
    window.history.replaceState(null, "", "/#tech");
    render(<Index />);
    const tech = screen.getByRole("dialog");
    const text = tech.textContent ?? "";
    expect(text).toMatch(/launching in the first quarter of 2027/);
    expect(text).not.toMatch(/February|Q4 2027/);
    expect(within(tech).getByText("Hybrid signatures · Ed25519 + ML-DSA-65")).toBeInTheDocument();
    expect(text).toMatch(/two of the three authority keys/);
    expect(text).toMatch(/four of six/);
    expect(text).toMatch(/optional Tor mode/i);
    expect(text).not.toMatch(/external review|not audited/i);
  });

  it("splits the 23,000,000 ZKA in Docs exactly as the node issues them", () => {
    const docs = openDocs("tokenomics");
    expect(within(docs).getByRole("heading", { level: 3, name: "Tokenomics" })).toBeInTheDocument();
    const rows = within(within(docs).getByRole("table", { name: /are issued/ })).getAllByRole("row").slice(1);
    const parts = rows.map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent));
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "Premine, the project's treasury",
      "Mining at 12 ZKA per block",
      "Mining at 6 ZKA per block",
    ]);
    // 5M premine in block 1, 1,051,200 blocks of 12 ZKA, 897,600 blocks of 6 ZKA (ledger.rs).
    expect(parts.map((cells) => cells[0])).toEqual(["5,000,000 ZKA", "12,614,400 ZKA", "5,385,600 ZKA"]);
    expect(5_000_000 + 1_051_200 * 12 + 897_600 * 6).toBe(23_000_000);
    expect(parts.map((cells) => cells[1])).toEqual(["21.7%", "54.8%", "23.4%"]);
    // Every part of the bar has a name a screen reader can read.
    const segments = within(within(docs).getByRole("group", { name: /Supply split/ })).getAllByRole("img");
    expect(segments.map((seg) => seg.getAttribute("aria-label"))).toEqual([
      "Premine, the project's treasury: 5,000,000 ZKA, 21.7%",
      "Mining at 12 ZKA per block: 12,614,400 ZKA, 54.8%",
      "Mining at 6 ZKA per block: 5,385,600 ZKA, 23.4%",
    ]);
    expect(within(docs).getByText(/The mainnet keeps these rules/)).toBeInTheDocument();
  });

  it("shows how the premine is used, and that anyone can read the treasury", () => {
    const docs = openDocs("tokenomics");
    const table = within(docs).getByRole("table", { name: /treasury are used/ });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "Development",
      "Liquidity",
      "Community",
    ]);
    const amounts = rows.map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent));
    expect(amounts.map((cells) => cells[0])).toEqual(["2,500,000 ZKA", "1,500,000 ZKA", "1,000,000 ZKA"]);
    expect(amounts.map((cells) => cells[1])).toEqual(["50%", "30%", "20%"]);
    // 500,000 at launch and 24 steps of 83,333.33 add up to Development's share.
    expect(500_000 + 24 * 83_333.33).toBeCloseTo(2_500_000, -1);
    expect(within(docs).getByText(/publish their full view keys/)).toBeInTheDocument();
  });

  it("links straight to Roadmap and Tokenomics from the footer and from Docs", () => {
    render(<Index />);
    const map = screen.getByRole("navigation", { name: "Site map" });
    expect(within(map).getByRole("link", { name: "Roadmap" })).toHaveAttribute("href", "#docs/roadmap");
    expect(within(map).getByRole("link", { name: "Tokenomics" })).toHaveAttribute("href", "#docs/tokenomics");
    cleanup();
    const docs = openDocs("faucet");
    const guides = within(docs).getByRole("navigation", { name: "Documentation guides" });
    expect(within(guides).getByText("Project")).toBeInTheDocument();
    expect(within(guides).getByRole("link", { name: /^Roadmap/ })).toHaveAttribute("href", "#docs/roadmap");
    expect(within(guides).getByRole("link", { name: /^Tokenomics/ })).toHaveAttribute("href", "#docs/tokenomics");
  });

  it("ends with a card to start, and keeps the hero's own links", () => {
    render(<Index />);
    const card = screen.getByRole("heading", { level: 2, name: "Start with Zoka Quantic." }).closest("section")!;
    expect(within(card).getByRole("link", { name: "Download ZSilent" })).toHaveAttribute("href", WALLET_DOWNLOAD);
    expect(within(card).getByRole("link", { name: "Web wallet" })).toHaveAttribute("href", WEB_WALLET_URL);
    expect(within(card).getByRole("link", { name: "Read the docs" })).toHaveAttribute("href", "#docs");
    expect(screen.getByRole("link", { name: "Download ZSilent for Windows" })).toHaveAttribute("href", WALLET_DOWNLOAD);
  });

  it("maps the whole site in the footer, every link going somewhere real", () => {
    render(<Index />);
    const map = screen.getByRole("navigation", { name: "Site map" });
    const links = within(map).getAllByRole("link");
    expect(links.length).toBeGreaterThanOrEqual(20);
    for (const link of links) {
      const href = link.getAttribute("href")!;
      if (href.startsWith("#")) {
        const [section, topic] = href.slice(1).split("/");
        expect(sections, href).toContain(section);
        if (topic) expect(docsGuideIds, href).toContain(topic);
        expect(link).not.toHaveAttribute("target");
      } else if (href === "/privacy") {
        // A page of this site (src/App.tsx routes), opened in the same tab.
        expect(link).not.toHaveAttribute("target");
      } else {
        expect(href, link.textContent ?? "").toMatch(/^(https:\/\/|\/ZOKA_Quantic_)/);
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
      }
    }
    for (const title of ["Ecosystem", "Get started", "Learn", "Build"]) {
      expect(within(map).getByRole("heading", { name: title })).toBeInTheDocument();
    }
  });

  it("opens the mainnet window with its frozen parameters, and no mainnet download before launch", () => {
    window.history.replaceState(null, "", "/#mainnet");
    render(<Index />);
    const dialog = screen.getByRole("dialog", { name: /written down before block 1/i });
    const glance = within(within(dialog).getByRole("list", { name: "The mainnet at a glance" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(glance).toEqual(["CoinZOKA", "Supply23,000,000", "Block120 s", "AddressZQ… · 63", "Payments16 / block", "Checkpoints2 of 3 → 4 of 6"]);
    const table = within(dialog).getByRole("table");
    for (const value of ["zoka-quantic-mainnet", "ZQKEY…", "zqview2…", "127.0.0.1:9240", "api.zoka.network"]) {
      expect(within(table).getAllByText(value, { exact: false }).length).toBeGreaterThan(0);
    }
    expect(within(table).getByRole("rowheader", { name: "Difficulty" }).closest("tr")).toHaveTextContent(/starts at 16 bits, half-life 30 minutes/);
    // T1: the mainnet's proof is version 5, and its full view key sees every spend.
    expect(within(table).getByRole("rowheader", { name: "Proof" }).closest("tr")).toHaveTextContent(/Version 5 from block 1/);
    expect(within(table).getByRole("rowheader", { name: "View keys" }).closest("tr")).toHaveTextContent(/sees every spend/);
    // The premine and the checkpoints, said plainly.
    const treasury = within(within(dialog).getByRole("list", { name: "The treasury" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(treasury.map((text) => text?.split(" ZOKA")[0])).toEqual(["Development2,500,000", "Liquidity1,500,000", "Community1,000,000"]);
    expect(dialog).toHaveTextContent(/four of six/);
    expect(dialog).toHaveTextContent(/the team's checkpoints are retired/);
    // Six apps and services, every one "At launch", and nothing links to a mainnet download yet.
    expect(within(dialog).getAllByText("At launch")).toHaveLength(6);
    // The mainnet's own names, apart from the testnet's: named, not linked.
    for (const host of ["app.zoka.network", "explorer.zoka.network"]) expect(within(dialog).getByText(host)).toBeInTheDocument();
    // The mainnet pool, named with its Stratum (4444: the testnet pool keeps 3333 on the same server).
    expect(dialog).toHaveTextContent(/pool\.zoka\.network/);
    expect(within(dialog).getByText("stratum.pool.zoka.network:4444")).toBeInTheDocument();
    for (const link of within(dialog).getAllByRole("link")) {
      const href = link.getAttribute("href")!;
      if (href.startsWith("#")) {
        const [section, topic] = href.slice(1).split("/");
        expect(sections, href).toContain(section);
        // #docs/papers scrolls Docs to the papers and #tech/cryptography Tech to its table; every other topic is a page.
        if (section === "tech" && topic) expect(topic, href).toBe("cryptography");
        else if (topic && topic !== "papers") expect(docsGuideIds, href).toContain(topic);
      } else {
        expect(href).toMatch(/^(https:\/\/github\.com\/zoka-network\/zokanetwork\/blob\/main\/docs\/|\/ZOKA_Quantic_Whitepaper\.pdf$)/);
      }
    }
    // How to verify, with the release key the site already publishes.
    expect(dialog).toHaveTextContent("zoka release verify SHA256SUMS.txt");
    expect(dialog).toHaveTextContent("61c2afa5 67d79ad5 c43a89c5 82656f55 ffc888a5 4ac06ddc 8445dece 63ed5c99");
    // Only the quarter, and nothing waits for an outside review.
    const text = dialog.textContent ?? "";
    expect(text).toMatch(/Coming soon · Q1 2027/);
    expect(text).not.toMatch(/February|Q4 2027/);
    expect(text).not.toMatch(/external review|audit/i);
    // No countdown and no opening date until the date is announced.
    expect(within(dialog).queryByRole("timer")).toBeNull();
    expect(text).not.toMatch(/\bUTC\b|Opens /);
  });

  it("links the mainnet window from the hero, Download, Tech and the site map", () => {
    render(<Index />);
    expect(screen.getByRole("link", { name: "Mainnet coming soon" })).toHaveAttribute("href", "#mainnet");
    const map = screen.getByRole("navigation", { name: "Site map" });
    expect(within(map).getByRole("link", { name: "Mainnet" })).toHaveAttribute("href", "#mainnet");
    cleanup();
    window.history.replaceState(null, "", "/#download");
    render(<Index />);
    expect(within(screen.getByRole("dialog")).getByRole("link", { name: /Mainnet coming soon/ })).toHaveAttribute("href", "#mainnet");
    cleanup();
    window.history.replaceState(null, "", "/#tech");
    render(<Index />);
    expect(within(screen.getByRole("dialog")).getByRole("link", { name: /Its parameters, frozen/ })).toHaveAttribute("href", "#mainnet");
  });

  it("keeps the GitHub, X and Discord icons at the bottom", () => {
    render(<Index />);
    const footer = screen.getByRole("contentinfo");
    const icons = [...footer.querySelectorAll<HTMLAnchorElement>("a.quantic-social")].map((a) => [a.getAttribute("aria-label"), a.getAttribute("href")]);
    expect(icons).toEqual([
      ["GitHub", "https://github.com/zoka-network"],
      ["X / Twitter", "https://x.com/zokanetwork"],
      ["Discord", "https://discord.gg/uZRPcNb3m7"],
    ]);
  });
});
