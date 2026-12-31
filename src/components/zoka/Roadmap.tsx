import { Check } from "lucide-react";

// The roadmap page of Docs (#docs/roadmap): what is done, then 2027 and 2028.
// Every step keeps the year it was planned for. A step finished early stays in
// its year, with a check and "Done, ahead of schedule" beside it. The only
// date is the mainnet's: the first quarter of 2027.

interface Item {
  text: string;
  /** Finished before its year: what was done, and since when. */
  early?: string;
  /** A page of the site about it. */
  link?: { href: string; label: string };
}

interface Stage {
  year: string;
  status: string;
  done?: boolean;
  items: Item[];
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
      { text: "Blocks stored in a compact binary format, and pending payments kept on disk" },
    ],
  },
  {
    year: "2027",
    status: "Next, in order",
    items: [
      { text: "Formats frozen on the testnet, reached by upgrades, not restarts" },
      {
        text: "Mining pools: the official pool, without custody",
        early: "Live on the testnet since 18 December 2026, at testnet-pool.zoka.network: XMRig mines through it, each block pays its miners in its own coinbase, and the fee on the testnet is 0%.",
      },
      { text: "A pool tab in ZSilent, and support for Monero pool software" },
      {
        text: "A bug bounty: the network reviewed by its team and its users",
        early: "Season 1 closed on 27 December 2026 with 20 winners, 28 findings and 35,750 ZOKA in rewards. Season 2 takes reports from 20 to 27 January 2027.",
        link: { href: "#bounty", label: "Rules, rewards and winners →" },
      },
    ],
    mainnet: { name: "Zoka Quantic Mainnet", target: "Target: Q1 2027" },
  },
  {
    year: "2028",
    status: "After mainnet",
    items: [
      { text: "Decentralized shared mining in the style of P2Pool, with no pool operator" },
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
      the chain. The mainnet launches in the first quarter of 2027 with the same protocol, and it never restarts either:
      it changes through upgrades too.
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
                <li key={item.text} className={item.early ? "road-item-early" : undefined}>
                  {stage.done || item.early ? (
                    <Check size={14} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <span className="road-bullet" aria-hidden="true" />
                  )}
                  <span>
                    {item.text}
                    {item.early && (
                      <>
                        {" "}
                        <span className="road-early">
                          <Check size={11} strokeWidth={2.4} aria-hidden="true" />
                          Done, ahead of schedule
                        </span>
                        <span className="road-early-note">
                          {item.early}
                          {item.link && (
                            <>
                              {" "}
                              <a className="text-link" href={item.link.href}>{item.link.label}</a>
                            </>
                          )}
                        </span>
                      </>
                    )}
                  </span>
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
    <p className="road-note">
      Each step keeps the year it was planned for. A step finished early stays in its year, marked done ahead of
      schedule. Order, not dates, except the mainnet's: a step moves if the network needs it.
    </p>
  </>
);

export default Roadmap;
