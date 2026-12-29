// The Worker's storage on Cloudflare D1 (schema.sql). Only the few methods
// of D1 it uses are typed here, so the tests can run the same SQL on
// node:sqlite.
//
// The limits that matter (reports a day, open reports, a payout address or
// a claim set once) are checked inside the statement that writes, so two
// requests at the same time cannot both get through.

import { openStatuses } from "../../../src/lib/bounty-meta.ts";
import type { Account, Claim, DB, Limits, ReportSummary, StoredReport } from "./handler.ts";

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface D1Like {
  prepare(sql: string): D1Statement;
}

type Row = Record<string, unknown>;

const OPEN = openStatuses.map((status) => `'${status}'`).join(", ");
const num = (value: unknown) => Number(value ?? 0);
const orNull = (value: unknown) => (value === null || value === undefined ? null : value);

const account = (row: Row): Account => ({
  githubId: num(row.github_id),
  login: String(row.login),
  accountCreatedAt: num(row.account_created_at),
  firstSeen: num(row.first_seen),
  invalidCount: num(row.invalid_count),
  banned: num(row.banned) !== 0,
  payout: orNull(row.payout) as string | null,
  payoutReceivedAt: row.payout_received_at === null || row.payout_received_at === undefined ? null : num(row.payout_received_at),
});

const summary = (row: Row): ReportSummary => ({
  id: String(row.id),
  githubId: num(row.github_id),
  receivedAt: num(row.received_at),
  component: String(row.component),
  severity: String(row.severity),
  tag: String(row.tag),
  ran: num(row.ran) !== 0,
  sha256: String(row.sha256),
  size: num(row.size),
  status: String(row.status),
  note: String(row.note ?? ""),
});

const report = (row: Row): StoredReport => ({ ...summary(row), message: String(row.message) });

const claim = (row: Row): Claim => ({
  codeSha256: String(row.code_sha256),
  ref: String(row.ref),
  amount: String(row.amount),
  payout: orNull(row.payout) as string | null,
  claimedAt: row.claimed_at === null || row.claimed_at === undefined ? null : num(row.claimed_at),
});

const SUMMARY_COLUMNS = "id, github_id, received_at, component, severity, tag, ran, sha256, size, status, note";

export function d1Database(d1: D1Like): DB {
  const one = async (sql: string, ...values: unknown[]) => d1.prepare(sql).bind(...values).first<Row>();
  const all = async (sql: string, ...values: unknown[]) => (await d1.prepare(sql).bind(...values).all<Row>()).results;
  const changes = async (sql: string, ...values: unknown[]) => (await d1.prepare(sql).bind(...values).run()).meta.changes;

  return {
    async getAccount(githubId) {
      const row = await one("SELECT * FROM accounts WHERE github_id = ?", githubId);
      return row ? account(row) : null;
    },
    async saveAccount(githubId, login, accountCreatedAt, now) {
      await changes(
        `INSERT INTO accounts (github_id, login, account_created_at, first_seen) VALUES (?, ?, ?, ?)
         ON CONFLICT (github_id) DO UPDATE SET login = excluded.login, account_created_at = excluded.account_created_at`,
        githubId,
        login,
        accountCreatedAt,
        now,
      );
    },
    async setPayout(githubId, payout, now) {
      return (await changes("UPDATE accounts SET payout = ?, payout_received_at = ? WHERE github_id = ? AND payout IS NULL", payout, now, githubId)) === 1;
    },
    async setBanned(githubId, banned) {
      return (await changes("UPDATE accounts SET banned = ? WHERE github_id = ?", banned ? 1 : 0, githubId)) === 1;
    },
    async addInvalid(githubId, delta, banAt) {
      await changes(
        `UPDATE accounts SET invalid_count = MAX(0, invalid_count + ?),
           banned = CASE WHEN MAX(0, invalid_count + ?) >= ? THEN 1 ELSE banned END
         WHERE github_id = ?`,
        delta,
        delta,
        banAt,
        githubId,
      );
    },
    async countReports(githubId, since) {
      const row = await one(
        `SELECT COALESCE(SUM(CASE WHEN received_at >= ? THEN 1 ELSE 0 END), 0) AS today,
                COALESCE(SUM(CASE WHEN status IN (${OPEN}) THEN 1 ELSE 0 END), 0) AS open
         FROM reports WHERE github_id = ?`,
        since,
        githubId,
      );
      return { today: num(row?.today), open: num(row?.open) };
    },
    async insertReport(r: StoredReport, limits: Limits) {
      return (
        (await changes(
          `INSERT INTO reports (id, github_id, received_at, component, severity, tag, ran, sha256, size, status, note, message)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE (SELECT COUNT(*) FROM reports WHERE github_id = ? AND received_at >= ?) < ?
             AND (SELECT COUNT(*) FROM reports WHERE github_id = ? AND status IN (${OPEN})) < ?`,
          r.id,
          r.githubId,
          r.receivedAt,
          r.component,
          r.severity,
          r.tag,
          r.ran ? 1 : 0,
          r.sha256,
          r.size,
          r.status,
          r.note,
          r.message,
          r.githubId,
          limits.since,
          limits.perDay,
          r.githubId,
          limits.maxOpen,
        )) === 1
      );
    },
    async getReport(id) {
      const row = await one("SELECT * FROM reports WHERE id = ?", id);
      return row ? report(row) : null;
    },
    async listReports(githubId) {
      return (await all(`SELECT ${SUMMARY_COLUMNS} FROM reports WHERE github_id = ? ORDER BY received_at DESC`, githubId)).map(summary);
    },
    async setStatus(id, status, note) {
      await changes("UPDATE reports SET status = ?, note = ? WHERE id = ?", status, note, id);
    },
    async getClaim(codeSha256) {
      const row = await one("SELECT * FROM claims WHERE code_sha256 = ?", codeSha256);
      return row ? claim(row) : null;
    },
    async claim(codeSha256, payout, now) {
      return (await changes("UPDATE claims SET payout = ?, claimed_at = ? WHERE code_sha256 = ? AND payout IS NULL", payout, now, codeSha256)) === 1;
    },
    async addClaims(claims) {
      let added = 0;
      for (const { codeSha256, ref, amount } of claims) {
        added += await changes("INSERT INTO claims (code_sha256, ref, amount) VALUES (?, ?, ?) ON CONFLICT (code_sha256) DO NOTHING", codeSha256, ref, amount);
      }
      return added;
    },
    async exportAll(since) {
      const [accounts, reports, claims] = await Promise.all([
        all("SELECT * FROM accounts ORDER BY first_seen"),
        all("SELECT * FROM reports WHERE received_at >= ? ORDER BY received_at", since),
        all("SELECT * FROM claims ORDER BY ref"),
      ]);
      return { accounts: accounts.map(account), reports: reports.map(report), claims: claims.map(claim) };
    },
  };
}
