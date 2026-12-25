import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Privacy, { PRIVACY_CONTACT } from "@/pages/Privacy";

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

  it("is linked from the footer's site map", () => {
    renderAt("/privacy");
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });
});
