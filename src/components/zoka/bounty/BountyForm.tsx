import { useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, Download, LockKeyhole, RotateCcw } from "lucide-react";
import { BOUNTY_API, postJson, proveWork } from "./api";
import { PAYOUT_DEADLINE_BLOCK, SEASON, components, severities } from "./program";
import { emptyReport, encryptText, reportText, seasonKey, validate, type Errors, type Report } from "./report";

// The Season 2 report form of #bounty, for a signed-in account. It encrypts
// the report (and, apart, the payout address) in the browser, does the
// proof of work and sends the encrypted text with the metadata the Worker
// checks: component, claimed severity, tag and whether it ran. There is no
// mail fallback: Season 2 reviews only what arrives through this form.

export interface Receipt {
  id: string;
  sha256: string;
  receivedAt: string;
  payoutSaved?: boolean;
}

type Phase = "editing" | "encrypting" | "working" | "sending" | "sent";

interface Props {
  /** The GitHub login, written into the report. */
  login: string;
  /** Whether the account already gave its payout address. */
  payoutSet: boolean;
  onSent?: (receipt: Receipt) => void;
  /** The key reports are encrypted to; tests pass their own. */
  recipientKey?: string;
  api?: string;
  fetcher?: typeof fetch;
}

const download = (text: string, name: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: "application/pgp-encrypted" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const Field = ({ id, label, hint, error, children }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode }) => (
  <div className="bounty-field">
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && !error && <p className="bounty-hint" id={`${id}-hint`}>{hint}</p>}
    {error && <p className="bounty-error" id={`${id}-error`} role="alert">{error}</p>}
  </div>
);

const BountyForm = ({ login, payoutSet, onSent, recipientKey = seasonKey, api = BOUNTY_API, fetcher }: Props) => {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const [report, setReport] = useState<Report>(emptyReport);
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>("editing");
  const [tries, setTries] = useState(0);
  const [encrypted, setEncrypted] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [problem, setProblem] = useState("");
  const summary = useRef<Pick<Report, "title" | "component" | "severity" | "tag">>({ title: "", component: "", severity: "", tag: "" });
  const busy = phase === "encrypting" || phase === "working" || phase === "sending";

  const set = (name: keyof Report) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const target = event.target as HTMLInputElement;
    const value = target.type === "checkbox" ? target.checked : target.value;
    setReport((before) => ({ ...before, [name]: value }));
    if (errors[name]) setErrors((before) => ({ ...before, [name]: undefined }));
  };
  const choose = (name: "ran" | "credit", value: string) => () => {
    setReport((before) => ({ ...before, [name]: value, ...(name === "credit" && value === "anonymous" ? { creditName: "" } : {}) }));
    if (errors[name]) setErrors((before) => ({ ...before, [name]: undefined }));
  };

  const described = (name: keyof Report, hint?: boolean) =>
    errors[name] ? { "aria-invalid": true, "aria-describedby": `${id(name)}-error` } : hint ? { "aria-describedby": `${id(name)}-hint` } : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(payoutSet ? { ...report, payout: "" } : report);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      document.getElementById(id(first))?.focus();
      return;
    }
    summary.current = { title: report.title.trim(), component: report.component, severity: report.severity, tag: report.tag.trim() };
    const send = fetcher ?? window.fetch.bind(window);
    setProblem("");
    try {
      setPhase("encrypting");
      const sealed = await encryptText(reportText(report, new Date(), login), recipientKey);
      const address = payoutSet ? "" : report.payout.trim();
      const payout = address ? await encryptText(address, recipientKey) : undefined;
      setEncrypted(sealed);
      setPhase("working");
      setTries(0);
      const work = await proveWork(api, send, setTries);
      setPhase("sending");
      const answer = await postJson(api, send, "report", {
        ...work,
        meta: { component: report.component, severity: report.severity, tag: report.tag.trim(), ran: report.ran === "yes" },
        message: sealed,
        ...(payout ? { payout } : {}),
      });
      const got = answer as unknown as Receipt;
      setReceipt(got);
      setReport(emptyReport);
      setPhase("sent");
      onSent?.(got);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setPhase("editing");
    }
  };

  const reset = () => {
    setPhase("editing");
    setEncrypted("");
    setReceipt(null);
    setProblem("");
  };

  if (phase === "sent" && receipt) {
    return (
      <div className="bounty-card bounty-done" role="status" aria-live="polite">
        <span className="bounty-done-mark" aria-hidden="true"><Check size={18} strokeWidth={2.2} /></span>
        <p className="card-label">Report received</p>
        <h4 className="bounty-done-id">{receipt.id}</h4>
        <p>
          It is on your account page with this number, the time it reached the server and its hash: the first report of
          an issue is the one that arrived first. Its status changes there as we reproduce it.
        </p>
        <dl className="bounty-summary">
          <div><dt>Title</dt><dd>{summary.current.title}</dd></div>
          <div><dt>Component</dt><dd>{summary.current.component}</dd></div>
          <div><dt>Claimed severity</dt><dd>{summary.current.severity}</dd></div>
          <div><dt>Tested tag or commit</dt><dd>{summary.current.tag}</dd></div>
          <div><dt>Received</dt><dd>{receipt.receivedAt.replace("T", " ").slice(0, 19)} UTC</dd></div>
          <div><dt>SHA-256 of the encrypted report</dt><dd><code>{receipt.sha256}</code></dd></div>
          {receipt.payoutSaved !== undefined && (
            <div><dt>Payout address</dt><dd>{receipt.payoutSaved ? "Saved for this account" : "Not saved: this account already had one"}</dd></div>
          )}
        </dl>
        <div className="bounty-actions">
          <button type="button" className="bounty-button" onClick={() => download(encrypted, `${receipt.id}.asc`)}>
            <Download size={15} aria-hidden="true" /> Download the encrypted copy
          </button>
          <button type="button" className="bounty-button bounty-button-quiet" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" /> Send another report
          </button>
        </div>
      </div>
    );
  }

  const tagHint = SEASON.tag ? `The season's tag, ${SEASON.tag}, or a newer commit.` : "The season's tag, or a newer commit.";

  return (
    <form className="bounty-card bounty-form" onSubmit={submit} noValidate aria-busy={busy}>
      <div className="bounty-lock">
        <LockKeyhole size={18} aria-hidden="true" />
        <p>
          Your report is encrypted in this browser with the Season 2 key before it leaves the page. The server stores the
          encrypted text and only the details your account page shows: component, claimed severity, tag and whether you
          ran it.
        </p>
      </div>

      <div className="bounty-grid">
        <Field id={id("title")} label="Title" error={errors.title}>
          <input id={id("title")} value={report.title} onChange={set("title")} maxLength={160} placeholder="A double spend across a reorganisation" disabled={busy} {...described("title")} />
        </Field>
        <Field id={id("component")} label="Component" error={errors.component}>
          <select id={id("component")} value={report.component} onChange={set("component")} disabled={busy} {...described("component")}>
            <option value="">Choose…</option>
            {components.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field id={id("severity")} label="Claimed severity" error={errors.severity} hint="We agree the final severity with you.">
          <select id={id("severity")} value={report.severity} onChange={set("severity")} disabled={busy} {...described("severity", true)}>
            <option value="">Choose…</option>
            {severities.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field id={id("tag")} label="Tested tag or commit" error={errors.tag} hint={tagHint}>
          <input id={id("tag")} value={report.tag} onChange={set("tag")} maxLength={80} spellCheck={false} placeholder={SEASON.tag.split(" ")[0] || "v5.6.4"} disabled={busy} {...described("tag", true)} />
        </Field>
        <Field id={id("rootCauseAt")} label="Root cause, file:line" error={errors.rootCauseAt} hint="Where the code goes wrong.">
          <input id={id("rootCauseAt")} value={report.rootCauseAt} onChange={set("rootCauseAt")} maxLength={200} spellCheck={false} placeholder="src/quantic/ledger.rs:412" disabled={busy} {...described("rootCauseAt", true)} />
        </Field>
        <fieldset className="bounty-credit bounty-ran" disabled={busy}>
          <legend>I ran this reproduction</legend>
          <label><input id={id("ran")} type="radio" name={id("ran")} checked={report.ran === "yes"} onChange={choose("ran", "yes")} {...described("ran")} /> Yes</label>
          <label><input type="radio" name={id("ran")} checked={report.ran === "no"} onChange={choose("ran", "no")} /> No</label>
          {errors.ran && <p className="bounty-error" id={`${id("ran")}-error`} role="alert">{errors.ran}</p>}
        </fieldset>
      </div>

      <Field id={id("rootCause")} label="Root cause, in one sentence" error={errors.rootCause}>
        <input id={id("rootCause")} value={report.rootCause} onChange={set("rootCause")} maxLength={300} disabled={busy} {...described("rootCause")} />
      </Field>
      <Field id={id("description")} label="What is wrong">
        <textarea id={id("description")} value={report.description} onChange={set("description")} rows={4} maxLength={20000} disabled={busy} />
      </Field>
      <Field id={id("reproduction")} label="Reproduction" error={errors.reproduction} hint="A test, a short program or the exact commands. Only a reproduction that runs on the season's tag is rewarded.">
        <textarea id={id("reproduction")} value={report.reproduction} onChange={set("reproduction")} rows={7} maxLength={60000} spellCheck={false} disabled={busy} {...described("reproduction", true)} />
      </Field>
      <Field id={id("output")} label="Output you got" error={errors.output}>
        <textarea id={id("output")} value={report.output} onChange={set("output")} rows={5} maxLength={40000} spellCheck={false} disabled={busy} {...described("output")} />
      </Field>
      <Field id={id("impact")} label="What an attacker gains">
        <textarea id={id("impact")} value={report.impact} onChange={set("impact")} rows={3} maxLength={10000} disabled={busy} />
      </Field>

      {!payoutSet && (
        <Field
          id={id("payout")}
          label="Mainnet address for rewards"
          error={errors.payout}
          hint={`Optional now: ZQ… (63 characters), encrypted apart from the report. Given once for this account and it cannot be changed; you can also give it later from your account page, before mainnet block ${PAYOUT_DEADLINE_BLOCK.toLocaleString("en-US")}.`}
        >
          <input id={id("payout")} value={report.payout} onChange={set("payout")} maxLength={80} spellCheck={false} placeholder="ZQ…" disabled={busy} {...described("payout", true)} />
        </Field>
      )}

      <fieldset className="bounty-credit" disabled={busy}>
        <legend>How to credit you</legend>
        <label><input type="radio" name={id("credit")} checked={report.credit === "name"} onChange={choose("credit", "name")} /> With a name</label>
        <label><input type="radio" name={id("credit")} checked={report.credit === "anonymous"} onChange={choose("credit", "anonymous")} /> Anonymous</label>
        {report.credit === "name" && (
          <Field id={id("creditName")} label="Name or handle" error={errors.creditName}>
            <input id={id("creditName")} value={report.creditName} onChange={set("creditName")} maxLength={80} {...described("creditName")} />
          </Field>
        )}
      </fieldset>

      <div className="bounty-checks">
        <label>
          <input id={id("rules")} type="checkbox" checked={report.rules} onChange={set("rules")} disabled={busy} {...described("rules")} />
          <span>I followed the rules for testing and the Season 2 rules: the testnet or a local chain, no floods, no one else's funds.</span>
        </label>
        {errors.rules && <p className="bounty-error" id={`${id("rules")}-error`} role="alert">{errors.rules}</p>}
        <label>
          <input id={id("noDisclosure")} type="checkbox" checked={report.noDisclosure} onChange={set("noDisclosure")} disabled={busy} {...described("noDisclosure")} />
          <span>I will not publish this issue before it is fixed.</span>
        </label>
        {errors.noDisclosure && <p className="bounty-error" id={`${id("noDisclosure")}-error`} role="alert">{errors.noDisclosure}</p>}
      </div>

      <div className="bounty-submit-row">
        <button type="submit" className="bounty-submit" disabled={busy}>
          {phase === "encrypting" ? "Encrypting…" : phase === "working" ? `Proof of work… ${tries.toLocaleString("en-US")} tries` : phase === "sending" ? "Sending…" : "Encrypt and send the report"}
        </button>
        <p className="bounty-hint">
          Before sending, the page does a few seconds of proof of work: it keeps scripts out without a captcha or a
          third party.
        </p>
      </div>

      {problem && <p className="bounty-error" role="alert">{problem}</p>}

      <div className="bounty-key">
        <span className="card-label">The Season 2 key</span>
        <p>
          Reports and payout addresses are sealed to it. Fingerprint: <code>{SEASON.keyFingerprint}</code>
        </p>
        <a className="text-link" href={SEASON.keyDownload} download="zoka-bounty-season2.asc">
          Download the public key <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </form>
  );
};

export default BountyForm;
