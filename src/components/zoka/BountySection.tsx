import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import BountyForm from "./bounty/BountyForm";
import {
  BOUNTY_PAUSED,
  BOUNTY_PAUSED_NOTICE,
  CONTACT,
  DISCLOSURE_DAYS,
  FIRST_REPLY,
  REVIEW_SCOPE,
  SAFE_HARBOR,
  SECURITY_POLICY,
  YEARLY_CAP,
  faq,
  hallOfFame,
  inScope,
  outOfScope,
  payoutRules,
  rewards,
  steps,
  testingRules,
} from "./bounty/program";
import { MAINNET_EXPLORER_HOST, MAINNET_EXPLORER_URL } from "./links";
import { MAINNET_LIVE } from "./network";
import "./bounty.css";

// The bug bounty window (#bounty, and #bounty/report opens it at the form).
// Everything it states comes from bounty/program.ts, which says what
// SECURITY.md in the node repository says.

const TESTNET_TREASURY = "https://zokascan.cc/treasury";

const External = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <ArrowUpRight size={14} aria-hidden="true" />
  </a>
);

const BountySection = ({ topic }: { topic?: string }) => {
  const formRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (topic === "report") formRef.current?.scrollIntoView?.({ block: "start" });
  }, [topic]);

  return (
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
        <a className="bounty-submit" href="#bounty/report">{BOUNTY_PAUSED ? "Submissions paused" : "Report a vulnerability"}</a>
        <External href={SECURITY_POLICY}>The same rules on GitHub</External>
      </div>

      {BOUNTY_PAUSED && (
        <div className="section-notice" role="status" aria-live="polite">
          <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-[#f2abd0]" />
          <span>{BOUNTY_PAUSED_NOTICE}</span>
        </div>
      )}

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
              {rewards.map((row) => (
                <tr key={row.severity}>
                  <th scope="row">{row.severity}</th>
                  <td data-label="Reward, up to" className="bounty-amount">{row.amount} ZOKA</td>
                  <td data-label="Examples">{row.examples}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="bounty-list mt-6">
          {payoutRules.slice(0, 5).map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </section>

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

      <section aria-labelledby="bounty-rules">
        <h3 id="bounty-rules" className="section-heading">Rules for testing.</h3>
        <ol className="guide-steps bounty-steps">{testingRules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        <div className="section-notice mt-2">
          <ShieldCheck size={16} aria-hidden="true" className="shrink-0 text-[#f2abd0]" />
          <span>{SAFE_HARBOR}</span>
        </div>
      </section>

      <section aria-labelledby="bounty-paid">
        <h3 id="bounty-paid" className="section-heading">Who gets paid, and when.</h3>
        <ul className="bounty-list">{payoutRules.slice(5).map((rule) => <li key={rule}>{rule}</li>)}</ul>
        <p className="mt-6">
          We publish a fix first and the details after, at most {DISCLOSURE_DAYS} days after your report unless we agree
          another date with you.
        </p>
      </section>

      <section aria-labelledby="bounty-open">
        <h3 id="bounty-open" className="section-heading">Every payment, in the open.</h3>
        <p className="mb-6">
          Rewards leave the Community treasury wallet, one of the three wallets of the premine. Its full view key is
          public, so the Treasury page of the explorer shows what it holds and every coin that leaves it, rewards
          included.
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

      <section aria-labelledby="bounty-fame">
        <h3 id="bounty-fame" className="section-heading">Hall of fame.</h3>
        {hallOfFame.length === 0 ? (
          <div className="bounty-panel bounty-empty">
            <p>No rewards paid yet.</p>
            <p className="bounty-hint">
              Each reward is listed here once its fix is public, with the reporter's name or as anonymous, as they
              choose.
            </p>
          </div>
        ) : (
          <div className="mn-card">
            <table className="mn-table">
              <caption className="sr-only">Rewards paid</caption>
              <thead><tr><th scope="col">Reporter</th><th scope="col">Issue</th><th scope="col">Reward</th></tr></thead>
              <tbody>
                {hallOfFame.map((entry) => (
                  <tr key={`${entry.name}-${entry.title}`}>
                    <th scope="row">{entry.name}</th>
                    <td data-label="Issue">{entry.title} · {entry.severity} · {entry.date}</td>
                    <td data-label="Reward">{entry.amount} ZOKA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="report" ref={formRef} aria-labelledby="bounty-report" className="scroll-mt-24">
        <h3 id="bounty-report" className="section-heading">Report a vulnerability.</h3>
        {BOUNTY_PAUSED ? (
          <div className="bounty-panel bounty-empty" role="status">
            <p>Submissions are temporarily paused.</p>
            <p className="bounty-hint">{BOUNTY_PAUSED_NOTICE}</p>
          </div>
        ) : (
          <>
            <p className="mb-6">
              One report per issue. Write what is affected, how to reproduce it and what an attacker gains; a test or a short
              program is best. You can also write to {CONTACT} directly.
            </p>
            <BountyForm />
          </>
        )}
      </section>

      <section aria-labelledby="bounty-faq">
        <h3 id="bounty-faq" className="section-heading">Questions.</h3>
        <div className="bounty-faq">
          {faq.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
};

export default BountySection;
