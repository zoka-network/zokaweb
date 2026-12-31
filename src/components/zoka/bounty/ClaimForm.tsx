import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { normalizeClaimCode } from "@/lib/bounty-meta";
import { MAINNET_EXPLORER_URL } from "../links";
import { MAINNET_LIVE } from "../network";
import { Field } from "./BountyForm";
import { CLAIM_OPENS_BLOCK, PAYOUT_DEADLINE_BLOCK } from "./program";

// Season 1 winners claim here: their one-time code and an address of their own
// wallet, and the rewards service (rewards/) pays it. The service decides
// everything: when claims open, what a code is worth and that it pays once.
// Before the mainnet this page asks it nothing.

const REWARDS_API = (import.meta.env.VITE_REWARDS_API as string | undefined)?.replace(/\/+$/, "") || "https://api.zoka.network/rewards";
const ASKS_SERVICE = MAINNET_LIVE || Boolean(import.meta.env.VITE_REWARDS_API);
const FOLLOW_MS = 20_000;
const WAIT_MS = 60_000;

type Window = "loading" | "before" | "open" | "closed" | "paused" | "unavailable";
/** The window of the program's rules, until the service tells its own. */
interface Chain { height: number | null; opens: number; closes: number }
const RULES: Chain = { height: null, opens: CLAIM_OPENS_BLOCK, closes: PAYOUT_DEADLINE_BLOCK };
interface Payment {
  ref: string;
  amount: string;
  status: "open" | "queued" | "sent" | "paid";
  ahead: number;
  to: string | null;
  txid: string | null;
  height: number | null;
  short_address?: string;
  /** No payment has gone out or been mined for a while. */
  delayed?: boolean;
}

interface Props {
  api?: string;
  fetcher?: typeof fetch;
  /** False before the mainnet: the form shows, disabled, and nothing is asked. */
  live?: boolean;
  followMs?: number;
  waitMs?: number;
}

const blocks = (height: number) => height.toLocaleString("en-US");
const OFFLINE = "The rewards service cannot be reached right now. Your code is still good: try again in a few minutes.";

class Refused extends Error {
  constructor(message: string, readonly field?: string) {
    super(message);
  }
}

async function ask(send: typeof fetch, url: string, body: unknown): Promise<Payment> {
  let response: Response;
  let answer: Record<string, unknown>;
  try {
    response = await send(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    answer = await response.json();
  } catch {
    throw new Refused(OFFLINE);
  }
  if (!response.ok) throw new Refused(typeof answer.error === "string" ? answer.error : OFFLINE, answer.field as string | undefined);
  return answer as unknown as Payment;
}

const NOTICE: Record<Exclude<Window, "open" | "loading">, (chain: Chain) => string> = {
  before: ({ opens, height }) =>
    `Claims open at mainnet block ${blocks(opens)}, about a week after the launch. Keep your code: it works once, and nobody from Zoka will ask you for it.${
      height === null ? "" : ` The chain is at block ${blocks(height)} now; this form opens by itself.`}`,
  closed: ({ closes }) => `Claims closed at mainnet block ${blocks(closes)}. A code already used still shows its payment.`,
  paused: () => "Claims are paused for a moment. Your code is still good: try again later.",
  unavailable: () => OFFLINE,
};

const ClaimForm = ({ api = REWARDS_API, fetcher, live = ASKS_SERVICE, followMs = FOLLOW_MS, waitMs = WAIT_MS }: Props) => {
  const uid = useId();
  const [state, setState] = useState<Window>(live ? "loading" : "before");
  const [chain, setChain] = useState(RULES);
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<{ code?: string; address?: string }>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<Payment | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);

  const send = useCallback<typeof fetch>((input, init) => (fetcher ?? window.fetch)(input, init), [fetcher]);

  // Asks until claims are open, so a page left waiting opens by itself.
  const settled = state === "open" || state === "closed";
  useEffect(() => {
    if (!live || settled) return;
    let current = true;
    const look = () =>
      send(`${api}/status`)
        .then(async (response) => {
          const answer = response.ok ? await response.json() : null;
          const known = ["before", "open", "closed", "paused"].includes(answer?.state);
          if (!current) return;
          setState(known ? answer.state : "unavailable");
          setChain({ height: answer?.height ?? null, opens: answer?.opens_at ?? RULES.opens, closes: answer?.closes_at ?? RULES.closes });
        })
        .catch(() => current && setState("unavailable"));
    look();
    const timer = window.setInterval(look, waitMs);
    return () => { current = false; window.clearInterval(timer); };
  }, [api, live, send, settled, waitMs]);

  // Follows the payment until it is final. A failed look is tried again.
  const following = payment !== null && payment.status !== "paid";
  useEffect(() => {
    if (!following) return;
    const timer = window.setInterval(() => {
      ask(send, `${api}/check`, { code: normalizeClaimCode(code) }).then(setPayment).catch(() => undefined);
    }, followMs);
    return () => window.clearInterval(timer);
  }, [api, code, followMs, following, send]);

  const refused = (error: unknown) => {
    const text = error instanceof Error ? error.message : String(error);
    const field = error instanceof Refused ? error.field : undefined;
    if (field === "code" || field === "address") {
      setErrors({ [field]: text });
      setReview(null);
    } else {
      setProblem(text);
    }
  };

  const check = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setProblem("");
    const normal = normalizeClaimCode(code);
    setErrors(normal ? {} : { code: "A claim code looks like ZC-XXXX-XXXX-XXXX." });
    if (!normal) return;
    setBusy(true);
    try {
      const answer = await ask(send, `${api}/check`, { code: normal, address: address.trim() });
      if (answer.status === "open") setReview(answer);
      else setPayment(answer);
    } catch (error) {
      refused(error);
    } finally {
      setBusy(false);
    }
  };

  const claim = async () => {
    if (busy || !review) return;
    setProblem("");
    setBusy(true);
    try {
      setPayment(await ask(send, `${api}/claim`, { code: normalizeClaimCode(code), address: address.trim() }));
    } catch (error) {
      refused(error);
    } finally {
      setBusy(false);
    }
  };

  if (payment) {
    const { status } = payment;
    return (
      <div className="bounty-card bounty-done" role="status" aria-live="polite">
        <span className="bounty-done-mark" aria-hidden="true"><Check size={18} strokeWidth={2.2} /></span>
        <p className="card-label">{status === "paid" ? "Paid" : status === "sent" ? "Payment sent" : "Claim accepted"}</p>
        <h4 className="bounty-done-id">{payment.amount} ZOKA</h4>
        <p>
          {status === "queued" &&
            (payment.ahead > 0
              ? `Your payment is in line, with ${payment.ahead} before it. Each takes a few minutes.`
              : "Your payment is next. It takes a few minutes.")}
          {status === "sent" && (payment.height ? `In mainnet block ${blocks(payment.height)}. Your wallet shows it already; a few more blocks make it final.` : "On its way to the next block.")}
          {status === "paid" && `Final, in mainnet block ${blocks(payment.height ?? 0)}. Thank you for making Zoka safer.`}
        </p>
        {payment.delayed && status !== "paid" && (
          <p className="bounty-hint">Payments are taking longer than usual right now. Yours is safe and goes out by itself: there is nothing to do again.</p>
        )}
        <dl className="bounty-summary bounty-facts">
          <div><dt>Reward</dt><dd>{payment.ref}</dd></div>
          {payment.to && <div><dt>To</dt><dd><code>{payment.to}</code></dd></div>}
          {payment.txid && <div><dt>Transaction</dt><dd><code className="break-all">{payment.txid}</code></dd></div>}
        </dl>
        {payment.txid && payment.height && (
          <a className="text-link" href={`${MAINNET_EXPLORER_URL}/tx/${payment.txid}?block=${payment.height}`} target="_blank" rel="noopener noreferrer">
            See it in the explorer
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
        {status !== "paid" && <p className="bounty-hint">You can close this page: the payment goes on. Enter the same code to see it again.</p>}
      </div>
    );
  }

  if (review) {
    return (
      <div className="bounty-card bounty-claim" aria-busy={busy}>
        <p className="card-label">Check it before you claim</p>
        <h4 className="bounty-done-id">{review.amount} ZOKA</h4>
        <dl className="bounty-summary bounty-facts">
          <div><dt>Reward</dt><dd>{review.ref}</dd></div>
          <div><dt>To</dt><dd><code className="break-all">{review.short_address}</code></dd></div>
        </dl>
        <p className="bounty-hint">Compare the address with the one in your wallet. The code works once, and a payment cannot be undone.</p>
        <div className="bounty-submit-row">
          <button type="button" className="bounty-button" onClick={claim} disabled={busy}>{busy ? "Claiming…" : `Claim ${review.amount} ZOKA`}</button>
          <button type="button" className="text-link" onClick={() => { setReview(null); setProblem(""); }} disabled={busy}>Change the address</button>
        </div>
        {problem && <p className="bounty-error" role="alert">{problem}</p>}
      </div>
    );
  }

  const open = state === "open";
  const disabled = busy || !(open || state === "closed");
  return (
    <form className="bounty-card bounty-claim" onSubmit={check} noValidate aria-busy={busy || state === "loading"}>
      {state !== "open" && (
        <p className="bounty-hint" role="status">
          {state === "loading" ? "Asking the rewards service…" : NOTICE[state](chain)}
        </p>
      )}
      <div className="bounty-grid">
        <Field id={`${uid}-code`} label="Claim code" error={errors.code} hint="The one in our email to you.">
          <input id={`${uid}-code`} value={code} onChange={(e) => setCode(e.target.value)} maxLength={24} spellCheck={false} autoComplete="off" placeholder="ZC-XXXX-XXXX-XXXX" disabled={disabled} />
        </Field>
        {state !== "closed" && (
          <Field id={`${uid}-address`} label="Your mainnet address" error={errors.address} hint="From your own wallet, not an exchange. It starts with ZQ.">
            <input id={`${uid}-address`} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={3000} spellCheck={false} autoComplete="off" placeholder="ZQ…" disabled={disabled} />
          </Field>
        )}
      </div>
      <div className="bounty-submit-row">
        <button type="submit" className="bounty-button" disabled={disabled}>{busy ? "Checking…" : state === "closed" ? "See my payment" : "Continue"}</button>
        {open && <p className="bounty-hint">Next you see the amount and the address, and confirm. Checking an address can take half a minute.</p>}
      </div>
      {problem && <p className="bounty-error" role="alert">{problem}</p>}
    </form>
  );
};

export default ClaimForm;
