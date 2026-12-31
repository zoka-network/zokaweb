import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SeasonCountdown from "@/components/zoka/SeasonCountdown";
import { SEASON } from "@/components/zoka/bounty/program";

afterEach(cleanup);

const OPENS = Date.UTC(2027, 0, 20, 16, 0, 0);
const DAY = 86_400_000;

describe("the bug bounty countdown on the home page", () => {
  it("counts down to the opening, then to the close, and then goes away", () => {
    const { rerender, container } = render(<SeasonCountdown key="a" now={OPENS - 2 * DAY - 3 * 3_600_000 - 4 * 60_000} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "#bounty");
    expect(screen.getByRole("link")).toHaveTextContent("Bug bounty season 2 opens in 2d3h4m");
    rerender(<SeasonCountdown key="b" now={OPENS - 1} />);
    expect(screen.getByRole("link")).toHaveTextContent("opens in 0d0h1m");
    rerender(<SeasonCountdown key="c" now={OPENS} />);
    expect(screen.getByRole("link")).toHaveTextContent("Bug bounty season 2 closes in 7d0h0m");
    rerender(<SeasonCountdown key="d" now={OPENS + 7 * DAY} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing without a date, once the cap is used up or while the program is paused", () => {
    const { container, rerender } = render(<SeasonCountdown key="a" season={{ ...SEASON, opensAt: null, closesAt: null }} now={OPENS} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<SeasonCountdown key="b" season={{ ...SEASON, closed: true }} now={OPENS + 1} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<SeasonCountdown key="c" paused now={OPENS + 1} />);
    expect(container).toBeEmptyDOMElement();
  });
});
