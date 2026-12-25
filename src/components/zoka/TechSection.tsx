import { ArrowUpRight, Check, ChevronDown, LockKeyhole, Radio, ShieldCheck } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { NETWORK_REPO } from "./links";
import { MAINNET_NAME, TESTNET_NAME } from "./network";

const layers = [
  { name: "STARK proofs · Plonky3 & Poseidon2", role: "Prove a payment without exposing it.", body: "Zero-knowledge proofs let every node verify that a sender owns a valid note, has not spent it already, and creates no extra money. Testnet v3 proves each payment with a STARK built with Plonky3: Poseidon2 inside the proof, Keccak for its commitments. Every payment spends two, four or eight notes (padded with notes worth nothing) and pays the exact fee of its size, so its shape tells little. The proof checks the spending key, the balance and the note's path in the commitment tree, and those stay inside it. A nullifier prevents double spending without publishing which note was spent. STARKs rest on hash functions instead of elliptic curves and need no trusted setup.", status: "Running on testnet", source: "crates/zoka-pq-pool", detail: "STARK proofs are still large: since block 10,000 a payment carries proof v4, about 0.74 MB with two notes and under 0.8 MB with eight." },
  { name: "X-Wing · X25519 + ML-KEM-768", role: "Encrypt each note for its recipient.", body: "The wallet wraps each note with X-Wing, combining X25519 and the NIST-standardized ML-KEM-768. The recipient uses their secret key to recognize and decrypt the payment and memo. The hybrid design aims to protect archived payments against a future quantum adversary, including one who knows the public receiving address. Amounts are checked in the zero-knowledge proof and hidden on the chain.", status: "Running on testnet", source: "crates/zoka-quantic", detail: "Encryption does not hide the fact that a transaction happened, its timing or its size." },
  { name: "Short addresses & private wallets", role: "Share 57 characters. Keep the keys yourself.", body: "A Quantic Testnet address starts with zqtest2 and fits a standard QR code. It is a BLAKE2b-256 fingerprint of the full address that carries the receiving keys. Wallets publish the full record to a distributed node directory with an Argon2id proof of work against spam. A payer resolves the short address and verifies its fingerprint before encrypting a payment. The 24-word recovery phrase restores the wallet's keys. A wallet can have up to eight addresses from the same phrase, so two payers cannot tell they paid the same wallet.", status: "Running on testnet", source: "docs/QUANTIC-DIRECCIONES-CORTAS.md", detail: "The published directory record is public. It reveals that an address exists, not its transaction history; sharing it across identities can still link those identities off-chain." },
  { name: "iroh · QUIC · hybrid TLS · ML-DSA", role: "Find peers without opening router ports.", body: "Nodes talk over QUIC with iroh. Each node has an Ed25519 endpoint id, iroh's own identity, and an ML-DSA-65 key that complements it: every connection negotiates hybrid X25519MLKEM768 TLS and carries the server's ML-DSA-65 signature, bound to that connection. Zoka's relays (relay1 and relay2.zoka.network, with n0's as a fallback) and n0's address lookup let nodes behind NAT reach each other and punch direct paths, so nobody opens a router port. Seeds are pinned by their endpoint id and the fingerprint of their ML-DSA key; peers learned from other nodes are dialed and authenticated before they are shared. Each node validates every block it receives, whoever serves it, and stores blocks in a compact binary format with pending payments kept on disk. An optional Tor mode connects the node only through Tor, to the network's onion seeds.", status: "Running on testnet", source: "src/quantic/stark_net.rs", detail: "Relays and direct QUIC connections can reveal your IP address to the peer or relay, unless the node runs in Tor mode. Hybrid encryption protects traffic contents, not that network metadata." },
  { name: "RandomX · ASERT · Stratum", role: "Secure the chain with CPU work.", body: "Zoka uses standard RandomX rx/0 and a 76-byte work blob compatible with XMRig. ASERT adjusts difficulty around a 120-second target, and nodes select the valid chain with the most accumulated work subject to signed checkpoints. On the testnet the node does not mine by itself: XMRig mines through a node's Stratum server, and a block found solo pays whoever found it. Since block 25,000 a block can pay up to 64 addresses. The official pool uses that: it counts its miners' shares, and each block it finds pays them in its own coinbase, so the pool never holds their coins. Rewards are private notes and mature after 60 blocks.", status: "Running on testnet", source: "docs/QUANTIC-POOL-DE-MINERIA.md", detail: "The official pool has an operator, the Zoka team, which keeps the account of shares; decentralized mining in the style of P2Pool, with no operator, is planned. Proof-of-work confirmations are probabilistic." },
  { name: "Hybrid signatures · Ed25519 + ML-DSA-65", role: "Sign the chain's checkpoints and every release.", body: "Each authority key signs with Ed25519 and ML-DSA-65 at once, and nodes verify both halves. A checkpoint counts when two of the three authority keys sign it, and every block is signed once three more are on top of it. It fixes a canonical block at a height and prevents following a conflicting branch below it; it cannot make an invalid block valid, create extra coins or spend a user's wallet. Each network has its own authority keys. Within six months of the mainnet's launch, three operators outside the team add their keys, and a checkpoint then needs four of six. Releases are signed the same way: the checksum list of every release carries a hybrid signature that OpenSSL can check, and a third signature, SLH-DSA, that rests on hash functions alone.", status: "Required by Quantic", source: "src/quantic", detail: "Checkpoints are declared trust in their signers for chain selection. They do not replace independent validation: every node still checks every block." },
];


/**
 * The cryptography of Zoka Quantic, piece by piece: the testnet runs it today
 * and the mainnet launches with it (docs/MAINNET-PROTOCOLO.md and
 * docs/QUANTIC-POOL-POSTCUANTICO.md in the node repository). "Classical part"
 * says where an elliptic curve is still in the path and what it guards. No
 * figure of quantum security bits or NIST level is given: the margin estimates
 * are classical and rest on assumptions (docs/MARGEN-DE-SOLIDEZ.md).
 */
const cryptography: { piece: string; uses: ReactNode; rests: string; classical: string }[] = [
  { piece: "Payment proof", uses: "A STARK built with Plonky3 over the KoalaBear field, checked with FRI. No trusted setup.", rests: "Hash functions", classical: "None" },
  { piece: "Inside the proof", uses: "Poseidon2 for notes, nullifiers and the 32-level note tree", rests: "Hash functions", classical: "None" },
  { piece: "Proof commitments", uses: "Keccak-256 for FRI's Merkle trees and the Fiat–Shamir transcript", rests: "Hash functions", classical: "None" },
  { piece: "Spend authorization", uses: "Inside the proof: the spender shows it knows the key behind the note's owner, bound to the transaction id. No separate signature to forge.", rests: "Hash functions", classical: "None" },
  { piece: "Double spending", uses: <>A keyed nullifier, <code>Poseidon2(nk, ρ)</code> with <code>nk</code> from the spending key: it marks a note spent without saying which one</>, rests: "Hash functions", classical: "None" },
  { piece: "Payment shape", uses: "Two, four or eight notes in, padded with notes worth nothing, and two out; the fee is fixed by the shape", rests: "A consensus rule", classical: "None" },
  { piece: "Note encryption", uses: "X-Wing (ML-KEM-768 + X25519), then ChaCha20-Poly1305, with a 512-byte memo inside", rests: "Lattices and elliptic curves: an attacker has to break both", classical: "X25519, a second lock beside ML-KEM" },
  { piece: "Addresses", uses: <><code>ZQ…</code> is a BLAKE2b digest of the full <code>ZQKEY…</code> address, which carries the X-Wing key and a digest of the owner's keys</>, rests: "Hash functions", classical: "None" },
  { piece: "Keys", uses: "24 recovery words (256 bits of entropy), then BLAKE2b with a domain for each key", rests: "Hash functions", classical: "None" },
  { piece: "Wallet on disk", uses: "AES-256-GCM", rests: "A 256-bit symmetric cipher", classical: "None" },
  { piece: "Checkpoints and releases", uses: "Ed25519 and ML-DSA-65 at once, and both halves must verify: two of three authority keys sign each checkpoint, and the release key signs every checksum list (OpenSSL 3.5 checks it)", rests: "Lattices and elliptic curves: a forger has to break both", classical: "Ed25519, required beside ML-DSA-65" },
  { piece: "Release signatures, third lock", uses: "SLH-DSA-SHA2-128s on every checksum list, beside the hybrid signature (OpenSSL 3.5 checks it)", rests: "Hash functions only: the most conservative assumption there is", classical: "None" },
  { piece: "Node connections", uses: "iroh over QUIC: TLS with X25519MLKEM768, and the server's ML-DSA-65 signature bound to each connection", rests: "Lattices and elliptic curves", classical: "The iroh endpoint id (Ed25519), and n0's address lookup, which can negotiate classical TLS. Neither touches funds" },
  { piece: "Proof of work", uses: <>RandomX (<code>rx/0</code>), mined with XMRig</>, rests: "Hash functions", classical: "None: a quantum computer could at most mine faster, not forge a block" },
  { piece: "Tor mode (optional)", uses: "The node and the wallets reach the network only through Tor, to the seeds' onion services. Both mainnet seeds have one from day one. Inside the circuit, the node connection keeps its hybrid TLS and ML-DSA-65 check", rests: "Elliptic curves, as Tor is today", classical: "Tor's circuits. They hide your IP address, not your funds" },
  { piece: "Mining connection", uses: "The official pool also takes Stratum over TLS 1.3, pinned by the certificate's fingerprint, so nobody on the path sees a miner's payout address or shares. It offers X25519MLKEM768 first", rests: "Elliptic curves while miners offer only X25519, as XMRig does today; lattices and elliptic curves once they add ML-KEM", classical: "X25519, from the miner's side. Plain Stratum stays available" },
  { piece: "Websites and APIs", uses: "TLS with X25519MLKEM768 on zoka.network, the explorer, the wallets and every API. Cloudflare's tunnels to Zoka's servers accept only post-quantum key agreement and authenticate Cloudflare's edge with ML-DSA-44", rests: "Lattices and elliptic curves", classical: "Site certificates, and browsers or phones without ML-KEM, which fall back to X25519. The chain data is public, and light wallets download every output, so the server never learns whose wallet is reading" },
];

const TechSection = ({ topic }: { topic?: string }) => {
  const cryptoRef = useRef<HTMLElement>(null);
  // #tech/cryptography opens Tech at the table.
  useEffect(() => { if (topic === "cryptography") cryptoRef.current?.scrollIntoView?.({ block: "start" }); }, [topic]);
  return <div className="space-y-14">
  <div className="tech-intro">
    <p className="text-xl leading-relaxed text-foreground">Zoka Quantic is a blockchain with zero-knowledge proofs and private payments by default. On Quantic Testnet v3 its private pool is post-quantum from end to end.</p>
    <p>Every payment carries a STARK proof that validates the spend while keeping its private details hidden. X-Wing combines classical and post-quantum encryption to seal each note for its recipient, and nodes and checkpoints sign with ML-DSA. This is the foundation of Zoka Quantic: privacy from end to end, with post-quantum protection built into the protocol.</p>
  </div>

  <section aria-labelledby="journey-title">
    <h3 id="journey-title" className="section-heading">One project. A clear direction.</h3>
    <div className="journey-grid">
      <article><span className="card-label">01 · Our foundation</span><h4>Zenith</h4><p>Our first network built the foundation: the Rust node, wallets, CPU mining and Tor connectivity. It also exposed limits in the original transaction privacy. Those lessons shaped Quantic. Zenith is retired; its balances and addresses do not migrate.</p></article>
      <article className="journey-current"><span className="card-label">02 · Live, with test coins</span><h4>{TESTNET_NAME}</h4><p>Testnet v3, started in November 2026, runs the post-quantum pool: STARK spend proofs with fixed payment shapes, X-Wing note encryption, ML-DSA node identities and checkpoints signed by two of three authority keys. It replaced testnet v2 (29 October 2026), which replaced testnet v1 and its Halo 2 proofs. We test the full user experience in public.</p></article>
      <article><span className="card-label">03 · Coming soon</span><h4>{MAINNET_NAME}</h4><p>The destination: private payments with the complete post-quantum protocol, launching in the first quarter of 2027. Testnet coins never turn into mainnet coins.</p><a className="text-link mt-4" href="#mainnet">Its parameters, frozen →</a></article>
    </div>
  </section>

  <section aria-labelledby="payment-flow-title">
    <h3 id="payment-flow-title" className="section-heading">From your wallet to theirs.</h3>
    <div className="payment-flow">
      {[
        ["01", "Prepare", "Your wallet resolves and checks the recipient's short address."],
        ["02", "Seal & prove", "X-Wing encrypts the note. A STARK proves the spend without revealing the input note."],
        ["03", "Relay & validate", "Peers relay the transaction. Nodes verify the proof, signatures, nullifiers and fee."],
        ["04", "Receive", "The recipient's wallet scans and decrypts its note locally. Its keys stay on the device."],
      ].map(([number, title, description]) => <article key={number}><span>{number}</span><h4>{title}</h4><p>{description}</p></article>)}
    </div>
  </section>

  <section aria-labelledby="stack-title">
    <h3 id="stack-title" className="section-heading">What each layer does.</h3>
    <p className="mb-6">Open a layer to see how we use it, what is implemented, and where its protection ends.</p>
    <div className="tech-layers">{layers.map((layer, index) => <details key={layer.name}>
      <summary><span className="layer-number">{String(index + 1).padStart(2, "0")}</span><span><strong>{layer.name}</strong><span className="layer-role">{layer.role}</span></span><ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="layer-body"><span className="implementation-status"><Check size={14} aria-hidden="true" />{layer.status}</span><p>{layer.body}</p><p className="layer-limit">{layer.detail}</p><a href={`${NETWORK_REPO}/${layer.source.includes(".") ? "blob" : "tree"}/main/${layer.source}`} target="_blank" rel="noopener noreferrer" className="text-link">Read the implementation <ArrowUpRight size={14} aria-hidden="true" /></a></div>
    </details>)}</div>
  </section>

  <section id="cryptography" ref={cryptoRef} aria-labelledby="crypto-title" className="scroll-mt-24">
    <h3 id="crypto-title" className="section-heading">Cryptography, piece by piece.</h3>
    <p className="mb-6">What protects each part of a payment, what it rests on, and where an elliptic curve is still in the path. The testnet runs all of it today, and the mainnet launches with it.</p>
    <div className="mn-card">
      <table className="mn-table crypto-table">
        <caption className="sr-only">The cryptography of Zoka Quantic</caption>
        <thead>
          <tr>
            <th scope="col">Piece</th>
            <th scope="col">What Zoka Quantic uses</th>
            <th scope="col">It rests on</th>
            <th scope="col">Classical part</th>
          </tr>
        </thead>
        <tbody>
          {cryptography.map((row) => (
            <tr key={row.piece}>
              <th scope="row">{row.piece}</th>
              <td data-label="Uses">{row.uses}</td>
              <td data-label="Rests on">{row.rests}</td>
              <td data-label="Classical part">{row.classical}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p className="mt-5 text-sm">Hash functions and lattices are what no known quantum algorithm breaks quickly; Shor's algorithm breaks elliptic curves. Where a curve remains beside a lattice scheme, both must be broken. The proof's security margins are estimates under their stated assumptions, so we give no figure of quantum bits.</p>
    <a href={`${NETWORK_REPO}/blob/main/docs/MAINNET-PROTOCOLO.md`} target="_blank" rel="noopener noreferrer" className="text-link mt-4">Every parameter, in the protocol document <ArrowUpRight size={14} aria-hidden="true" /></a>
  </section>

  <section aria-labelledby="privacy-title">
    <h3 id="privacy-title" className="section-heading">Private payments. Verifiable rules.</h3>
    <div className="privacy-grid">
      <article><LockKeyhole size={22} aria-hidden="true" /><h4>Protected payment details</h4><ul><li>Recipient and payment amount</li><li>The note consumed by a spend</li><li>Encrypted memo, up to 512 bytes</li><li>Wallet secrets and recovery phrase</li></ul></article>
      <article><Radio size={22} aria-hidden="true" /><h4>Public chain information</h4><ul><li>Heights, times and transaction hashes</li><li>Fees, nullifiers and commitments</li><li>Block subsidy and genesis allocation</li><li>Transaction size and timing</li></ul></article>
    </div>
    <p className="mt-5 text-sm">Privacy by default is a protocol choice, not a promise of perfect anonymity. Device compromise, shared identities and network observation still matter.</p>
  </section>

  <section aria-labelledby="economics-title">
    <h3 id="economics-title" className="section-heading">ZKA · The same rules for every node.</h3>
    <div className="economics-grid">{[["23M", "Maximum supply"], ["5M", "Project treasury at genesis"], ["18M", "Issued through mining"], ["120s", "Target block time"]].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <p className="mt-5">The mainnet treasury is 21.7% of the cap: 50% Development, 30% Liquidity and 20% Community. Development has 500,000 available at launch and 2,000,000 scheduled over 24 months. Published view keys make the three treasury wallets readable without allowing spending. See Tokenomics for the allocation and release policy. Mining issues 12 ZKA for 1,051,200 reward-bearing blocks, then 6 ZKA for 897,600 blocks. The cap is reached after roughly 7.4 years at the target pace; mining continues for fees, with no tail emission.</p>
    <p className="mt-3 text-sm">Mining rewards mature after 60 blocks. A payment pays 0.0002, 0.0004 or 0.0008 ZKA for two, four or eight notes: the same for every wallet. These are test coins on the testnet.</p>
  </section>

  <section className="roadmap-panel" aria-labelledby="next-title">
    <ShieldCheck size={25} aria-hidden="true" /><h3 id="next-title" className="section-heading">Privacy first. Post-quantum all the way.</h3>
    <p>Testnet v3 runs the post-quantum pool: hash-based STARK proofs with authorization and balance checks inside the proof, X-Wing for every note and ML-DSA for nodes and checkpoints. ZSilent, ZKAPriv and the web wallet already use it. From block 10,000 payments carry proof v4, 3 to 10 times smaller, as a network upgrade: the chain continues. Zoka Quantic Mainnet launches in the first quarter of 2027 with this protocol.</p>
    <ul className="roadmap-list"><li><span>Now</span>Test the post-quantum pool in public: private payments, the three wallets, XMRig mining, short addresses, peer synchronization, the first network upgrade, signed releases, our own relays, an exchange kit and blocks that pay up to 64 miners.</li><li><span>2027</span>Frozen formats, reached by upgrades, and Zoka Quantic Mainnet in the first quarter. Mining pools: the official pool, without custody, is already done, ahead of schedule, live on the testnet since December 2026; a pool tab in ZSilent and support for Monero pool software come next. A bug bounty, the network reviewed by its team and its users, is already open, ahead of schedule, since December 2026.</li><li><span>2028</span>Decentralized mining in the style of P2Pool, with no pool operator, team checkpoints retired as the network grows, more metadata privacy, payment proofs and proof aggregation.</li></ul>
    <div className="flex flex-wrap gap-6"><a className="text-link" href="#docs/roadmap">See the full roadmap →</a><a className="text-link" href="#docs/papers">Read the whitepaper & litepaper →</a><a className="text-link" href="#docs/zsilent">Try the testnet →</a></div>
  </section>
</div>;
};

export default TechSection;
