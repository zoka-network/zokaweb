import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PoolFab from "@/components/zoka/PoolFab";
import Index from "@/pages/Index";
import { POOL_URL } from "@/components/zoka/links";

// jsdom plays no video, as in home.test.tsx.
vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));

afterEach(cleanup);

const css = readFileSync("src/components/zoka/pool-fab.css", "utf8");

describe("the floating mining pool button", () => {
  it("opens the testnet pool in a new tab, with a name for screen readers", () => {
    render(<PoolFab />);
    const link = screen.getByRole("link", { name: /mining pool/i });
    expect(link).toHaveAttribute("href", POOL_URL);
    expect(POOL_URL).toBe("https://testnet-pool.zoka.network");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("writes MINING POOL twice around the ring", () => {
    render(<PoolFab />);
    const text = screen.getByRole("link", { name: /mining pool/i }).querySelector("textPath");
    expect(text?.textContent).toBe("MINING POOL • MINING POOL • ");
  });

  it("is on the home page once", () => {
    render(<Index />);
    expect(screen.getAllByRole("link", { name: /^Mining pool: open/ })).toHaveLength(1);
  });

  it("turns the ring every 12 s, keeps the icon still and honours reduced motion", () => {
    expect(css).toMatch(/\.pool-fab-ring \{ animation: pool-fab-spin 12s linear infinite; \}/);
    expect(css).not.toMatch(/\.pool-fab-icon[^{]*\{[^}]*animation/);
    expect(css).toMatch(/width: 80px;[\s\S]*height: 80px;/);
    expect(css).toMatch(/@media \(max-width: 639px\) \{\s*\.pool-fab \{ width: 65px; height: 65px; \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(css).toMatch(/right: 25px;/);
    expect(css).toMatch(/position: fixed;/);
  });
});
