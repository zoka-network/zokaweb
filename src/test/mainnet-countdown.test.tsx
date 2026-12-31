import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Index from "@/pages/Index";
import MainnetCountdown, { openingLabel } from "@/components/zoka/MainnetCountdown";
import { MAINNET_OPENING_UNIX } from "@/components/zoka/network";

vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

// A made-up moment, far from any real date: 1 January 2030, 00:00 UTC.
const NOW = Date.UTC(2030, 0, 1, 0, 0, 0);
const IN = 3 * 86400 + 4 * 3600 + 5 * 60 + 6;

describe("the mainnet countdown", () => {
  it("is off until the date is announced: no timer and no date anywhere on the site", () => {
    expect(MAINNET_OPENING_UNIX === null || Number.isInteger(MAINNET_OPENING_UNIX)).toBe(true);
    if (MAINNET_OPENING_UNIX !== null) return;
    render(<Index />);
    expect(document.querySelector("[data-countdown]:not([data-countdown='season'])")).toBeNull();
    expect(screen.queryByRole("timer")).toBeNull();
    cleanup();
    window.history.replaceState(null, "", "/#mainnet");
    render(<Index />);
    const dialog = screen.getByRole("dialog", { name: /written down before block 1/i });
    expect(within(dialog).getByText(/Coming soon · Q1 2027/)).toHaveAttribute("data-countdown", "soon");
    expect(within(dialog).queryByRole("timer")).toBeNull();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\bUTC\b/);
    expect(text).not.toMatch(/\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/);
    expect(text).not.toMatch(/February/);
  });

  it("writes the opening in UTC, the same in every time zone", () => {
    expect(openingLabel(NOW / 1000 + IN)).toBe("Fri 4 Jan 2030 · 04:05 UTC");
  });

  it("counts down in the mainnet window once the opening is set", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    render(<MainnetCountdown variant="panel" opening={NOW / 1000 + IN} />);
    expect(screen.getByText(/Opens Fri 4 Jan 2030 · 04:05 UTC/)).toBeInTheDocument();
    const timer = screen.getByRole("timer");
    expect(within(timer).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["3days", "04hours", "05min", "06sec"]);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(within(timer).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["3days", "04hours", "05min", "04sec"]);
  });

  it("puts a pill in the hero that opens the mainnet window, and says when the time has come", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const { unmount } = render(<MainnetCountdown variant="hero" opening={NOW / 1000 + IN} />);
    const pill = screen.getByRole("link", { name: /Mainnet opens in/ });
    expect(pill).toHaveAttribute("href", "#mainnet");
    expect(within(pill).getByRole("timer")).toHaveTextContent("3d04h05m06s");
    unmount();
    render(<MainnetCountdown variant="hero" opening={NOW / 1000 - 1} />);
    expect(screen.getByRole("link", { name: "Mainnet opening now" })).toHaveAttribute("href", "#mainnet");
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("shows nothing in the hero while the date is not announced", () => {
    const { container } = render(<MainnetCountdown variant="hero" opening={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
