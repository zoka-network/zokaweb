import { useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, Copy, Download, LockKeyhole, RotateCcw } from "lucide-react";
import { solve } from "@/lib/bounty-pow";
import { CONTACT, KEY_DOWNLOAD, KEY_FINGERPRINT, components, severities } from "./program";
import { emptyReport, encryptReport, projectKey, reportText, validate, type Errors, type Report } from "./report";

// The report form of #bounty. It encrypts the report in the browser, asks the
// Worker (workers/bounty) for a challenge, does the proof of work and sends
// only the encrypted text. If sending fails, the encrypted copy stays on the
// page to copy or download and mail by hand.

export const BOUNTY_API = (import.meta.env.VITE_BOUNTY_API as string | undefined)?.replace(/\/+$/, "") || "/api/bounty";

type Phase = "editing" | "encrypting" | "working" | "sending" | "sent" | "failed";

interface Receipt {
  id: string;
  sha256: string;
  receivedAt: string;
}

interface Props {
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

const Field = ({ id, label, hint, error, children }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode }) => (
  <div className="bounty-field">
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && !error && <p className="bounty-hint" id={`${id}-hint`}>{hint}</p>}
    {error && <p className="bounty-error" id={`${id}-error`} role="alert">{error}</p>}
  </div>
);

const BountyForm = ({ recipientKey = projectKey, api = BOUNTY_API, fetcher }: Props) => {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const [report, setReport] = useState<Report>(emptyReport);
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>("editing");
  const [tries, setTries] = useState(0);
  const [encrypted, setEncrypted] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  const summary = useRef<Pick<Report, "title" | "component" | "severity">>({ title: "", component: "", severity: "" });
  const busy = phase === "encrypting" || phase === "working" || phase === "sending";

  const set = (name: keyof Report) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const target = event.target as HTMLInputElement;
    const value = target.type === "checkbox" ? target.checked : target.value;
    setReport((before) => ({ ...before, [name]: value }));
    if (errors[name]) setErrors((before) => ({ ...before, [name]: undefined }));
  };

  const described = (name: keyof Report, hint?: boolean) =>
    errors[name] ? { "aria-invalid": true, "aria-describedby": `${id(name)}-error` } : hint ? { "aria-describedby": `${id(name)}-hint` } : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(report);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      document.getElementById(id(first))?.focus();
      return;
    }
    summary.current = { title: report.title.trim(), component: report.component, severity: report.severity };
    const send = fetcher ?? window.fetch.bind(window);
    let sealed = "";
    setEncrypted("");
    setProblem("");
    try {
      setPhase("encrypting");
      sealed = await encryptReport(reportText(report, new Date()), recipientKey);
      setEncrypted(sealed);
      setPhase("working");
      setTries(0);
      const challengeResponse = await send(`${api}/challenge`, { headers: { Accept: "application/json" } });
      if (!challengeResponse.ok) throw new Error("The report service did not answer.");
      const { challenge, difficulty } = await challengeResponse.json();
      const nonce = await solve(challenge, difficulty, setTries);
      setPhase("sending");
      const response = await send(`${api}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ challenge, nonce, message: sealed }),
      });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(answer.detail ? `${answer.error}: ${answer.detail}.` : `${answer.error ?? "The report could not be sent"}.`);
      setReceipt(answer as Receipt);
      setReport(emptyReport);
      setPhase("sent");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setPhase(sealed ? "failed" : "editing");
    }
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(encrypted);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
          Keep this number: our reply will quote it. We answer within 3 working days at the contact you gave. If you
          gave none, write to {CONTACT} with the number to follow it.
        </p>
        <dl className="bounty-summary">
          <div><dt>Title</dt><dd>{summary.current.title}</dd></div>
          <div><dt>Component</dt><dd>{summary.current.component}</dd></div>
          <div><dt>Severity, as you saw it</dt><dd>{summary.current.severity}</dd></div>
          <div><dt>Received</dt><dd>{receipt.receivedAt.replace("T", " ").slice(0, 16)} UTC</dd></div>
          <div><dt>SHA-256 of the encrypted report</dt><dd><code>{receipt.sha256}</code></dd></div>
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

  return (
    <form className="bounty-card bounty-form" onSubmit={submit} noValidate aria-busy={busy}>
      <div className="bounty-lock">
        <LockKeyhole size={18} aria-hidden="true" />
        <p>
          Your report is encrypted in this browser with the project's OpenPGP key before it leaves the page. The server
          only relays encrypted text to {CONTACT}, the one mailbox that can open it.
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
        <Field id={id("severity")} label="Severity, as you see it" error={errors.severity} hint="We agree the final severity with you.">
          <select id={id("severity")} value={report.severity} onChange={set("severity")} disabled={busy} {...described("severity", true)}>
            <option value="">Choose…</option>
            {severities.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field id={id("version")} label="Version or commit" hint="The release, or the commit you tested.">
          <input id={id("version")} value={report.version} onChange={set("version")} maxLength={120} placeholder="node 5.5.1 · 1bedb549" disabled={busy} {...described("version", true)} />
        </Field>
      </div>

      <Field id={id("description")} label="What is wrong" error={errors.description}>
        <textarea id={id("description")} value={report.description} onChange={set("description")} rows={6} maxLength={20000} disabled={busy} {...described("description")} />
      </Field>
      <Field id={id("steps")} label="How to reproduce it" hint="A test or a short program earns more than a description.">
        <textarea id={id("steps")} value={report.steps} onChange={set("steps")} rows={6} maxLength={40000} disabled={busy} {...described("steps", true)} />
      </Field>
      <Field id={id("impact")} label="What an attacker gains">
        <textarea id={id("impact")} value={report.impact} onChange={set("impact")} rows={3} maxLength={10000} disabled={busy} />
      </Field>

      <div className="bounty-grid">
        <Field id={id("contact")} label="Where we can answer you" hint="Email, Matrix, Signal… Optional, but without it we cannot reply or pay.">
          <input id={id("contact")} value={report.contact} onChange={set("contact")} maxLength={200} disabled={busy} {...described("contact", true)} />
        </Field>
        <Field id={id("payout")} label="Mainnet address for the reward" error={errors.payout} hint="Optional now: ZQ… (63 characters). You can give it later.">
          <input id={id("payout")} value={report.payout} onChange={set("payout")} maxLength={80} spellCheck={false} placeholder="ZQ…" disabled={busy} {...described("payout", true)} />
        </Field>
      </div>

      <fieldset className="bounty-credit" disabled={busy}>
        <legend>How to credit you</legend>
        <label><input type="radio" name={id("credit")} checked={report.credit === "name"} onChange={() => setReport((r) => ({ ...r, credit: "name" }))} /> With a name</label>
        <label><input type="radio" name={id("credit")} checked={report.credit === "anonymous"} onChange={() => setReport((r) => ({ ...r, credit: "anonymous", creditName: "" }))} /> Anonymous</label>
        {report.credit === "name" && (
          <Field id={id("creditName")} label="Name or handle" error={errors.creditName}>
            <input id={id("creditName")} value={report.creditName} onChange={set("creditName")} maxLength={80} {...described("creditName")} />
          </Field>
        )}
      </fieldset>

      <div className="bounty-checks">
        <label>
          <input id={id("rules")} type="checkbox" checked={report.rules} onChange={set("rules")} disabled={busy} {...described("rules")} />
          <span>I followed the rules for testing: the testnet or a local chain, no floods, no one else's funds.</span>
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

      {problem && phase === "editing" && <p className="bounty-error" role="alert">{problem}</p>}

      {phase === "failed" && (
        <div className="bounty-fallback" role="alert">
          <p className="card-label">Not sent</p>
          <p>
            {problem} Your report is already encrypted: copy it or download it and send it to{" "}
            <a className="text-link" href={`mailto:${CONTACT}?subject=${encodeURIComponent("Bug bounty report")}`}>{CONTACT}</a>{" "}
            as an attachment or in the body. Only the project's key can open it.
          </p>
          <textarea readOnly value={encrypted} rows={6} aria-label="The encrypted report" />
          <div className="bounty-actions">
            <button type="button" className="bounty-button" onClick={copy}><Copy size={15} aria-hidden="true" /> {copied ? "Copied" : "Copy"}</button>
            <button type="button" className="bounty-button" onClick={() => download(encrypted, "zoka-bounty-report.asc")}><Download size={15} aria-hidden="true" /> Download</button>
            <button type="button" className="bounty-button bounty-button-quiet" onClick={reset}>Edit and try again</button>
          </div>
        </div>
      )}

      <div className="bounty-key">
        <span className="card-label">Prefer your own mail client?</span>
        <p>
          Encrypt to the project's key and write to {CONTACT}. Fingerprint:{" "}
          <code>{KEY_FINGERPRINT}</code>
        </p>
        <a className="text-link" href={KEY_DOWNLOAD} download="zokanetwork.asc">
          Download the public key <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </form>
  );
};

export default BountyForm;
