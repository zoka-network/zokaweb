import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import BountyAccount from "./bounty/BountyAccount";
import ClaimForm from "./bounty/ClaimForm";
import {
  BOUNTY_PAUSED,
  BOUNTY_PAUSED_NOTICE,
  CLAIM_LIMIT,
  DISCLOSURE_DAYS,
  FIRST_REPLY,
  REVIEW_SCOPE,
  SEASON1_RESULTS,
  SEASON1_TOTAL,
  SAFE_HARBOR,
  SECURITY_POLICY,
  YEARLY_CAP,
  bountyPreview,
  claimSteps,
  faq,
  hallOfFame,
  inScope,
  knownIssues,
  outOfScope,
  paymentSchedule,
  payoutRules,
  rewards,
  season1Closed,
  season2Faq,
  season2RewardRules,
  season2Rules,
  season2Steps,
  seasonAmount,
  seasonCloses,
  seasonOpen,
  seasonRewards,
  seasonStatus,
  shownSeason,
  showsSeason2,
  steps,
  testingRules,
  type Reward,
  type SeasonConfig,
  type SeasonStatus,
} from "./bounty/program";
import { MAINNET_EXPLORER_HOST, MAINNET_EXPLORER_URL } from "./links";
import { MAINNET_LIVE } from "./network";
import "./bounty.css";

// The bug bounty window (#bounty; #bounty/report opens it at the form and
// #bounty/claim at the Season 1 claim).
// Everything it states comes from bounty/program.ts, which says what
// SECURITY.md in the node repository says.
//
// While BOUNTY_PAUSED is true it is the paused Season 1 page. Once it is
// false it is the Season 2 page: GitHub sign-in, the account and the form
// while the season is open. A preview build shows the Season 2 page anyway.

const TESTNET_TREASURY = "https://zokascan.cc/treasury";

const External = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <ArrowUpRight size={14} aria-hidden="true" />
  </a>
);

// Season 2 passes the season's amounts: an amount the cap lowers says so in its cell.
const RewardsTable = ({ rows = rewards }: { rows?: (Reward & { capped?: boolean })[] }) => (
  <div className="mn-card">
    <table className="mn-table bounty-table">
      <caption className="sr-only">Bug bounty rewards by severity</caption>
      <thead>
        <tr>
          <th scope="col">Severity</th>
          <th scope="col">Reward, up to</th>
          <th scope="col">Examples</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.severity}>
            <th scope="row">{row.severity}</th>
            <td data-label="Reward, up to" className="bounty-amount">
              {row.amount} ZOKA
              {row.capped && <span className="bounty-capped"><span className="sr-only">, </span>the season's cap</span>}
            </td>
            <td data-label="Examples">{row.examples}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Scope = () => (
  <section aria-labelledby="bounty-scope">
    <h3 id="bounty-scope" className="section-heading">What is in scope.</h3>
    <div className="bounty-two">
      <div className="bounty-panel">
        <p className="card-label">In scope</p>
        <ul className="bounty-list">{inScope.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
      <div className="bounty-panel bounty-panel-quiet">
        <p className="card-label">Out of scope</p>
        <ul className="bounty-list">{outOfScope.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
    </div>
    <div className="mt-5">
      <External href={REVIEW_SCOPE}>The full scope, the code to read and the properties that must hold</External>
    </div>
  </section>
);

const TestingRules = () => (
  <section aria-labelledby="bounty-rules">
    <h3 id="bounty-rules" className="section-heading">Rules for testing.</h3>
    <ol className="guide-steps bounty-steps">{testingRules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
    <div className="section-notice mt-2">
      <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-[#f2abd0]" />
      <span>{SAFE_HARBOR}</span>
    </div>
  </section>
);

const OpenPayments = () => (
  <section aria-labelledby="bounty-open">
    <h3 id="bounty-open" className="section-heading">Every payment, in the open.</h3>
    <p className="mb-6">
      Rewards come out of the Community treasury wallet, one of the three wallets of the premine. Its full view key is
      public, so the Treasury page of the explorer shows what it holds and every coin that leaves it. Season 1's total
      leaves it once, to a small rewards wallet that pays each claim automatically.
    </p>
    <div className="bounty-two">
      <div className="bounty-panel">
        <p className="card-label">Mainnet · pays the rewards</p>
        <p className="bounty-panel-host">{MAINNET_EXPLORER_HOST}/treasury</p>
        {MAINNET_LIVE ? (
          <External href={`${MAINNET_EXPLORER_URL}/treasury`}>Open the Treasury page</External>
        ) : (
          <p className="bounty-hint">From launch day.</p>
        )}
      </div>
      <div className="bounty-panel bounty-panel-quiet">
        <p className="card-label">Testnet · test coins</p>
        <p className="bounty-panel-host">zokascan.cc/treasury</p>
        <External href={TESTNET_TREASURY}>See how it reads today</External>
      </div>
    </div>
  </section>
);

const HallOfFame = () => (
  <section aria-labelledby="bounty-fame">
    <h3 id="bounty-fame" className="section-heading">Hall of fame.</h3>
    <p className="mb-6">
      Season 1: {hallOfFame.length} winners, {hallOfFame.reduce((sum, winner) => sum + winner.findings.length, 0)} findings
      and {SEASON1_TOTAL} ZOKA in rewards, paid on the mainnet when each winner claims. A name appears only when its
      owner asked for it.
    </p>
    <div className="mn-card">
      <table className="mn-table bounty-fame">
        <caption className="sr-only">Season 1 winners</caption>
        <thead><tr><th scope="col">Researcher</th><th scope="col">Findings</th><th scope="col">Reward</th></tr></thead>
        <tbody>
          {hallOfFame.map((winner) => (
            <tr key={winner.findings[0].title}>
              <th scope="row" className={winner.name ? undefined : "bounty-anonymous"}>{winner.name ?? "Anonymous"}</th>
              <td>
                <ul>
                  {winner.findings.map((finding) => (
                    <li key={finding.title}>
                      {finding.title}
                      <span>{finding.severity} · {finding.fixedIn}</span>
                    </li>
                  ))}
                </ul>
              </td>
              <td>{winner.amount} ZOKA</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p className="mt-6">
      <External href={SEASON1_RESULTS}>The Season 1 results (PDF)</External>
    </p>
  </section>
);

const Questions = ({ items }: { items: [string, string][] }) => (
  <section aria-labelledby="bounty-faq">
    <h3 id="bounty-faq" className="section-heading">Questions.</h3>
    <div className="bounty-faq">
      {items.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  </section>
);

/** Season 1 winners claim here (#bounty/claim), in both versions of the page. */
const ClaimReward = ({ claimRef }: { claimRef: RefObject<HTMLElement> }) => (
  <section id="claim" ref={claimRef} aria-labelledby="bounty-claim" className="scroll-mt-24">
    <h3 id="bounty-claim" className="section-heading">Claim your reward.</h3>
    <p className="mb-6">For the people whose Season 1 reports were rewarded, with the claim code we emailed them.</p>
    <ol className="guide-steps bounty-steps mb-8">{claimSteps.map((step) => <li key={step}>{step}</li>)}</ol>
    <ClaimForm />
    <p className="bounty-hint mt-6">{CLAIM_LIMIT}</p>
  </section>
);

interface PageRefs {
  formRef: RefObject<HTMLElement>;
  claimRef: RefObject<HTMLElement>;
}

/** Season 1, paused since 27 December 2026. */
const PausedPage = ({ formRef, claimRef }: PageRefs) => (
  <div className="space-y-16">
    <div className="tech-intro">
      <p className="text-xl leading-relaxed text-foreground">
        Zoka Quantic is reviewed by its team and by the people who use it. Find a flaw, report it privately, and the
        Community treasury pays you in ZOKA once the fix ships.
      </p>
      <p>
        The testnet runs the software the mainnet launches with, so a bug found today protects real funds later.
        Reports count from today; rewards are paid from the mainnet, from a wallet whose view key is public, so anyone
        can check every payment.
      </p>
    </div>

    <ul className="mn-glance" aria-label="The bug bounty at a glance">
      <li><span>Critical</span><strong>50,000 ZOKA</strong></li>
      <li><span>First reply</span><strong>{FIRST_REPLY}</strong></li>
      <li><span>First-year cap</span><strong>{YEARLY_CAP} ZOKA</strong></li>
    </ul>

    <div className="bounty-cta">
      <a className="bounty-submit" href="#bounty/report">Submissions paused</a>
      <a className="text-link" href="#bounty/claim">Claim a Season 1 reward</a>
      <External href={SECURITY_POLICY}>The same rules on GitHub</External>
    </div>

    <div className="section-notice" role="status" aria-live="polite">
      <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-[#f2abd0]" />
      <span>{BOUNTY_PAUSED_NOTICE}</span>
    </div>

    <section aria-labelledby="bounty-how">
      <h3 id="bounty-how" className="section-heading">How it works.</h3>
      <div className="payment-flow">
        {steps.map(([number, title, text]) => (
          <article key={number}>
            <span>{number}</span>
            <h4>{title}</h4>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>

    <section aria-labelledby="bounty-rewards">
      <h3 id="bounty-rewards" className="section-heading">Rewards, by severity.</h3>
      <p className="mb-6">
        Paid in ZOKA from the Community treasury wallet. The severity sets the ceiling; the impact and the report set
        the amount within it.
      </p>
      <RewardsTable />
      <ul className="bounty-list mt-6">
        {payoutRules.slice(0, 5).map((rule) => <li key={rule}>{rule}</li>)}
      </ul>
    </section>

    <Scope />
    <TestingRules />

    <section aria-labelledby="bounty-paid">
      <h3 id="bounty-paid" className="section-heading">Who gets paid, and when.</h3>
      <ul className="bounty-list">{payoutRules.slice(5).map((rule) => <li key={rule}>{rule}</li>)}</ul>
      <p className="mt-6">
        We publish a fix first and the details after, at most {DISCLOSURE_DAYS} days after your report unless we agree
        another date with you.
      </p>
    </section>

    <OpenPayments />
    <HallOfFame />

    <ClaimReward claimRef={claimRef} />

    <section id="report" ref={formRef} aria-labelledby="bounty-report" className="scroll-mt-24">
      <h3 id="bounty-report" className="section-heading">Report a vulnerability.</h3>
      <div className="bounty-panel bounty-empty" role="status">
        <p>Submissions are temporarily paused.</p>
        <p className="bounty-hint">{BOUNTY_PAUSED_NOTICE}</p>
      </div>
    </section>

    <Questions items={faq} />
  </div>
);

// Written by hand, not with Intl: the same text in every browser and in the tests.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const two = (n: number) => String(n).padStart(2, "0");
const at = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
};
const day = { format: (ms: number) => `${new Date(ms).getUTCDate()} ${MONTHS[new Date(ms).getUTCMonth()].slice(0, 3)}` };

function seasonNotice(season: SeasonConfig, status: SeasonStatus, preview: boolean): string {
  if (preview) return "Preview of Season 2: the season is not open and nothing on this page is final.";
  const closes = seasonCloses(season);
  if (status === "open") return `Season 2 is open until ${closes === null ? "the cap is used up" : at(closes)}.${season.tag ? ` Reproductions must run on ${season.tag}.` : ""}`;
  if (status === "closed") return "Season 2 is closed. The reports it received are triaged under its rules; new ones are not reviewed.";
  return season.opensAt
    ? `Season 2 opens on ${at(Date.parse(season.opensAt))}, for four weeks.`
    : "Season 2 opens once the Season 1 fixes are released, for four weeks, with the list of known issues.";
}

function glanceSeason(season: SeasonConfig, status: SeasonStatus): string {
  const closes = seasonCloses(season);
  if (status === "open" && closes !== null) return `until ${day.format(closes)}`;
  if (status === "closed") return "closed";
  return season.opensAt ? `from ${day.format(Date.parse(season.opensAt))}` : "4 weeks";
}

interface Season2Props extends PageRefs {
  season: SeasonConfig;
  status: SeasonStatus;
  formOpen: boolean;
  preview: boolean;
  signinFailed: boolean;
}

const Season2Page = ({ formRef, claimRef, season, status, formOpen, preview, signinFailed }: Season2Props) => {
  const closes = seasonCloses(season);
  const facts: [string, ReactNode][] = [
    ["Opens", season.opensAt ? at(Date.parse(season.opensAt)) : "When the Season 1 fixes are released"],
    ["Closes", closes !== null ? at(closes) : "Four weeks after it opens"],
    ["Tag to test", season.tag ? <code>{season.tag}</code> : "Announced when it opens"],
    ["Cap", season.capZoka ? `${season.capZoka} ZOKA` : "Set when Season 1 is closed"],
    ["Key", <code>{season.keyFingerprint}</code>],
  ];

  return (
    <div className="space-y-16">
      <div className="tech-intro">
        <p className="text-xl leading-relaxed text-foreground">
          Zoka Quantic is reviewed by its team and by the people who use it. Find a flaw, prove it with a reproduction,
          and the Community treasury pays you in ZOKA.
        </p>
        <p>
          Season 2 runs for four weeks on a frozen tag. Sign in with GitHub, send a report whose reproduction runs on that
          tag, and follow it on your account page. Rewards are paid from the mainnet, from a wallet whose view key is
          public, so anyone can check every payment.
        </p>
      </div>

      <ul className="mn-glance" aria-label="Season 2 at a glance">
        {/* No figure for Critical until the cap is set: the cap may lower it. */}
        <li><span>Critical</span><strong>{season.capZoka ? `${seasonAmount("Critical", season).amount} ZOKA` : "within the season's cap"}</strong></li>
        <li><span>Season 2</span><strong>{glanceSeason(season, status)}</strong></li>
        <li><span>Season cap</span><strong>{season.capZoka ? `${season.capZoka} ZOKA` : "to be set"}</strong></li>
      </ul>

      <div className="bounty-cta">
        <a className="bounty-submit" href="#bounty/report">
          {formOpen ? "Report a vulnerability" : status === "closed" ? "Season 2 is closed" : "Season 2 opens soon"}
        </a>
        <a className="text-link" href="#bounty/claim">Claim a Season 1 reward</a>
        <External href={SECURITY_POLICY}>The same rules on GitHub</External>
      </div>

      <div className="section-notice" role="status" aria-live="polite">
        <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-[#f2abd0]" />
        <span>{seasonNotice(season, status, preview)}</span>
      </div>

      <section aria-labelledby="bounty-how">
        <h3 id="bounty-how" className="section-heading">How it works.</h3>
        <div className="payment-flow">
          {season2Steps.map(([number, title, text]) => (
            <article key={number}>
              <span>{number}</span>
              <h4>{title}</h4>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="bounty-rewards">
        <h3 id="bounty-rewards" className="section-heading">Rewards, by severity.</h3>
        <p className="mb-6">
          Paid in ZOKA from the Community treasury wallet, within the season's cap. The severity sets the ceiling; the
          impact and the reproduction set the amount within it.
        </p>
        <RewardsTable rows={seasonRewards(season)} />
        <ul className="bounty-list mt-6">{season2RewardRules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      </section>

      <Scope />
      <TestingRules />

      <section aria-labelledby="bounty-season-rules">
        <h3 id="bounty-season-rules" className="section-heading">Season 2 rules.</h3>
        <dl className="bounty-summary bounty-facts mb-8">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <ol className="guide-steps bounty-steps">{season2Rules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
      </section>

      {knownIssues.length > 0 && (
        <section aria-labelledby="bounty-known">
          <h3 id="bounty-known" className="section-heading">Known issues.</h3>
          <p className="mb-6">A report of one of these root causes counts as a duplicate.</p>
          <div className="mn-card">
            <table className="mn-table bounty-known">
              <caption className="sr-only">Known issues</caption>
              <thead><tr><th scope="col">Issue</th><th scope="col">Component</th><th scope="col">Root cause</th><th scope="col">Fixed in</th></tr></thead>
              <tbody>
                {knownIssues.map((issue) => (
                  <tr key={issue.id}>
                    <th scope="row">{issue.id}</th>
                    <td data-label="Component">{issue.component}</td>
                    <td data-label="Root cause">{issue.title}</td>
                    <td data-label="Fixed in">{issue.fixedIn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="bounty-paid">
        <h3 id="bounty-paid" className="section-heading">Who gets paid, and when.</h3>
        <ul className="bounty-list">{paymentSchedule.map((rule) => <li key={rule}>{rule}</li>)}</ul>
        <p className="mt-6">
          We publish a fix first and the details after, at most {DISCLOSURE_DAYS} days after your report unless we agree
          another date with you.
        </p>
      </section>

      <OpenPayments />
      <HallOfFame />

      <section id="report" ref={formRef} aria-labelledby="bounty-report" className="scroll-mt-24">
        <h3 id="bounty-report" className="section-heading">Report a vulnerability.</h3>
        <p className="mb-6">
          One report per issue, with a reproduction that runs on the season's tag. Reports by email are not reviewed in
          Season 2.
        </p>
        <BountyAccount formOpen={formOpen} status={status} signinFailed={signinFailed} />
      </section>

      <ClaimReward claimRef={claimRef} />

      <section aria-labelledby="bounty-season1">
        <h3 id="bounty-season1" className="section-heading">Season 1 (closed).</h3>
        <p className="mb-6">{season1Closed.summary}</p>
        <ul className="bounty-list">{season1Closed.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      </section>

      <Questions items={season2Faq} />
    </div>
  );
};

interface Props {
  topic?: string;
  /** For tests: the season, the pause switch, the preview and the time. */
  season?: SeasonConfig;
  paused?: boolean;
  preview?: boolean;
  now?: number;
}

const BountySection = ({ topic, season = shownSeason(), paused = BOUNTY_PAUSED, preview = bountyPreview(), now }: Props) => {
  const formRef = useRef<HTMLElement>(null);
  const claimRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (topic === "report" || topic === "signin-failed") formRef.current?.scrollIntoView?.({ block: "start" });
    if (topic === "claim") claimRef.current?.scrollIntoView?.({ block: "start" });
  }, [topic]);

  if (!showsSeason2(paused, preview)) return <PausedPage formRef={formRef} claimRef={claimRef} />;
  const time = now ?? Date.now();
  return (
    <Season2Page
      formRef={formRef}
      claimRef={claimRef}
      season={season}
      status={seasonStatus(season, time)}
      formOpen={preview || seasonOpen(season, time, paused)}
      preview={preview}
      signinFailed={topic === "signin-failed"}
    />
  );
};

export default BountySection;
