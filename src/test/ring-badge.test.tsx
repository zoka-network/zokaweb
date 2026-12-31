import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import RingBadge from "@/components/zoka/RingBadge";

afterEach(cleanup);

const css = readFileSync("src/components/zoka/ring-badge.css", "utf8");

describe("the round badge links", () => {
  it("names the link for screen readers and hides the drawing", () => {
    render(<RingBadge href="/file.msi" label="Download ZSilent for Windows" ring="ZSILENT • WINDOWS WALLET • " icon="desktop" />);
    const link = screen.getByRole("link", { name: "Download ZSilent for Windows" });
    expect(link).toHaveAttribute("href", "/file.msi");
    expect(link).not.toHaveAttribute("target");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(link.querySelector("textPath")?.textContent).toBe("ZSILENT • WINDOWS WALLET • ");
    expect(link).toHaveClass("ring-badge");
  });

  it("opens other sites in a new tab", () => {
    render(<RingBadge href="https://example.org" label="Pool" ring="MINING POOL • MINING POOL • " icon="pool" external />);
    const link = screen.getByRole("link", { name: "Pool" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("gives two badges on one page their own ids", () => {
    render(
      <>
        <RingBadge href="/a" label="A" ring="A • " icon="desktop" />
        <RingBadge href="/b" label="B" ring="B • " icon="phone" />
      </>,
    );
    const paths = Array.from(document.querySelectorAll(".ring-badge defs path")).map((p) => p.id);
    expect(new Set(paths).size).toBe(2);
  });

  it("stays still: only the floating pool button turns", () => {
    expect(css).not.toMatch(/animation|@keyframes/);
    expect(readFileSync("src/components/zoka/pool-fab.css", "utf8")).toMatch(/\.pool-fab-ring \{[^}]*animation: /);
    // The change of size on hover also stops for people who ask for less motion.
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^@]*transform: none;/);
  });
});
