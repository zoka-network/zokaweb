import { ArrowUpRight, Clock, Globe, Monitor, ScanLine, Server, Smartphone, Terminal } from "lucide-react";
import type { ReactNode } from "react";
import {
  AUTHORITY_GUIDE,
  EXCHANGE_GUIDE_MAINNET,
  MAINNET_API_HOST,
  MAINNET_API_URL,
  MAINNET_CAPACITY,
  MAINNET_EXPLORER_HOST,
  MAINNET_EXPLORER_URL,
  MAINNET_MINER_RELEASE,
  MAINNET_POOL_HOST,
  MAINNET_POOL_URL,
  MAINNET_STRATUM,
  MAINNET_WALLET_HOST,
  MAINNET_WALLET_RELEASE,
  MAINNET_WALLET_URL,
  MAINNET_ZKAPRIV_RELEASE,
  RELEASE_KEY_FINGERPRINT,
  RELEASE_SLH_DSA_FINGERPRINT,
  RELEASE_VERIFICATION,
  papers,
} from "./links";
import { MAINNET_LIVE, MAINNET_NAME, TESTNET_NAME } from "./network";
import MainnetCountdown from "./MainnetCountdown";

// The mainnet window (#mainnet): the parameters frozen in the released node
// (docs/MAINNET-PROTOCOLO.md of the node repository), how it opens, the
// premine and the checkpoints said plainly, what is published at launch and
// how to verify it. Nothing here links to a mainnet download or service that
// does not answer yet: until MAINNET_LIVE those cards say "At launch", and
// from launch day they open the release page or the site.

const External = ({ href, children }: { href: string; children: ReactNode }) => (
  <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
    {children}
    <ArrowUpRight size={14} aria-hidden="true" />
  </a>
);

/** The figures a reader looks for first. Pink is for these values only. */
const glance = [
  { label: "Coin", value: "ZOKA" },
  { label: "Supply", value: "23,000,000" },
  { label: "Block", value: "120 s" },
  { label: "Address", value: "ZQ… · 63" },
  { label: "Payments", value: "16 / block" },
  { label: "Checkpoints", value: "2 of 3 → 4 of 6" },
];

/** Mainnet next to Testnet v3. Code-like values go in <code>. */
const parameters: { name: string; mainnet: ReactNode; testnet: ReactNode }[] = [
  { name: "Chain id", mainnet: <><code>zoka-quantic-mainnet</code>, with no version number: it never restarts</>, testnet: <code>zoka-quantic-testnet-v3</code> },
  { name: "Coin", mainnet: "ZOKA · 1 ZOKA = 1,000,000 atoms", testnet: "ZKA, test coins of no value" },
  { name: "Supply", mainnet: "23,000,000 at most: 5,000,000 in block 1 for the treasury, 18,000,000 mined", testnet: "The same" },
  { name: "Reward", mainnet: "12 ZOKA a block for 1,051,200 blocks, then 6 for 897,600; fees only after that. Spendable after 60 blocks", testnet: "The same, in ZKA" },
  { name: "Block 1", mainnet: "The premine, fixed in the binary by its hash, published on launch day", testnet: "Fixed since 11 November 2026" },
  { name: "Opening time", mainnet: "Fixed with block 1: no later block may be dated earlier", testnet: "None" },
  { name: "Block time", mainnet: "120 seconds on average", testnet: "The same" },
  { name: "Proof of work", mainnet: <>RandomX (<code>rx/0</code>), mined with XMRig; its seed comes from the chain id</>, testnet: "The same, with its own seed" },
  { name: "Difficulty", mainnet: "ASERT from block 2: starts at 16 bits, half-life 30 minutes, floor 12 bits", testnet: "From block 1: 14 bits, half-life one hour" },
  { name: "Timestamps", mainnet: "Later than the median of the last 11, at most 30 minutes ahead", testnet: "At most two hours ahead" },
  { name: "Payments", mainnet: "Up to 16 a block, about 11,500 a day; blocks up to 32 MiB", testnet: "The same" },
  { name: "Fee", mainnet: "Exactly 0.0002, 0.0004 or 0.0008 ZOKA, for a payment that spends two, four or eight notes", testnet: "The same, in ZKA" },
  { name: "Memo", mainnet: "512 bytes, encrypted with the note", testnet: "The same" },
  { name: "Coinbase", mainnet: "Up to 64 outputs from block 2, so a pool pays its miners in the block", testnet: "Up to 64 from block 25,000" },
  { name: "Proof", mainnet: "Version 5 from block 1: version 4 with nullifiers a full view key can see; versions 3 and 4 are never valid", testnet: "Version 4 from block 10,000" },
  { name: "Addresses", mainnet: <><code>ZQ…</code>, always 63 characters, with an exchange's customer code inside; full form <code>ZQKEY…</code></>, testnet: <><code>zqtest2…</code> (57), deposits <code>zqtesti2…</code></> },
  { name: "View keys", mainnet: <><code>zqview2…</code>, which carries the nullifier key and sees every spend; incoming only <code>zqviewin2…</code></>, testnet: <><code>zqtestview2…</code>, <code>zqtestviewin2…</code></> },
  { name: "Checkpoints", mainnet: "Ed25519 + ML-DSA-65; two of three team keys, four of six within six months; each signs the hash of block 1", testnet: "Two of three team keys" },
  { name: "Node API", mainnet: <>Local <code>127.0.0.1:9240</code>; public <code>{MAINNET_API_HOST}</code></>, testnet: <>Local <code>127.0.0.1:9140</code>; public <code>api.zokascan.cc</code></> },
];

const opening = [
  ["01", "Block 1", "Mined before the launch. It pays the premine, and its hash is compiled into the release."],
  ["02", "30 minutes before", "Nodes start building block 2, dated at the opening. Mining earlier only puts the chain ahead, and the difficulty rises."],
  ["03", "The opening", "No block may carry an earlier time. ASERT counts from block 2, starting at 16 bits, and adjusts with every block."],
];

const treasury = [
  { name: "Development", amount: "2,500,000", use: "500,000 at launch for the work and its costs; the other 2,000,000 in 24 monthly steps of 83,333.33." },
  { name: "Liquidity", amount: "1,500,000", use: "Markets on exchanges." },
  { name: "Community", amount: "1,000,000", use: "Rewards for bugs found, grants and contributors." },
];

const apps: { Icon: typeof Monitor; label: string; name: string; text: string; detail: string; href: string; action: string }[] = [
  { Icon: Monitor, label: "Desktop wallet", name: "ZSilent", text: "The wallet with its own node and a Stratum server for XMRig.", detail: "Windows 10 / 11 · x64", href: MAINNET_WALLET_RELEASE, action: "Download" },
  { Icon: Smartphone, label: "For Android", name: "ZKAPriv", text: "The phone makes the proof of every payment; several wallets with one PIN.", detail: "Android 8+ · arm64 / armv7", href: MAINNET_ZKAPRIV_RELEASE, action: "Download" },
  { Icon: Terminal, label: "For the terminal", name: "CLI miner", text: "The node, a wallet and the scripts that mine with XMRig.", detail: "zoka-cli-miner-mainnet-… · Windows / Linux", href: MAINNET_MINER_RELEASE, action: "Download" },
  { Icon: Globe, label: "In the browser", name: "Web wallet", text: "Nothing to install: your words, your balance and your proofs stay in the browser.", detail: MAINNET_WALLET_HOST, href: MAINNET_WALLET_URL, action: "Open" },
  { Icon: ScanLine, label: "Explorer", name: "ZokaScan", text: "Blocks, network charts, the circulating supply and the Treasury page with the three view keys.", detail: MAINNET_EXPLORER_HOST, href: MAINNET_EXPLORER_URL, action: "Open" },
  { Icon: Server, label: "For developers", name: "Public API", text: "Status, blocks, supply and the scan pages for light wallets.", detail: MAINNET_API_HOST, href: MAINNET_API_URL, action: "Read the API" },
];

const whitepaper = papers.find((paper) => paper.name === "Whitepaper")?.href ?? "/ZOKA_Quantic_Whitepaper.pdf";

const MainnetSection = () => (
  <div className="space-y-14">
    {MAINNET_LIVE ? (
      <p className="section-notice">
        <span className="status-dot" />
        {`${MAINNET_NAME} · Live. Block 1 and the opening time are in the release that carries them.`}
      </p>
    ) : (
      <MainnetCountdown variant="panel" />
    )}

    <div className="tech-intro">
      <p className="text-xl leading-relaxed text-foreground">
        The mainnet runs the protocol {TESTNET_NAME} runs today, with its parameters frozen in the released node.
      </p>
      <p>
        Two values are set on launch day and published with the release that carries them: the hash of block 1 and the
        opening time. From then on the chain never restarts. Every change is a network upgrade at an announced height,
        tried on the testnet first. Testnet coins never become mainnet coins.
      </p>
    </div>

    <ul className="mn-glance" aria-label="The mainnet at a glance">
      {glance.map((item) => (
        <li key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value}</strong>
        </li>
      ))}
    </ul>

    <section aria-labelledby="mn-parameters">
      <h3 id="mn-parameters" className="section-heading">The parameters, frozen.</h3>
      <p className="mb-6">
        What the genesis fixes, next to the testnet that runs it today. Each value has its place in the code; the
        whitepaper lists them in section 2.1.
      </p>
      <div className="mn-card">
        <table className="mn-table">
          <caption className="sr-only">{MAINNET_NAME} parameters, compared with Testnet v3</caption>
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col">Mainnet</th>
              <th scope="col">Testnet v3</th>
            </tr>
          </thead>
          <tbody>
            {parameters.map((row) => (
              <tr key={row.name}>
                <th scope="row">{row.name}</th>
                <td data-label="Mainnet">{row.mainnet}</td>
                <td data-label="Testnet v3">{row.testnet}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <a className="text-link mt-5" href="#tech/cryptography">The cryptography, piece by piece →</a>
    </section>

    <section aria-labelledby="mn-opening">
      <h3 id="mn-opening" className="section-heading">It opens at a fixed time.</h3>
      <p className="mb-8">
        Block 1 is made before the launch, so the difficulty cannot start counting there. The opening time closes the
        gap: nobody can date the start backwards to mine cheap blocks. If many miners arrive at once, blocks come faster
        for an hour or two until ASERT catches up. That brings the schedule forward; it adds no coins.
      </p>
      <div className="payment-flow mn-flow">
        {opening.map(([number, title, text]) => (
          <article key={number}>
            <span>{number}</span>
            <h4>{title}</h4>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>

    <section aria-labelledby="mn-premine">
      <h3 id="mn-premine" className="section-heading">The premine, in the open.</h3>
      <p className="mb-6">
        Block 1 pays 5,000,000 ZOKA, 21.7% of the cap: the project's treasury, in three wallets. In the first blocks
        after the opening, three payments move the shares of Liquidity and Community, and Development's first 500,000 to
        the team's operations wallet.
      </p>
      <ul className="mn-treasury" aria-label="The treasury">
        {treasury.map((wallet) => (
          <li key={wallet.name}>
            <h4>{wallet.name}</h4>
            <strong>{wallet.amount} ZOKA</strong>
            <p>{wallet.use}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6">
        The three wallets publish their full view keys at launch, on ZokaScan's Treasury page. Anyone can read what each
        one holds and every coin that leaves it: on the mainnet a full view key carries the wallet's nullifier key, so it
        sees every spend, even one that left no record for it. A view key cannot spend. The Development schedule is a commitment the
        team publishes, not a rule the network enforces: the view keys are how you check it. The circulating supply
        leaves out what the treasury holds.
      </p>
      <a className="text-link mt-4" href="#docs/tokenomics">Tokenomics: the whole supply →</a>
    </section>

    <section aria-labelledby="mn-checkpoints">
      <h3 id="mn-checkpoints" className="section-heading">Checkpoints, said plainly.</h3>
      <p>
        The team signs the checkpoints. A checkpoint fixes the canonical block at a height, and nodes do not follow a
        branch that contradicts it. At launch there are three team keys and a checkpoint counts with two. Within six
        months, three operators outside the team add their keys and a checkpoint needs four of six, so neither side can
        sign one alone; that change comes at a height announced in advance. As the chain grows, the team's checkpoints
        are retired, with a public criterion.
      </p>
      <p className="mt-4 text-sm">
        Checkpoints cannot create coins, spend anyone's funds or make an invalid block valid: every node still validates
        every block.
      </p>
      <div className="mt-5 flex flex-wrap gap-6">
        <External href={AUTHORITY_GUIDE}>Run an authority key: the operator guide</External>
      </div>
    </section>

    <section aria-labelledby="mn-apps">
      <h3 id="mn-apps" className="section-heading">{MAINNET_LIVE ? "Apps and services." : "Apps and services, at launch."}</h3>
      {MAINNET_LIVE ? (
        <p className="mb-8">
          One app per network: ZSilent and ZKAPriv are the mainnet apps, and ZSilent Testnet and ZKAPriv Testnet keep the
          test coins. The mainnet builds are on the same release pages as the testnet's, tagged{" "}
          <code className="font-mono text-[0.9em]">mainnet-v…</code>, with their checksums signed by the same release
          key. A file offered anywhere else is not ours.
        </p>
      ) : (
        <p className="mb-8">
          One app per network. At launch, ZSilent and ZKAPriv become the mainnet apps, and today's are renamed ZSilent
          Testnet and ZKAPriv Testnet. The mainnet builds are published on launch day, on the same release pages as
          today's, with their checksums signed by the same release key. Until then there is no mainnet download: a file
          offered as one is not ours.
        </p>
      )}
      <div className="download-grid">
        {apps.map(({ Icon, label, name, text, detail, href, action }) => (
          <article key={name} className="download-card mn-app">
            <div className="card-label">
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </div>
            <h3>{name}</h3>
            <p>{text}</p>
            <span className="download-version">{detail}</span>
            {MAINNET_LIVE ? (
              <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
                {action}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            ) : (
              <span className="mn-soon">
                <Clock size={13} aria-hidden="true" />
                At launch
              </span>
            )}
          </article>
        ))}
      </div>
      <p className="mt-6 text-sm">
        Mining: XMRig through your own node, or the official pool without custody at{" "}
        {MAINNET_LIVE ? (
          <a className="text-link" href={MAINNET_POOL_URL} target="_blank" rel="noopener noreferrer">
            {MAINNET_POOL_HOST}
          </a>
        ) : (
          MAINNET_POOL_HOST
        )}
        , which pays
        its miners in each block it finds; XMRig points at{" "}
        <code className="font-mono text-[0.9em]">{MAINNET_STRATUM}</code> and the fee is 1%. Exchanges use the same kit
        as on the testnet, with{" "}
        <code className="font-mono text-[0.9em]">--network mainnet</code>.
      </p>
      <div className="mt-4 flex flex-wrap gap-6">
        <External href={EXCHANGE_GUIDE_MAINNET}>The integration guide, on the mainnet</External>
        <External href={MAINNET_CAPACITY}>How much the chain carries</External>
      </div>
    </section>

    <section aria-labelledby="mn-verify">
      <h3 id="mn-verify" className="section-heading">Verify every download.</h3>
      <ol className="guide-steps mn-steps">
        <li>
          From the same release, download the file, <code>SHA256SUMS.txt</code> and <code>SHA256SUMS.txt.sig</code>.
        </li>
        <li>
          Check the signature of the list. <code>zoka release verify</code> carries the release key compiled in; OpenSSL
          3.5 checks it with no Zoka software, following the guide.
        </li>
        <li>Compare your file's SHA-256 with its line in the list. If they differ, do not run it.</li>
      </ol>
      <pre className="guide-code">
        <code>{"# The signature of the checksum list (zoka 5.1.1 or later)\nzoka release verify SHA256SUMS.txt\n\n# Linux, macOS or Git Bash: the files against the list\nsha256sum -c --ignore-missing SHA256SUMS.txt\n\n# Windows PowerShell: compare with the file's line in SHA256SUMS.txt\nGet-FileHash .\\<downloaded file> -Algorithm SHA256"}</code>
      </pre>
      <p>
        Every release is signed with Zoka's release key, Ed25519 and ML-DSA-65 at once: both halves must verify. The
        mainnet's releases use the same key. Its fingerprint:
      </p>
      <pre className="guide-code mn-fingerprint">
        <code>{RELEASE_KEY_FINGERPRINT}</code>
      </pre>
      <p>
        A third signature, with SLH-DSA-SHA2-128s, rests on hash functions alone. Its key's fingerprint:
      </p>
      <pre className="guide-code mn-fingerprint">
        <code>{RELEASE_SLH_DSA_FINGERPRINT}</code>
      </pre>
      <div className="flex flex-wrap gap-6">
        <External href={RELEASE_VERIFICATION}>Step-by-step guide, with OpenSSL</External>
        <a className="text-link" href="#docs/verify">Verify downloads, in Docs →</a>
      </div>
    </section>

    <section aria-labelledby="mn-papers">
      <h3 id="mn-papers" className="section-heading">Read the rules.</h3>
      <p className="mb-5">
        The whitepaper 3.0 lists every mainnet parameter in section 2.1, with why the mainnet opens at a fixed time and
        what the checkpoints can and cannot do. The litepaper says the same in plain language.
      </p>
      <div className="flex flex-wrap gap-6">
        <a className="text-link" href={whitepaper} target="_blank" rel="noopener noreferrer">
          Whitepaper 3.0 <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <a className="text-link" href="#docs/papers">Both papers, in Docs →</a>
        <a className="text-link" href="#docs/roadmap">The roadmap →</a>
      </div>
    </section>
  </div>
);

export default MainnetSection;
