import { Check } from "lucide-react";

// The roadmap page of Docs (#docs/roadmap): what is done, then 2027 and 2028
// in their original planned years; early work stays beside its original milestone.

interface Stage {
  year: string;
  status: string;
  done?: boolean;
  items: { text: string; progress?: string }[];
  mainnet?: { name: string; target: string };
}

const stages: Stage[] = [
  {
    year: "2026",
    status: "Done",
    done: true,
    items: [
      { text: "Post-quantum private pool live on Quantic Testnet v3" },
      { text: "ZSilent, ZKAPriv and the web wallet" },
      { text: "XMRig mining, ZokaScan and a test-coin faucet" },
      { text: "Network upgrades instead of restarts: proof v4, 3 to 10 times smaller, from block 10,000" },
      { text: "Signed releases: Ed25519 + ML-DSA-65, checkable with OpenSSL" },
      { text: "Zoka's own relays, with n0's as a fallback" },
      { text: "An exchange kit: integrated deposit addresses and a JSON-RPC wallet server" },
      { text: "Blocks that pay up to 64 addresses, the base for mining pools, from block 25,000" },
    ],
  },
  {
    year: "2027",
    status: "Next, in order",
    items: [
      { text: "Formats frozen on the testnet, reached by upgrades, not restarts" },
      { text: "Mining pools: Monero pool software and a pool tab in ZSilent", progress: "Ahead of schedule · Official XMRig pool live in December 2026, with rewards paid directly to miners. ZSilent pool tab still planned." },
      { text: "A bug bounty: the network reviewed by its team and its users" },
    ],
    mainnet: { name: "Zoka Quantic Mainnet", target: "Target: Q1 2027" },
  },
  {
    year: "2028",
    status: "After mainnet",
    items: [
      { text: "Shared mining without custody, in the style of P2Pool", progress: "Partly ahead of schedule · Direct rewards without a custodial pool wallet are live in December 2026. Decentralized P2Pool-style coordination remains planned." },
      { text: "Team checkpoints retired as the network grows" },
      { text: "Metadata privacy: Dandelion++ relay and better Tor (always optional)" },
      { text: "Payment proofs and a payments API for merchants" },
      { text: "Proof aggregation as a network upgrade, once recursion is practical on an ordinary PC" },
      { text: "An iOS wallet as adoption grows; hardware wallet research" },
    ],
  },
];

const Roadmap = () => (
  <>
    <p>
      Testnet v3 already runs the post-quantum private pool, and it changes through network upgrades without restarting
      the chain. Mainnet is targeted for the first quarter of 2027 (January–March), with the same protocol
      and upgrades that preserve the chain.
    </p>
    <ol className="road" aria-label="Roadmap">
      {stages.map((stage) => (
        <li key={stage.year} className={`road-stage${stage.done ? " road-done" : ""}`} aria-labelledby={`road-${stage.year}`}>
          <span className="road-node" aria-hidden="true" />
          <div className="road-card">
            <div className="road-head">
              <h4 id={`road-${stage.year}`} className="road-year">
                {stage.year}
              </h4>
              <span className="road-status">{stage.status}</span>
            </div>
            <ul className="road-items">
              {stage.items.map((item) => (
                <li key={item.text}>
                  {stage.done ? (
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <span className="road-bullet" aria-hidden="true" />
                  )}
                  <span>{item.text}{item.progress && <small className="road-progress">{item.progress}</small>}</span>
                </li>
              ))}
            </ul>
            {stage.mainnet && (
              <div className="road-mainnet">
                <strong>{stage.mainnet.name}</strong>
                <span>{stage.mainnet.target}</span>
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
    <p className="road-note">Original planned years are preserved. Progress notes identify work delivered early; remaining steps can move as the network needs.</p>
  </>
);

export default Roadmap;
