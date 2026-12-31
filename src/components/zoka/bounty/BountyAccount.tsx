import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { Github, LogOut } from "lucide-react";
import { isMainnetAddress } from "@/lib/bounty-meta";
import { BOUNTY_API, ServiceError, explain, postJson, readAnswer } from "./api";
import BountyForm, { Field } from "./BountyForm";
import { PAYOUT_DEADLINE_BLOCK, type SeasonStatus } from "./program";
import { PAYOUT_ERROR, encryptText, seasonKey } from "./report";

// The account part of #bounty/report in Season 2: the GitHub sign-in, what
// the Worker knows about the account (/api/bounty/me), the payout address,
// the report form and the account's reports with their status.

export interface AccountReport {
  id: string;
  receivedAt: string;
  component: string;
  severity: string;
  tag: string;
  ran: boolean;
  sha256: string;
  status: string;
  note: string;
}

export interface Me {
  login: string;
  eligible: boolean;
  reason?: string;
  accountAgeDays: number;
  quota: { today: number; perDay: number; open: number; maxOpen: number };
  payoutSet: boolean;
  payoutReceivedAt: string | null;
  reports: AccountReport[];
}

type State = { kind: "loading" } | { kind: "signed-out" } | { kind: "unavailable"; message: string } | { kind: "signed-in"; me: Me };

interface Props {
  /** Whether the season takes reports now (or the page is a preview). */
  formOpen: boolean;
  status: SeasonStatus;
  /** When the season opens, as the page writes it. */
  opens?: string;
  /** Back from GitHub without a session. */
  signinFailed?: boolean;
  recipientKey?: string;
  api?: string;
  fetcher?: typeof fetch;
}

const utc = (iso: string) => `${iso.replace("T", " ").slice(0, 16)} UTC`;
const statusLabel = (status: string) => status.charAt(0).toUpperCase() + status.slice(1).replace(/-/g, " ");

const PayoutForm = ({ api, send, recipientKey, onSaved }: { api: string; send: typeof fetch; recipientKey: string; onSaved: () => void }) => {
  const uid = useId();
  const [address, setAddress] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!isMainnetAddress(address)) return setError(PAYOUT_ERROR);
    if (!sure) return setError("Confirm that it is your address: it cannot be changed.");
    setError("");
    setBusy(true);
    try {
      await postJson(api, send, "payout", { payout: await encryptText(address.trim(), recipientKey) });
      onSaved();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="bounty-payout" onSubmit={save} noValidate>
      <Field
        id={`${uid}-address`}
        label="Mainnet address for rewards"
        error={error}
        hint={`ZQ… (63 characters), encrypted in this browser. Once per account, before mainnet block ${PAYOUT_DEADLINE_BLOCK.toLocaleString("en-US")}.`}
      >
        <input id={`${uid}-address`} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={80} spellCheck={false} placeholder="ZQ…" disabled={busy} />
      </Field>
      <label className="bounty-confirm">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} disabled={busy} />
        <span>This is my address. I understand it is given once and cannot be changed.</span>
      </label>
      <button type="submit" className="bounty-button" disabled={busy}>{busy ? "Saving…" : "Encrypt and save the address"}</button>
    </form>
  );
};

const BountyAccount = ({ formOpen, status, opens, signinFailed, recipientKey = seasonKey, api = BOUNTY_API, fetcher }: Props) => {
  const send = fetcher ?? window.fetch.bind(window);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await send(`${api}/me`, { headers: { Accept: "application/json" }, credentials: "same-origin" });
      if (response.status === 401) return setState({ kind: "signed-out" });
      if (!response.ok) return setState({ kind: "unavailable", message: explain(response.status, await readAnswer(response)) });
      setState({ kind: "signed-in", me: (await response.json()) as Me });
    } catch {
      setState({ kind: "unavailable", message: explain(503, {}) });
    }
    // `send` changes identity on every render when no fetcher is given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, fetcher]);

  useEffect(() => {
    void load();
  }, [load]);

  const signOut = async () => {
    try {
      await postJson(api, send, "logout", {});
    } catch (problem) {
      if (!(problem instanceof ServiceError) || problem.status !== 401) setNotice(problem instanceof Error ? problem.message : String(problem));
    }
    setState({ kind: "signed-out" });
  };

  const opening = `The form opens ${opens ? `on ${opens}` : "when Season 2 does"}.`;

  if (state.kind === "loading") {
    return <div className="bounty-panel bounty-empty" aria-busy="true"><p>Checking your sign-in…</p></div>;
  }
  if (state.kind === "unavailable" && status === "upcoming") {
    // Nothing is wrong: before the season the service may not be running yet.
    return (
      <div className="bounty-panel bounty-empty" role="status">
        <p>{opening}</p>
        <p className="bounty-hint">
          You will sign in with GitHub, with an account at least 180 days old. Get your report ready: the tag you tested,
          the file and line of the cause, a reproduction and the output it gave.
        </p>
      </div>
    );
  }
  if (state.kind === "unavailable") {
    return (
      <div className="bounty-panel bounty-empty" role="alert">
        <p>The report service is not available right now.</p>
        <p className="bounty-hint">{state.message}</p>
      </div>
    );
  }
  if (state.kind === "signed-out") {
    return (
      <div className="bounty-panel bounty-signin">
        <p className="card-label">Your account</p>
        <p className="bounty-signin-lead">Season 2 takes reports only from researchers signed in with GitHub.</p>
        <a className="bounty-submit" href={`${api}/login`}>
          <Github size={16} aria-hidden="true" /> Sign in with GitHub
        </a>
        <p className="bounty-hint">
          We read only the public profile: the id, the login and when the account was created. No permissions, no access
          to your repositories, and GitHub's token is not kept. The account must be at least 180 days old.
        </p>
        {status === "upcoming" && <p className="bounty-hint">{opening} You can sign in now to check that your account can report.</p>}
        {signinFailed && <p className="bounty-error" role="alert">The GitHub sign-in did not finish. Try again.</p>}
        {notice && <p className="bounty-error" role="alert">{notice}</p>}
      </div>
    );
  }

  const { me } = state;
  return (
    <div className="space-y-6">
      <div className="bounty-panel bounty-account">
        <div className="bounty-account-head">
          <div>
            <p className="card-label">Signed in with GitHub</p>
            <p className="bounty-account-login">@{me.login}</p>
          </div>
          <button type="button" className="bounty-button bounty-button-quiet" onClick={signOut}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </div>
        <dl className="bounty-summary">
          <div>
            <dt>Account</dt>
            <dd>{me.accountAgeDays.toLocaleString("en-US")} days old · {me.eligible ? "can report" : me.reason}</dd>
          </div>
          <div>
            <dt>Reports in the last 24 hours</dt>
            <dd>{me.quota.today} of {me.quota.perDay}</dd>
          </div>
          <div>
            <dt>Open reports</dt>
            <dd>{me.quota.open} of {me.quota.maxOpen}</dd>
          </div>
          <div>
            <dt>Payout address</dt>
            <dd>{me.payoutSet ? `Given ${me.payoutReceivedAt ? utc(me.payoutReceivedAt) : ""}. It cannot be changed.` : "Not given yet"}</dd>
          </div>
        </dl>
        {!me.payoutSet && <PayoutForm api={api} send={send} recipientKey={recipientKey} onSaved={load} />}
      </div>

      {!me.eligible ? (
        <div className="section-notice" role="status"><span>This account cannot send reports: {me.reason}.</span></div>
      ) : formOpen ? (
        <BountyForm login={me.login} payoutSet={me.payoutSet} onSent={() => void load()} recipientKey={recipientKey} api={api} fetcher={fetcher} />
      ) : (
        <div className="section-notice" role="status">
          <span>{status === "closed" ? "Season 2 is closed: it takes no new reports." : opening}</span>
        </div>
      )}

      <section aria-labelledby="bounty-yours">
        <h4 id="bounty-yours" className="bounty-subheading">Your reports.</h4>
        {me.reports.length === 0 ? (
          <div className="bounty-panel bounty-empty"><p>No reports from this account yet.</p></div>
        ) : (
          <div className="mn-card">
            <table className="mn-table bounty-reports">
              <caption className="sr-only">Your reports</caption>
              <thead>
                <tr>
                  <th scope="col">Report</th>
                  <th scope="col">Received</th>
                  <th scope="col">Component</th>
                  <th scope="col">Severity</th>
                  <th scope="col">Status</th>
                  <th scope="col">Note</th>
                </tr>
              </thead>
              <tbody>
                {me.reports.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      {r.id}
                      <code className="bounty-hash" title={`SHA-256 ${r.sha256}`}>{r.sha256.slice(0, 16)}…</code>
                    </th>
                    <td data-label="Received">{utc(r.receivedAt)}</td>
                    <td data-label="Component">{r.component}</td>
                    <td data-label="Severity">{r.severity}</td>
                    <td data-label="Status" className="bounty-status">{statusLabel(r.status)}</td>
                    <td data-label="Note">{r.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default BountyAccount;
