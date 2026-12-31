import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Privacy, { PRIVACY_CONTACT } from "@/pages/Privacy";
import { SESSION_TTL_MS, STATE_TTL_MS } from "../../workers/bounty/src/handler.ts";

afterEach(cleanup);

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/privacy" element={<Privacy />} />
      </Routes>
    </MemoryRouter>,
  );

describe("privacy page", () => {
  it("covers the three apps and the team's servers, with the contact address", () => {
    renderAt("/privacy");
    expect(screen.getByRole("heading", { level: 1, name: "Privacy" })).toBeInTheDocument();
    for (const name of ["ZKAPriv for Android", "ZSilent for Windows", "The web wallet", "The servers we run"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: PRIVACY_CONTACT })).toHaveAttribute("href", `mailto:${PRIVACY_CONTACT}`);
    expect(document.title).toBe("Privacy · Zoka Quantic");
  });

  it("promises no audits, no dates and nothing it cannot keep", () => {
    renderAt("/privacy");
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/audit|february|febrero|10\/2/i);
    expect(text).toMatch(/no analytics/i);
  });

  it("says what the bug bounty's sign-in keeps, cookies included", () => {
    renderAt("/privacy");
    expect(screen.getByRole("heading", { level: 2, name: "The bug bounty" })).toBeInTheDocument();
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/no cookies other than those of the bug bounty's sign-in/);
    // The same times as the Worker.
    expect(text).toMatch(/for 10 minutes at most, and one for your session, for 7 days/);
    expect([STATE_TTL_MS, SESSION_TTL_MS]).toEqual([10 * 60_000, 7 * 86_400_000]);
  });

  it("is linked from the footer's site map", () => {
    renderAt("/privacy");
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });
});
