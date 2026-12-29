// The Worker's storage kept in memory, for the tests and local.mjs. It does
// what d1.ts does with SQL, and the tests run the same checks on both.

import { openStatuses } from "../../../src/lib/bounty-meta.ts";
import type { Account, Claim, DB, Limits, ReportSummary, StoredReport } from "./handler.ts";

const isOpen = (status: string) => (openStatuses as readonly string[]).includes(status);

export class MemoryDB implements DB {
  accounts = new Map<number, Account>();
  reports = new Map<string, StoredReport>();
  claims = new Map<string, Claim>();

  async getAccount(githubId: number) {
    const account = this.accounts.get(githubId);
    return account ? { ...account } : null;
  }

  async saveAccount(githubId: number, login: string, accountCreatedAt: number, now: number) {
    const known = this.accounts.get(githubId);
    if (known) {
      known.login = login;
      known.accountCreatedAt = accountCreatedAt;
      return;
    }
    this.accounts.set(githubId, {
      githubId,
      login,
      accountCreatedAt,
      firstSeen: now,
      invalidCount: 0,
      banned: false,
      payout: null,
      payoutReceivedAt: null,
    });
  }

  async setPayout(githubId: number, payout: string, now: number) {
    const account = this.accounts.get(githubId);
    if (!account || account.payout !== null) return false;
    account.payout = payout;
    account.payoutReceivedAt = now;
    return true;
  }

  async setBanned(githubId: number, banned: boolean) {
    const account = this.accounts.get(githubId);
    if (!account) return false;
    account.banned = banned;
    return true;
  }

  async addInvalid(githubId: number, delta: 1 | -1, banAt: number) {
    const account = this.accounts.get(githubId);
    if (!account) return;
    account.invalidCount = Math.max(0, account.invalidCount + delta);
    if (account.invalidCount >= banAt) account.banned = true;
  }

  async countReports(githubId: number, since: number) {
    let today = 0;
    let open = 0;
    for (const report of this.reports.values()) {
      if (report.githubId !== githubId) continue;
      if (report.receivedAt >= since) today++;
      if (isOpen(report.status)) open++;
    }
    return { today, open };
  }

  async insertReport(report: StoredReport, limits: Limits) {
    if (this.reports.has(report.id)) throw new Error("UNIQUE constraint failed: reports.id");
    const { today, open } = await this.countReports(report.githubId, limits.since);
    if (today >= limits.perDay || open >= limits.maxOpen) return false;
    this.reports.set(report.id, { ...report });
    return true;
  }

  async getReport(id: string) {
    const report = this.reports.get(id);
    return report ? { ...report } : null;
  }

  async listReports(githubId: number): Promise<ReportSummary[]> {
    return [...this.reports.values()]
      .filter((r) => r.githubId === githubId)
      .sort((a, b) => b.receivedAt - a.receivedAt)
      .map(({ message: _message, ...summary }) => summary);
  }

  async setStatus(id: string, status: string, note: string) {
    const report = this.reports.get(id);
    if (!report) return;
    report.status = status;
    report.note = note;
  }

  async getClaim(codeSha256: string) {
    const claim = this.claims.get(codeSha256);
    return claim ? { ...claim } : null;
  }

  async claim(codeSha256: string, payout: string, now: number) {
    const claim = this.claims.get(codeSha256);
    if (!claim || claim.payout !== null) return false;
    claim.payout = payout;
    claim.claimedAt = now;
    return true;
  }

  async addClaims(claims: { codeSha256: string; ref: string; amount: string }[]) {
    let added = 0;
    for (const { codeSha256, ref, amount } of claims) {
      if (this.claims.has(codeSha256)) continue;
      this.claims.set(codeSha256, { codeSha256, ref, amount, payout: null, claimedAt: null });
      added++;
    }
    return added;
  }

  async exportAll(since: number) {
    return {
      accounts: [...this.accounts.values()].sort((a, b) => a.firstSeen - b.firstSeen).map((a) => ({ ...a })),
      reports: [...this.reports.values()].filter((r) => r.receivedAt >= since).sort((a, b) => a.receivedAt - b.receivedAt).map((r) => ({ ...r })),
      claims: [...this.claims.values()].sort((a, b) => a.ref.localeCompare(b.ref)).map((c) => ({ ...c })),
    };
  }
}
