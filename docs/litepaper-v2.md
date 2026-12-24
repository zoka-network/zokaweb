# Zoka Quantic — Litepaper

## Zero knowledge by default. Post-quantum cryptography built in.

Version 3.0 — the mainnet's parameters, revised 23 December 2026.

This is the short version of where ZOKA is going, written for people who do not want to read
a cryptography paper before deciding whether to care. If you want the full technical
document, read the **Whitepaper** instead.

---

## One project, two networks

**We are ZOKA QUANTIC:** a blockchain with zero-knowledge proofs and private payments by
default, with post-quantum cryptography built into the protocol. Your keys stay with you,
the payment is encrypted for its recipient, and the network verifies that it is valid
without reading its private contents. Hash-based STARK proofs show that each payment follows
the rules; X-Wing encrypts payments with classical and post-quantum cryptography; and nodes
and the team's checkpoints sign with ML-DSA, a post-quantum signature. All of this runs on the
testnet today.

The blockchain's public testing network is
**Zoka Quantic Testnet**. **Zoka Quantic Mainnet** launches in the first quarter of 2027, and
this version sets down the rules it starts with: see **The mainnet at a glance**, below.

- **ZOKA has two networks, and both start from zero.** **Zoka Quantic Testnet** is for
  testing, with coins that have no value. **Zoka Quantic Mainnet** is the production network;
  it launches in the first quarter of 2027 with the protocol the testnet runs, and its coin is
  **ZOKA**. The two never mix.
- **Zenith laid the foundation.** Our first network is where we built and tested the node,
  the wallets, mining and the Tor connection with real users, and where we learned what had
  to change. Zoka Quantic is the evolution: a better chain, started from zero. Zenith was
  retired on 21 October 2026, and nothing from it moves to the new networks: no balances,
  no addresses, no history. There is no claim or swap.
- **Zoka Quantic Testnet is live** with the fully post-quantum pool. Its current chain,
  testnet v3, started on 11 November 2026, after an internal review; it replaced testnet v2
  (29 October) and the first testnet chain, and their test coins do not carry over. It is the
  last restart: since then the chain changes through upgrades announced for a block. The
  first, at block 10,000, made proofs three to ten times smaller.
- **Four ways in.** **ZSilent 5.5** is the official desktop wallet, with its own node.
  **ZKAPriv 4** is the Android wallet, and your phone makes the proof of every payment. The
  **web wallet** at wallet.zoka.network needs nothing installed. A **CLI miner** for Windows
  and Linux is there for people who prefer a terminal. The same 24 words open the same wallet
  in all of them. **One app per network:** at launch, ZSilent and ZKAPriv are the mainnet
  apps, and today's become ZSilent Testnet and ZKAPriv Testnet, so test coins and real ones
  never share a wallet.
- **Short addresses.** You share a short address, or its QR code, which any phone camera
  reads. On the mainnet it starts with **ZQ** and always has 63 characters; on the testnet it
  has 57. One wallet can have up to eight of them.
- **Mine with XMRig.** Zoka Quantic uses the same algorithm as Monero, so the popular XMRig
  miner mines through your own node, or through the official pool, where each block pays all
  its miners by their work. The pool's fee is 0% on the testnet and 1% on the mainnet. A
  **faucet** gives 10 test ZKA a day to try payments without mining.
- **No open ports, and Tor if you want it.** Nodes find each other through relays, Zoka's
  own and n0's public ones, with a connection that is encrypted with post-quantum
  cryptography. An optional Tor mode hides your IP address from peers and relays.
- **Ready for exchanges.** Deposit addresses with a customer code inside, and a wallet server
  that never pays a withdrawal twice, work on the testnet as they will on the mainnet. On the
  mainnet a deposit address is an ordinary `ZQ…` address with the customer's code in it.
- **Signed releases.** Every download comes with checksums signed with classical and
  post-quantum signatures at once.
- **The P2P Exchange is gone.** It was removed from the wallet and the node in October 2026.

---

## Why start from zero?

**A blockchain is forever.** Anyone can save a copy of it today and study it with whatever
computers exist in fifteen years. Quantum computers, if they become large enough, will open
some of the locks that protect today's payments. For a privacy network, that is not a future
problem: what those machines will read is being written now.

**The foundation taught us what to improve.** On Zenith, each private transaction showed which
earlier coin it was spending. Those fields did not directly reveal payment amounts or recipient
addresses, but anyone could link spent notes to earlier transactions. No quantum computer is
needed for this linkage. The earlier documents overstated the sender privacy provided by
Zenith.

**Fixing it means changing the shape of every transaction.** That is much cleaner on a new
chain than as a patch on top of an old one, so every coin on Zoka Quantic starts with the new
protection. We did it in steps: the first testnet made privacy post-quantum, testnet v2 made
the rest post-quantum too, and testnet v3 hardened it after an internal review. From there on,
the chain improves without starting over.

---

## How Zoka Quantic protects you (without the math)

1. **Who received the money.** A payment does not show its recipient. Only the recipient
   can recognise it, because it is locked with a combination of today's cryptography and a
   post-quantum mechanism, ML-KEM, standardized by NIST. The combination is intended to
   remain secure if either part holds, so even someone who knows your address and owns a
   quantum computer should not be able to find or read your payments.
2. **How much was sent.** Amounts stay hidden. The network still checks that nobody
   created money out of thin air, using zero-knowledge proofs, without ever seeing a number.
3. **Which coin you spent.** Instead of showing the coin it spends, a transaction carries a
   proof that says "I own a valid coin on this chain, and I have not spent it before". The
   network checks the proof without learning which coin it was. Timing and other
   information can still narrow the possibilities.
4. **That nobody spends what is not theirs.** The same proof shows that you hold the key to
   every coin you spend. It is built on hash functions, not on the elliptic curves a quantum
   computer could break, so it does not need a signature that such a machine could forge.
5. **A note for the recipient.** You can attach a short message (up to 512 bytes) that only
   the recipient can read.

**No secret setup.** The proofs are STARKs, which need no trusted ceremony: nobody holds a
secret that could print coins.

**What we are not claiming.** Zoka Quantic is not "quantum-proof". What we can say is
narrower and checkable: no part of a payment depends on the mathematics that quantum
computers are expected to break. The proofs are big: about 0.75 MB per payment.

---

## What defines the network?

- Private payments by default, with no optional transparent payment mode.
- Zero-knowledge spend proofs that do not publish the note being spent, with no trusted
  setup and no elliptic curves.
- Hybrid encryption intended to resist future quantum attacks on archived payments.
- RandomX proof of work, the same algorithm as Monero, designed for ordinary CPUs, with a
  difficulty that follows the network's real speed. XMRig works with it unmodified.
- Short addresses: 63 characters on the mainnet and 57 on the testnet, with a standard QR
  code. Behind each one there is a long address of about 1,760 characters that carries the
  keys; the network looks it up for you.
- Payments of the same few shapes: every payment spends two, four or eight coins and creates
  two, and pays the same fee as every other payment of its shape.

All of them run on the testnet today.

---

## The mainnet at a glance

These rules are written into the node today and fixed when the mainnet starts. After that, the
chain never restarts: every change is an upgrade announced for a block, tried on the testnet
first.

- **Coin: ZOKA.** 23 million at most: 5 million in the first block, for the project's treasury,
  and 18 million mined. On the testnet the same rules run with ZKA, which has no value.
- **A block every 2 minutes**, with up to 16 payments each: about 11,500 payments a day. The
  limit goes up, by an upgrade, when blocks are more than half full on average for a week.
- **Addresses** start with **ZQ** and always have 63 characters. Behind each one there is a
  long form, **ZQKEY…**, of about 1,760 characters, that carries the keys.
- **It opens at a fixed time.** The first block, with the premine, is made before the launch,
  and no later block can carry an earlier time. So nobody can mine cheap blocks before the
  start. The difficulty starts low and adjusts with every block; if many miners arrive at
  once, it catches up within an hour or two.
- **The smaller proofs from the first block.** Proof version 5 is the only one the mainnet
  accepts: version 4, the one the testnet switched to at block 10,000, with one more step that
  lets a full view key see every spend of its wallet. It weighs and takes the same.
- **The team's checkpoints, said plainly.** At launch, two of the team's three keys sign which
  chain is the canonical one. Within six months, three operators outside the team add their
  keys and a checkpoint needs four of six, so the team cannot sign one alone. As the chain
  grows, the team's checkpoints are retired altogether.
- **A treasury anyone can read.** The three treasury wallets publish their view keys at launch
  (more in **The token**, below).
- **Two values come on launch day:** the fingerprint (hash) of the first block and the opening
  time. Both are published with the release that carries them.

---

## The technology, without a wall of acronyms

- **Zero-knowledge proofs (STARKs):** prove a payment follows the rules without showing the
  private information used to make it. Zenith used Groth16, and the first testnet used Halo 2;
  since testnet v2, Zoka Quantic uses STARKs built with Plonky3 and the Poseidon2 hash, with no
  trusted-setup ceremony.
- **X-Wing:** encrypt each payment for its recipient with both classical and post-quantum
  cryptography. It protects the contents; the proof checks that the payment is valid.
- **iroh and QUIC:** how nodes talk. Every connection uses an encryption that mixes classical
  and post-quantum key exchange, and each node proves who it is with an ML-DSA signature.
  Relays, Zoka's own and n0's public ones, connect nodes behind home routers, so nobody opens
  a port. A relay or a peer can still see your IP address, unless you turn on Tor mode.
- **RandomX and Stratum:** CPU proof of work secures the chain, and XMRig mines through the
  node's Stratum service. Mining alone, a miner gets the reward for the blocks it finds; in
  the official pool, each block pays its miners in its own coinbase, and the pool never holds
  their coins.

These layers work together. None is a shortcut to "100% anonymity": your device, your
backup, public metadata and how you share your address still matter. Payment privacy is
the rule; perfect protection against every possible observer is not a promise we can make.

---

## The token — ZOKA on Zoka Quantic Mainnet

- There will only ever be **23 million ZOKA**.
- **5 million are a premine, issued when the chain starts.** We are saying it plainly
  because the first version of ZOKA had none, and you should not have to discover it in a
  file. This is **21.7% of the total cap**, paid in the chain's first block, whose amount is
  public. It is included in the 23 million.
- **The premine is the project's treasury**, in three wallets: **Development** 2.5 million,
  **Liquidity** 1.5 million for markets on exchanges, and **Community** 1 million for bug
  rewards, grants and contributors. Development frees 500,000 at launch for the work and its
  costs, and the other 2 million at most 83,333.33 a month for 24 months. That schedule is our
  published promise, not a rule of the network: the view keys are how you check it.
- **Anyone can read the treasury.** The three wallets publish their full view keys, which
  show what each one holds and every coin that leaves it but cannot spend. On the mainnet a
  full view key carries the wallet's nullifier key, so it sees every spend, even one made by
  modified software that left no record for it. The explorer has a
  treasury page that checks Development against its schedule, and it counts as circulating
  only what has been issued minus what the treasury holds. On the testnet the premine is test
  coins, like all the others.
- The other **18 million are mined**: 12 ZOKA for **1,051,200 blocks** (12,614,400 ZOKA),
  then 6 ZOKA for **897,600 blocks** (5,385,600 ZOKA). New coin issuance ends roughly
  **7.4 years** after launch at the target block time. Mining can continue for transaction fees.
- The target is a block every **2 minutes**; actual intervals vary. Newly mined coins
  require **60 blocks** of maturity (about two hours at that target). The premine is
  spendable from the next block, without that delay.
- Mining rewards are paid privately. The size of each block reward is public, so anyone can
  check how many ZOKA exist at any moment.
- Fees are public and the same for everyone: **0.0002, 0.0004 or 0.0008 ZOKA**, for a payment
  that spends two, four or eight coins. A simple payment costs 0.0002 ZOKA. The wallet shows
  the exact fee before you send.

1 ZOKA = 1,000,000 atoms. On the testnet, read ZKA wherever this section says ZOKA.

---

## How can you take part?

Start with **Zoka Quantic Testnet**. Its coins are for testing: they never become mainnet
coins. At the mainnet's launch, its apps and CLI miner are published on the same release
pages, signed with the same release key.

### 1. Use the official wallet

**ZSilent 5.5** includes the node and the wallet, for Windows, and a Stratum switch for
mining with XMRig:

> [github.com/zoka-network/zsilent-core/releases](https://github.com/zoka-network/zsilent-core/releases)

A new wallet gets a 24-word recovery phrase. Write it down offline: it is shown once. Check
every download against its release's `SHA256SUMS.txt` and its signature: the guide at
[zoka.network/#docs/verify](https://zoka.network/#docs/verify) shows how, with
`zoka release verify` or OpenSSL.

### 2. Mine from the terminal

The **CLI miner** packs the node and a few scripts, for Windows and Linux: one to create a
wallet, one to mine with XMRig, one to see your balance. It comes with a guide in English and
Spanish:

> [github.com/zoka-network/zokanetwork/releases](https://github.com/zoka-network/zokanetwork/releases)

Get XMRig from its official releases and check the SHA-256 of everything you download
against its release before running it.

### 3. The Android wallet

**ZKAPriv 4** is the Android wallet: your phone makes the proof of every payment in seconds,
and one PIN opens several wallets.

> [github.com/zoka-network/zkapriv/releases](https://github.com/zoka-network/zkapriv/releases)

### 4. The web wallet and the faucet

Open **[wallet.zoka.network](https://wallet.zoka.network)**: your words, your balance and your
proofs stay in your browser. Get 10 test ZKA a day at
**[faucet.zoka.network](https://faucet.zoka.network)**.

### 5. Build from source and contribute

Everything is open source, in Rust and Kotlin. Pull requests are welcome.

---

## Design objectives and limits

### What it does

- Hide who sent and who received a payment, and how much, including from a future quantum
  computer.
- Hide which coin each payment spends.
- Stop anyone, including someone with a future quantum computer, from creating coins or
  spending yours.
- Let anyone mine with an ordinary CPU.
- Let you verify everything yourself by running your own node.
- Work without an email, a phone number or a KYC document.

### What it does not do

- Recover funds if you lose your seed phrase. There is no support team and no password reset.
- Protect you from someone watching every internet cable on Earth in real time.
- Hide that *a* transaction happened, or its shape (two, four or eight coins in). Only the
  details are hidden.
- Reverse a payment. Sending to the wrong address has no undo.
- Small proofs. A payment still weighs about 0.75 MB.
- Change what Zenith, the rehearsal, already published. Its transaction history stays as it
  is.
- Run without trusting the team's checkpoints. Two of the team's three keys sign which chain
  is the canonical one, to prevent forks; those keys cannot create coins or spend yours.
  Within six months of the mainnet's launch, three operators outside the team add their keys,
  a checkpoint then needs four of six, and the team can no longer sign one alone. As the
  chain grows, the team's checkpoints are retired.
- Carry unlimited payments. The mainnet starts with up to 16 payments per block, about 11,500
  a day.

Anyone who promises perfect privacy in a payment system is selling something.

---

## Status today

- **Zoka Quantic Testnet** is live: testnet v3 since 11 November 2026, with ZSilent 5.5.0,
  ZKAPriv 4, the web wallet, the CLI miner, a faucet and the ZokaScan explorer. Proof v4,
  three to ten times smaller, took effect at block 10,000 as a network upgrade.
- **Done in November:** signed releases, Zoka's own relays and a kit for exchanges.
- **Done in December:** node 5.3.0, whose blocks can pay up to 64 addresses from block 25,000;
  node 5.4.1, which stores blocks in a compact binary format; and node 5.5.0, which fixes the
  mainnet's rules and binds its checkpoints to its first block.
- **Done ahead of schedule:** the official mining pool, planned for 2027, is live on the
  testnet since 18 December 2026. Each block it finds pays its miners in its own coinbase,
  so the pool never holds their coins.
- **Next, in 2027:** formats frozen on the testnet, a pool tab in ZSilent, support for Monero
  pool software, and a bug bounty in which the team and the users review the network.
- **Zoka Quantic Mainnet** launches in the first quarter of 2027; the exact date is announced
  a week before. Its public API will be api.zoka.network.
- **Zenith**, the rehearsal that led to Zoka Quantic, was retired on 21 October 2026; the
  first testnet chain on 29 October 2026, and testnet v2 on 11 November 2026.
- **Peer-to-peer operation.** Nodes discover and synchronize with peers through relays; no
  open router ports are needed.
- **macOS and iOS** wallets are planned for later.

---

## Where to learn more

- **Guides**: [Zoka Quantic Docs](https://zoka.network/#docs) covers ZSilent, ZKAPriv, the
  web wallet, private payments, recovery, CLI mining, XMRig, nodes, exchanges and
  troubleshooting.
- **Mining pool**: [Official testnet pool](https://testnet-pool.zoka.network), with a connection guide and worker statistics.
- **Downloads**: [Official clients](https://zoka.network/#download).
- **Explorer**: [ZokaScan](https://zokascan.cc): blocks, network charts, a public API, and
  your own balance by view key, opened inside your browser.
- **Whitepaper** (technical, with the mainnet's parameters): [Zoka Quantic Whitepaper](https://zoka.network/ZOKA_Quantic_Whitepaper.pdf)
- **Code**: [github.com/zoka-network](https://github.com/zoka-network) and
  [gitlab.com/zokanetwork](https://gitlab.com/zokanetwork).
- **Community**: [discord.gg/uZRPcNb3m7](https://discord.gg/uZRPcNb3m7)

> Verify what is true. Reveal nothing else.

— Natosh Zoka, core dev @ ZokaNetwork
