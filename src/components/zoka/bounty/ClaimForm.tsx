import { useId, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { isMainnetAddress, normalizeClaimCode } from "@/lib/bounty-meta";
import { BOUNTY_API, ServiceError, postJson, proveWork } from "./api";
import { Field } from "./BountyForm";
import { CLAIMS_OPEN, PAYOUT_BLOCKS, PAYOUT_DEADLINE_BLOCK } from "./program";
import { PAYOUT_ERROR, encryptText, seasonKey } from "./report";

// Season 1 winners have no account: each gets a one-time claim code,
// privately, and gives the payout address with it here. The address is
// encrypted in the browser to the season's key, like a Season 2 one.

interface Props {
  recipientKey?: string;
  api?: string;
  fetcher?: typeof fetch;
  open?: boolean;
}

const blocks = (height: number) => height.toLocaleString("en-US");

const ClaimForm = ({ recipientKey = seasonKey, api = BOUNTY_API, fetcher, open = CLAIMS_OPEN }: Props) => {
  const uid = useId();
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [sure, setSure] = useState(false);
  const [errors, setErrors] = useState<{ code?: string; address?: string; sure?: string }>({});
  const [phase, setPhase] = useState<"editing" | "working" | "done">("editing");
  const [problem, setProblem] = useState("");
  const [claimed, setClaimed] = useState<{ ref: string; amount: string } | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!open) return;
    const found: typeof errors = {};
    if (!normalizeClaimCode(code)) found.code = "A claim code looks like ZC-XXXX-XXXX-XXXX.";
    if (!isMainnetAddress(address)) found.address = PAYOUT_ERROR;
    if (!sure) found.sure = "Required.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const send = fetcher ?? window.fetch.bind(window);
    setProblem("");
    setPhase("working");
    try {
      const payout = await encryptText(address.trim(), recipientKey);
      const work = await proveWork(api, send);
      const answer = await postJson(api, send, "claim", { ...work, code: normalizeClaimCode(code), payout });
      setClaimed({ ref: String(answer.ref ?? ""), amount: String(answer.amount ?? "") });
      setPhase("done");
    } catch (error) {
      const status = error instanceof ServiceError ? error.status : 0;
      setProblem(
        status === 404
          ? "This claim code is not valid. Check it and try again."
          : status === 409 && /claim code/.test(error instanceof ServiceError ? String(error.answer.error) : "")
            ? "This claim code was already used."
            : error instanceof Error
              ? error.message
              : String(error),
      );
      setPhase("editing");
    }
  };

  if (phase === "done" && claimed) {
    return (
      <div className="bounty-card bounty-done" role="status" aria-live="polite">
        <span className="bounty-done-mark" aria-hidden="true"><Check size={18} strokeWidth={2.2} /></span>
        <p className="card-label">Claim received</p>
        <h4 className="bounty-done-id">{claimed.ref}</h4>
        <p>
          {claimed.amount ? `${claimed.amount} ZOKA` : "Your reward"} goes to the address you gave, automatically from
          mainnet block {blocks(PAYOUT_BLOCKS[0])}. The code cannot be used again.
        </p>
      </div>
    );
  }

  const busy = phase === "working";
  const disabled = busy || !open;
  return (
    <form className="bounty-card bounty-claim" onSubmit={submit} noValidate aria-busy={busy}>
      {!open && (
        <p className="bounty-hint" role="status">
          Season 1 claims open once mainnet is live. Keep your claim code safe — each code works once and pays your exact reward to a mainnet ZQ… address.
        </p>
      )}
      <div className="bounty-grid">
        <Field id={`${uid}-code`} label="Claim code" error={errors.code} hint="The one we sent you privately.">
          <input id={`${uid}-code`} value={code} onChange={(e) => setCode(e.target.value)} maxLength={24} spellCheck={false} autoComplete="off" placeholder="ZC-XXXX-XXXX-XXXX" disabled={disabled} />
        </Field>
        <Field id={`${uid}-address`} label="Mainnet address for the reward" error={errors.address} hint={`ZQ… (63 characters). Before mainnet block ${blocks(PAYOUT_DEADLINE_BLOCK)}.`}>
          <input id={`${uid}-address`} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={80} spellCheck={false} placeholder="ZQ…" disabled={disabled} />
        </Field>
      </div>
      <div className="bounty-checks">
        <label>
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} disabled={disabled} />
          <span>This is my address. I understand the code works once and the address cannot be changed.</span>
        </label>
        {errors.sure && <p className="bounty-error" role="alert">{errors.sure}</p>}
      </div>
      <div className="bounty-submit-row">
        <button type="submit" className="bounty-button" disabled={disabled}>{busy ? "Encrypting and checking…" : "Claim the reward"}</button>
        <p className="bounty-hint">The address is encrypted in this browser. A few seconds of proof of work keep scripts out.</p>
      </div>
      {problem && <p className="bounty-error" role="alert">{problem}</p>}
    </form>
  );
};

export default ClaimForm;
