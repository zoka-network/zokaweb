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
    expect(link).toHaveClass("ring-badge", "ring-badge--always");
  });

  it("opens pages in a new tab and waits for the pointer when asked", () => {
    render(<RingBadge href="https://example.org" label="Pool" ring="MINING POOL • MINING POOL • " icon="pool" motion="hover" external />);
    const link = screen.getByRole("link", { name: "Pool" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveClass("ring-badge--hover");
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

  it("keeps the icon still, pauses the hover ring and honours reduced motion", () => {
    expect(css).not.toMatch(/\.ring-badge-icon[^{]*\{[^}]*animation/);
    expect(css).toMatch(/\.ring-badge--hover \.ring-badge-ring \{[^}]*animation-play-state: paused;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.ring-badge-ring, \.ring-badge-glow \{ animation: none; \}/);
  });
});
