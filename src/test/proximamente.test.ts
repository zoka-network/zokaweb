import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The "Coming soon" pages of the mainnet's three sites (proximamente/).
const build = (...extra: string[]) => {
  const out = mkdtempSync(join(tmpdir(), "zoka-proximamente-"));
  execFileSync(process.execPath, [resolve("proximamente/build.mjs"), "--out", out, ...extra], { stdio: "pipe" });
  return out;
};

describe("the coming soon pages", () => {
  it("builds one static page per site, with no script, no date and the headers of the other sites", () => {
    const out = build();
    const manifest = JSON.parse(readFileSync(join(out, "sitios.json"), "utf-8"));
    expect(manifest.abre).toBeNull();
    // The format of scripts/mainnet-sitios.py: publicar finds the url, the commit and index.html's hash.
    expect(Object.fromEntries(Object.entries(manifest.sitios).map(([k, v]) => [k, (v as { url: string }).url]))).toEqual({
      billetera: "https://app.zoka.network",
      explorador: "https://explorer.zoka.network",
      pool: "https://pool.zoka.network",
    });
    const testnet: Record<string, string> = { billetera: "wallet.zoka.network", explorador: "zokascan.cc", pool: "testnet-pool.zoka.network" };
    for (const [key, site] of Object.entries(manifest.sitios) as [string, { archivos: Record<string, string>; commit: string }][]) {
      expect(site.commit).toMatch(/^[0-9a-f]{40}/);
      expect(Object.keys(site.archivos)).toEqual(expect.arrayContaining(["index.html", "_headers", "style.css", "favicon.ico"]));
      const html = readFileSync(join(out, key, "index.html"), "utf-8");
      expect(html).toContain("Coming soon · Q1 2027");
      expect(html).toContain(`https://${testnet[key]}/`);
      expect(html).toContain("https://zoka.network/#mainnet");
      expect(html).not.toMatch(/<script|style="|\bUTC\b|February|Opens /);
      const headers = readFileSync(join(out, key, "_headers"), "utf-8");
      expect(headers).toContain("no-transform");
      expect(headers).toContain("default-src 'none'");
      expect(headers).not.toMatch(/script-src|connect-src/);
    }
  });

  it("writes the opening in UTC once it is given", () => {
    const out = build("--abre", "1900000000");
    const html = readFileSync(join(out, "pool", "index.html"), "utf-8");
    expect(html).toContain("Opens Sun 17 Mar 2030 · 17:46 UTC");
    expect(html).not.toContain("Coming soon · Q1 2027");
  });
});
