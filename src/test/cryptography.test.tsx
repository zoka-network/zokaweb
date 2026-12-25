import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Index from "@/pages/Index";

vi.mock("@/components/zoka/HeroVideo", () => ({ default: () => null }));
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("the cryptography table", () => {
  it("opens from #tech/cryptography and lists each piece with what it rests on", () => {
    window.history.replaceState(null, "", "/#tech/cryptography");
    render(<Index />);
    const dialog = screen.getByRole("dialog", { name: /private by default. built to evolve/i });
    const table = within(dialog).getByRole("table", { name: "The cryptography of Zoka Quantic" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Piece", "What Zoka Quantic uses", "It rests on", "Classical part"]);
    const row = (piece: string) => within(table).getByRole("rowheader", { name: piece }).closest("tr")!;
    expect(row("Payment proof")).toHaveTextContent(/STARK built with Plonky3 over the KoalaBear field/);
    expect(row("Proof commitments")).toHaveTextContent(/Keccak-256/);
    expect(row("Spend authorization")).toHaveTextContent(/Inside the proof/);
    expect(row("Note encryption")).toHaveTextContent(/X-Wing \(ML-KEM-768 \+ X25519\)/);
    expect(row("Note encryption")).toHaveTextContent(/X25519, a second lock beside ML-KEM/);
    expect(row("Checkpoints and releases")).toHaveTextContent(/Ed25519 and ML-DSA-65 at once/);
    expect(row("Node connections")).toHaveTextContent(/X25519MLKEM768/);
    expect(row("Proof of work")).toHaveTextContent(/RandomX/);
    expect(row("Tor mode (optional)")).toHaveTextContent(/Elliptic curves/);
    expect(row("Tor mode (optional)")).toHaveTextContent(/Both mainnet seeds have one from day one/);
    expect(row("Release signatures, third lock")).toHaveTextContent(/SLH-DSA-SHA2-128s/);
    expect(row("Release signatures, third lock")).toHaveTextContent(/Hash functions only/);
    expect(row("Mining connection")).toHaveTextContent(/Stratum over TLS 1.3/);
    expect(row("Websites and APIs")).toHaveTextContent(/ML-DSA-44/);
    // No figure of quantum bits or NIST level: the estimates are classical and rest on assumptions.
    const text = table.closest("section")!.textContent ?? "";
    expect(text).not.toMatch(/\d+[- ]bits? (of )?(post-)?quantum|NIST level|level [1-5]\b|category [1-5]/i);
    expect(text).toMatch(/we give no figure of quantum bits/);
  });
});
