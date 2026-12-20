import type { CSSProperties } from "react";

// The tokenomics page of Docs (#docs/tokenomics): Quantic Testnet v3's supply,
// as the node computes it (crates/zoka-pq-pool/src/ledger.rs: `subsidy`,
// `conventional_fee`). Block 1 pays the 5M premine, blocks 2..=1,051,201 pay
// 12 ZKA and the next 897,600 blocks pay 6 ZKA; then only fees. 120 s blocks.

const SUPPLY = 23_000_000;

/**
 * One whole in three parts, in the order they are issued. A one-hue ramp
 * (ordinal), validated against a dark surface with the dataviz validator:
 * monotone lightness, visible steps, light end >= 2:1.
 */
const parts = [
  { name: "Premine, the project's treasury", amount: 5_000_000, when: "Block 1, at genesis · three wallets with public view keys", color: "#f4f4f5", ink: "#0a0a0b" },
  { name: "Mining at 12 ZKA per block", amount: 12_614_400, when: "1,051,200 blocks · about 4 years", color: "#a1a1aa", ink: "#0a0a0b" },
  { name: "Mining at 6 ZKA per block", amount: 5_385_600, when: "897,600 blocks · about 3.4 years", color: "#5c5c66", ink: "#fafafa" },
];

// How the premine is used (D10 and D11 of the mainnet sheet): three wallets
// whose full view keys are published, so anyone can read what each holds.
const treasury = [
  {
    name: "Development",
    amount: 2_500_000,
    use: "500,000 free at launch for the work and its costs; the other 2,000,000 released in 24 monthly steps of 83,333.33",
  },
  { name: "Liquidity", amount: 1_500_000, use: "Markets on exchanges" },
  { name: "Community", amount: 1_000_000, use: "Rewards for bugs found, grants and contributors" },
];
const PREMINE = 5_000_000;

const zka = (value: number) => `${value.toLocaleString("en-US")} ZKA`;
const share = (value: number) => `${((value / SUPPLY) * 100).toFixed(1)}%`;

const facts = [
  { value: "120 s", label: "Target block time, kept by ASERT" },
  { value: "0.0002 ZKA", label: "Fee of a payment of up to two notes (0.0004 for four, 0.0008 for eight); the same for every wallet" },
  { value: "60 blocks", label: "Until a mining reward can be spent, about two hours" },
  { value: "~7.4 years", label: "Until the cap; then miners earn fees, with no tail emission" },
];

const Tokenomics = () => (
  <>
    <p>
      Zoka Quantic has a fixed supply of <strong>23,000,000 ZKA</strong>. 5,000,000 are reserved for the project's
      treasury at mainnet genesis; the other 18,000,000 can only be mined, block by block, by the people who run the network.
    </p>
    <div className="tk-card">
      <p className="tk-hero">
        <span className="tk-hero-value">23,000,000</span>
        <span className="tk-hero-unit">ZKA · fixed supply</span>
      </p>
      <div
        className="tk-bar"
        role="group"
        aria-label={`Supply split: ${parts.map((p) => `${p.name}, ${zka(p.amount)}, ${share(p.amount)}`).join("; ")}`}
      >
        {parts.map((part) => (
          <div
            key={part.name}
            className="tk-seg"
            role="img"
            tabIndex={0}
            aria-label={`${part.name}: ${zka(part.amount)}, ${share(part.amount)}`}
            style={{ "--w": part.amount / SUPPLY, "--c": part.color, "--ink": part.ink } as CSSProperties}
          >
            <span className="tk-seg-share" aria-hidden="true">{share(part.amount)}</span>
            <span className="tk-tip" aria-hidden="true">
              <strong>{part.name}</strong>
              {zka(part.amount)} · {share(part.amount)}
            </span>
          </div>
        ))}
      </div>
      <table className="tk-table">
        <caption className="sr-only">How the 23,000,000 ZKA are issued</caption>
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">Amount</th>
            <th scope="col">Share</th>
            <th scope="col">When</th>
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => (
            <tr key={part.name}>
              <th scope="row">
                <span className="tk-swatch" style={{ "--c": part.color } as CSSProperties} aria-hidden="true" />
                {part.name}
              </th>
              <td>{zka(part.amount)}</td>
              <td>{share(part.amount)}</td>
              <td>{part.when}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <div className="tk-card">
      <table className="tk-table">
        <caption className="sr-only">How the 5,000,000 ZKA of the treasury are used</caption>
        <thead>
          <tr>
            <th scope="col">Treasury</th>
            <th scope="col">Amount</th>
            <th scope="col">Share</th>
            <th scope="col">Use</th>
          </tr>
        </thead>
        <tbody>
          {treasury.map((wallet) => (
            <tr key={wallet.name}>
              <th scope="row">{wallet.name}</th>
              <td>{zka(wallet.amount)}</td>
              <td>{Math.round((wallet.amount / PREMINE) * 100)}%</td>
              <td>{wallet.use}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p>
      The three mainnet treasury wallets will publish their full view keys at launch. Anyone will be able to read what
      each one holds and every coin that leaves it, in the explorer's Treasury page or in their own wallet; a view key
      cannot spend. The Development schedule is the project's published release policy. The circulating supply the
      explorer reports is what has been issued minus what the treasury holds.
    </p>
    <ul className="tk-facts">
      {facts.map((fact) => (
        <li key={fact.value}>
          <strong>{fact.value}</strong>
          <span>{fact.label}</span>
        </li>
      ))}
    </ul>
    <p className="road-note">
      The mainnet keeps these rules, with ZOKA as its ticker. On Quantic Testnet v3 they run with test coins of no
      value.
    </p>
  </>
);

export default Tokenomics;
