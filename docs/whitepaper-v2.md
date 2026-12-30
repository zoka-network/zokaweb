# ZOKA QUANTIC

## Zero Knowledge by Default, with Post-Quantum Cryptography — Version 3.0 (Mainnet Parameters)

**Status:** Revised on 23 December 2026 against the source code (node 5.5.0); the pool's
payout rule, on 29 December (node 5.6.3). This version fixes the parameters of
**Zoka Quantic Mainnet** (section 2.1). After its genesis they change
only through network upgrades at an announced height, tried on the testnet first. Two values
are set on launch day and published with the release that carries them: the hash of block 1
and the opening time. **Zoka Quantic**
is a blockchain with zero-knowledge proofs and private payments by default. Its private pool
is post-quantum by design: spends are proven with hash-based STARKs, notes are encrypted with
X-Wing, and nodes and checkpoints sign with ML-DSA-65. It has two separate networks, each
with its own genesis: **Zoka Quantic Testnet**, with test coins, whose current chain
(testnet v3) runs this protocol since its genesis on 11 November 2026 and changes through
network upgrades at an announced height instead of restarts, with the desktop wallet
ZSilent 5.5.0, the Android wallet ZKAPriv 4.2.3, a web wallet and a CLI miner for Windows and
Linux; and **Zoka Quantic Mainnet**, which launches in the first quarter of 2027 with this
protocol and the parameters of section 2.1. Two
earlier testnet chains were replaced: testnet v1 (23 to
29 October 2026) ran the Ironwood and Halo 2 design, and testnet v2 (29 October to
11 November 2026) the first version of the STARK pool. **Zenith**, ZOKA's first network, was
the foundation on which we built the node, wallets and networking (section 1); it was retired
on 21 October 2026. Nothing from those chains, their balances or their addresses carries
over.

Status labels used throughout:

| Label           | Meaning                                                          |
|-----------------|------------------------------------------------------------------|
| **Implemented** | Present in source and tested; does not imply a public binary for every platform. |
| **In development** | Being built.                                                   |
| **Live**        | Running on its public network.                                   |
| **Planned**     | Committed, not started.                                          |
| **Removed**     | Shipped before, no longer part of ZOKA.                          |
| **Retired**     | Ran before; no longer runs.                                      |
| **Dropped**     | Planned before, no longer needed.                                |

---

## Abstract

Zoka Quantic is a blockchain with zero-knowledge proofs and private payments by default.
Every transfer carries one STARK proof, built with Plonky3 over the Poseidon2 hash, showing
that the spender owns the notes it consumes, that they are in the commitment tree, that they
were not spent before and that inputs and outputs balance. No elliptic curve and no signature
take part in a spend. X-Wing combines classical and post-quantum encryption to seal each note
for its recipient. Nodes talk over QUIC with a hybrid X25519MLKEM768 handshake and
authenticate with ML-DSA-65, and the team's checkpoints carry Ed25519 and ML-DSA-65
signatures. A wallet encrypts each note for its recipient and proves the spend without
publishing the input note; the recipient scans and decrypts locally. Nodes validate the
rules without needing the private payment contents. Network transport and key custody are
part of this design, with their distinct limits stated below. This is what we mean by
privacy from end to end; it is not a claim of perfect anonymity against every observer.

A public ledger is permanent. Anyone can store it today and analyse it with whatever
computers exist in fifteen years. For a privacy chain, a future quantum computer is
therefore not a future problem: what it will be able to read is being written now.

Zoka Quantic builds on the experience of Zenith with a new protocol and chain. Its rule is
simple: **post-quantum privacy and validity from the genesis block**. Privacy covers who
received a payment, how much, and which note each transaction spent. Validity means that
nobody can create coins or spend what is not theirs. Testnet v1 made privacy post-quantum
first, with X-Wing, while validity still rested on discrete logarithms. Testnet v2 closed
that gap: the soundness of a spend rests on hash functions. Testnet v3 hardened the pool
after an internal review: fixed payment shapes and exact fees, several addresses per wallet,
incoming view keys, and checkpoints signed by two of three keys.

The order was deliberate. A break of privacy reaches backwards over every transaction
already on a chain, and nothing can undo it, so privacy had to be post-quantum first. A
break of validity can only be exploited once a large quantum computer exists, so it could be
closed second — and it had to be closed before the mainnet holds anything of value.

Zoka Quantic does **not** claim to be "quantum-proof". It claims something narrower that can
be checked: no part of a spend depends on discrete logarithms.

The design combines:

1. **A STARK pool**: notes are Poseidon2 commitments, nullifiers come from a keyed Poseidon2
   function, and one STARK per transaction proves ownership, membership, 64-bit ranges and
   balance. There is no trusted setup and no spend-authorization signature (section 4.2).
2. **X-Wing note envelopes**: X25519 and ML-KEM-768 (NIST FIPS 203), with
   ChaCha20-Poly1305 (section 4.3).
3. **Addresses** carrying the owner's digest and an X-Wing key: about 1,760 characters,
   shared as a **short address** that the nodes resolve: on the mainnet `ZQ…`, always 63
   characters, with room for an exchange's customer code; on the testnet 57 characters
   (section 4.4).
4. **ML-DSA-65** (NIST FIPS 204) node identities, bound to each hybrid TLS connection, and
   hybrid Ed25519 + ML-DSA-65 checkpoints (section 4.7).
5. **A coinbase without a proof and a compact state commitment**: a few kilobytes per block
   reward and a few hundred bytes of state per block (sections 6 and 7).
6. **Network upgrades at a height**, never restarts: proof v4, three to ten times smaller,
   took effect at block 10,000 on the testnet, and the mainnet uses it from block 1
   (section 4.8).

Consensus is RandomX proof of work (`rx/0`, which XMRig mines unmodified through a Stratum
server built into the node) with a 120-second target, ASERT difficulty and chain selection
by accumulated work. The token is **ZOKA** on the mainnet (**ZKA** on the testnet), capped
at 23,000,000, of which 5,000,000 are issued at genesis as the project's treasury, in
wallets anyone can read (section 8).

---

## 1. Our Foundation and Why a New Chain

**Zenith laid the foundation.** Our first network, Zenith, is where the node, the wallets,
CPU mining and the Tor transport were built and run with real users. It also showed what had
to change, and the reasons below are what it taught. Zoka Quantic does not patch Zenith: it
is a new protocol and chain built with that experience. Zoka Quantic is the blockchain's
identity; a new genesis does not erase where its implementation came from.

**From Groth16 to Halo 2 to STARKs.** Zenith combined Groth16 zk-SNARKs, commitments and
ring-based spending. Its proving parameters came from a single operator, and its transaction
format exposed the spend graph (below). Testnet v1 replaced that construction with
Ironwood's action circuit and Halo 2, which needs no trusted setup and keeps the consumed note
inside the proof, and sealed every note with X-Wing. Privacy became post-quantum; validity
did not, because Halo 2 and its spend signatures rest on discrete logarithms. Testnet v2,
started from zero on 29 October 2026, took the next step: a pool whose proofs rest on hash
functions only (section 4.2). Testnet v3, started on 11 November 2026, hardened it after an
internal review, and it is the last restart: since then the chain changes through upgrades at
an announced height, as it did when proof v4 took effect at block 10,000.

**Historical privacy cannot be repaired retroactively.** Every output on the Zenith chain was
created with classical key agreement. Changing the rules from some block onward would leave
every earlier output readable to a future quantum adversary, forever. A new genesis lets
every output be born under the new rules.

**Zenith published which note each transaction spent.** In October 2026 we found that the
Zenith private-transaction format carries, in the clear, the commitment and the one-time
public key of every note it consumes. An inspection recorded on 11 October 2026 of a
25,204-block local chain snapshot found that its 254 private
transactions publish 834 spent notes; only 254 of them sit inside a ring signature, one per
transaction; and 559 can be linked directly to the output that created them. Amounts and
recipient addresses are not directly published by those fields; off-chain information can
still identify participants. The transaction graph is exposed, and no quantum computer is
needed to see it. The ring signature does not help, because the real input is published next
to the ring. This was a design error of version 1; section 4.2 is how Zoka Quantic removes it.

**New formats are cleaner at genesis.** Each step changed everything a transaction contains:
the proof system, the note format and the addresses. That is simpler on an empty ledger than
as a fork of a live one, and every output is born under the same rules.

**Two networks, never mixed.** Zoka Quantic Testnet and Zoka Quantic Mainnet each have their
own chain id, protocol identifier, seeds, ports and data folder, and a node of one cannot join
the other. Zenith was retired on 21 October 2026, testnet v1 on 29 October 2026 and
testnet v2 on 11 November 2026. Their
coins **do not migrate**: there is no balance claim or conversion, and each network starts
with its own genesis allocation.

---

## 2. Scope and Status

| Component | Status |
|---|---|
| STARK pool transactions: hash-based notes and nullifiers, one proof per transaction for ownership, membership, ranges and balance; fixed shapes of two, four or eight inputs and two outputs, with an exact fee | Live on the testnet |
| Proof v4, a narrower circuit three to ten times smaller (section 4.8) | Live since block 10,000 (26 November 2026), as a network upgrade |
| X-Wing note envelopes, v2 addresses, 57-character short addresses, up to eight addresses per wallet and the nodes' address directory | Live on the testnet |
| Mainnet addresses: one public form `ZQ…` of 63 characters, with the customer code inside, and the full `ZQKEY…` | Implemented in the released node; live from the mainnet genesis |
| Full and incoming view keys | Live |
| Integrated addresses for exchange deposits and a JSON-RPC wallet server (`zoka quantic-pq-wallet-rpc`) | Released (5.1.1) |
| Coinbase without a proof (public value, hidden owner) and compact state commitments | Live on the testnet |
| XMRig-compatible proof of work (`rx/0`) and a Stratum server in the node | Live; XMRig has mined every testnet chain since its block 1 |
| ASERT difficulty, chain selection by work, timestamp rules | Live |
| QUIC transport (iroh) with mandatory hybrid TLS and ML-DSA-65 node identities; seeds pinned by key; Zoka's own relays next to n0's | Live |
| Optional Tor mode | Live (node 4.0.3 and later) |
| Hybrid Ed25519 + ML-DSA-65 checkpoints signed by two of three authority keys | Live |
| Wallet command line (`zoka quantic-pq-wallet`) and the CLI miner for Windows and Linux | Released (5.1.1) |
| ZSilent, the official desktop wallet | Released (5.5) |
| ZKAPriv, the Android wallet, proving on the phone | Released (4.2) |
| The web wallet, proving in the browser | Live at wallet.zoka.network |
| Releases signed with a hybrid Ed25519 + ML-DSA-65 release key | Live since 5.1.0 |
| Zoka Quantic Testnet v3 genesis and its three seeds | Live since 11 November 2026 |
| Blocks that pay up to 64 addresses, split by weight (`--share-to` on a node's Stratum) | Live from block 25,000 (node 5.3.0) |
| Blocks stored in a compact binary format (zstd) and the mempool kept on disk | Released (5.4.1) |
| The official mining pool without custody: each block it finds pays its miners in its own coinbase | Live on the testnet since 18 December 2026 (testnet-pool.zoka.network), with a 0% fee; planned for 2027, done ahead of schedule. Its fee on the mainnet is 1% |
| Support for Monero pool software (fetch work, submit blocks) and a pool tab in ZSilent | Planned |
| Decentralized shared mining (P2Pool-style), with no pool operator | Planned, after the mainnet |
| Aggregating the proofs of a block | Planned, after the mainnet |
| Code-signed (Authenticode) Windows binaries | Planned |
| Zoka Quantic Mainnet parameters (section 2.1): chain id, coin, addresses, difficulty start, opening time, checkpoints bound to the genesis | Frozen in the released node (5.5.0) |
| Mainnet builds of ZSilent, ZKAPriv, the web wallet and ZokaScan, one app per network | Implemented; published at launch |
| Zoka Quantic Mainnet genesis | Target: Q1 2027 |
| Multi-party trusted-setup ceremony | Dropped: STARKs have no trusted setup |
| The first STARK pool format (testnet v2) | Retired, 11 November 2026 |
| Ironwood and Halo 2 transactions (testnet v1) | Retired, 29 October 2026 |
| P2P Exchange (ZKA for USDT) | Removed, October 2026 |
| Zenith, the rehearsal network | Retired, 21 October 2026 |

The mainnet genesis is planned for the first quarter of 2027; the exact date is announced a week before.

### 2.1 Zoka Quantic Mainnet: the Frozen Parameters

These values are compiled into the released node and fixed by the mainnet's genesis. After
it, none of them changes by restarting the network: each change is a network upgrade at an
announced height, tried on the testnet first (section 4.8).

| Parameter | Zoka Quantic Mainnet | Testnet v3, for comparison |
|---|---|---|
| Chain id | `zoka-quantic-mainnet`, with no version number: it never restarts | `zoka-quantic-testnet-v3` |
| Coin | **ZOKA**; 1 ZOKA = 1,000,000 atoms | ZKA |
| Supply | 23,000,000: a 5,000,000 premine in block 1 and 18,000,000 mined (section 8) | The same, in test coins |
| Block 1 | Pays the premine; fixed in the binary by its hash, published on launch day | Fixed since 11 November 2026 |
| Opening time | Fixed in the binary with block 1: no block after the genesis may be dated earlier | None |
| Target block time | 120 seconds | 120 seconds |
| Proof of work | RandomX (`rx/0`, mined with XMRig), with a seed derived from the chain id | The same, with its own seed |
| Difficulty | ASERT anchored at block 2, half-life 30 minutes, starting at 16 bits, floor 12 bits | Anchored at block 1, half-life one hour, starting at 14 bits |
| Timestamps | Later than the median of the last 11 blocks, at most 30 minutes ahead of the node's clock | At most two hours ahead |
| Payments per block | Up to 16 besides the coinbase, about 11,500 a day; at most 32 MiB of transactions | The same |
| Payment shapes and fee | Two, four or eight inputs and two outputs; exactly 100 atoms per input | The same |
| Memo | 512 bytes, encrypted with the note | The same |
| Anchor window | 30 blocks | The same |
| Coinbase | Up to 64 outputs from block 2; spendable 60 blocks later | Up to 64 from block 25,000 |
| Proof | Version 5 from block 1: version 4's circuit with nullifiers from a nullifier key (section 4.2); versions 3 and 4 are never valid | Version 4 from block 10,000 |
| Addresses | Public `ZQ…`, always 63 characters, with the customer code inside; full `ZQKEY…`, about 1,760 characters | `zqtest2…` (57), deposit addresses `zqtesti2…` |
| View keys | `zqview2…`, carrying the nullifier key, so it sees every spend of its wallet; incoming only, `zqviewin2…` | `zqtestview2…`, `zqtestviewin2…`, with no nullifier key |
| Note encryption | X-Wing (ML-KEM-768 + X25519) | The same |
| Checkpoints | Hybrid Ed25519 + ML-DSA-65; two of three team keys at launch, four of six within six months; every signature binds the hash of block 1 | Two of three team keys |
| Network | P2P protocol `/zoka/quantic-stark/3`, whose handshake refuses another chain; local API on port 9240 | Local API on port 9140 |

**Why an opening time.** ASERT measures how far the chain runs ahead of or behind its
schedule, counted from the time of block 2. Block 1 is mined before the launch, so the
schedule cannot start there. And if block 2 could carry any time after block 1, whoever
mined it first could date it a second later: the chain would appear hours behind and the
difficulty would fall to the floor. The opening time closes that gap. Until 30 minutes before
the opening, nodes do not build block 2; from then on they date it at the opening time. A
block dated earlier is invalid. Whoever mines before the opening runs ahead of schedule, and
ASERT raises the difficulty (section 7.1).

**Why 16 bits and 30 minutes.** In a rehearsal of the mainnet, one PC mining with XMRig on two
threads stayed close to the 120-second target at 16 bits; on the testnet, the network reaches
that level whenever a miner with XMRig joins. A low start costs little and corrects itself; a high
one could leave the chain still on launch day. With a half-life of 30 minutes, half the testnet's, a large miner
who arrives or leaves moves the block time for half as long, and a block dated 30 minutes
ahead makes the next one at most twice as cheap.

**Checkpoints bound to the genesis.** A mainnet checkpoint signs
`"zoka-signed-checkpoint-v3-genesis"`, the chain id, the hash of block 1, the height and the
block's hash, separated by `0x1f` bytes. A signature made over another block 1, such as a
rehearsal's, is not valid on the mainnet (section 7.4).

The seeds are listed in the mainnet's own manifest, compiled into the binary and pinned by key
like the testnet's (section 7.2), and are added before the launch.

---

## 3. Threat Model

Zoka Quantic is designed to defend against:

1. A passive observer of the public chain, including anyone indexing block data.
2. **A future observer with a cryptographically relevant quantum computer** analysing the
   archived chain ("harvest now, decrypt later"). That observer must not learn who received
   an output, how much a transfer carried, or which note a transaction spent, even if it knows
   the recipient's address.
3. **The same quantum adversary trying to forge.** It must not be able to create coins or
   spend outputs it does not own: spends are proven with hash-based STARKs, not with
   discrete-logarithm assumptions.
4. A node operator who reads all relayed traffic, or who serves blocks to a wallet.
5. An adversary holding the encrypted wallet file without its password.

It does **not** defend against:

1. **A break of its hash assumptions.** Validity rests on Poseidon2 and on the soundness of
   the STARK (FRI). The security level of section 4.1 is an estimate under the chosen hash
   assumption, not a proof; a cryptanalytic advance against Poseidon2, or a flaw in ZOKA's
   circuit, could allow forgery.
2. A global passive adversary watching both ends of every network link in real time.
3. A user who gives the same address to separate off-chain identities. Whoever receives the
   address can connect those identities off chain. Payments to it remain unlinkable on chain.
4. A compromised recovery phrase or spending key. There is no recovery backdoor.
5. Local disk compromise combined with knowledge of the wallet password.
6. Holders of enough authority keys to meet the threshold (two of three at launch, four of
   six within six months on the mainnet) choosing which valid chain is canonical
   (section 7.4). Those keys cannot make an invalid block valid.

---

## 4. Cryptographic Stack

### 4.1 Primitives

| Primitive                         | Use                                         | Against a quantum computer |
|-----------------------------------|---------------------------------------------|----------------------------|
| STARK (Plonky3, FRI with zero-knowledge hiding) over the 31-bit KoalaBear field and its degree-4 extension, with Keccak for its commitments | Spend validity: ownership, membership, nullifiers, 64-bit ranges, balance | Hash-based, no trusted setup: quantum search reduces margins only |
| Poseidon2 over KoalaBear (width 32) | Note commitments, commitment tree, nullifiers, owner derivation, inside the proof | Hash function: quantum search reduces margins only |
| Keccak-256                        | The proof's FRI Merkle commitments and Fiat–Shamir transcript (since testnet v3) | Hash function: quantum search reduces margins only |
| X-Wing: X25519 + ML-KEM-768 (FIPS 203), draft revision 10 | Note envelopes                 | Intended to stay secure if either component holds |
| ChaCha20-Poly1305                 | Note ciphertexts                            | Symmetric, 256-bit keys |
| BLAKE2b and BLAKE3                | Address checksums and short addresses, key derivation, transaction digests, state commitment | Quantum search reduces margins only |
| ML-DSA-65 (FIPS 204)              | Node identities, signed into each connection | Post-quantum signature |
| X25519MLKEM768 (TLS 1.3)          | Every connection between nodes              | Hybrid: confidential if either part holds |
| Ed25519 + ML-DSA-65               | Checkpoint signatures (one pair per authority key) and the release signature | Both required; ML-DSA is the post-quantum component |
| Argon2 + AES-256-GCM              | Wallet file encryption                      | Password entropy, parameters and implementation remain critical |
| RandomX                           | Proof of work                               | No claim of immunity to quantum mining advantage |

These are properties of the primitives; the sections below describe how Quantic combines
them in each spend.

### 4.2 STARK Pool Transactions — Live on the testnet

A note and the values derived from it:

```
note   = { owner, rho, rcm, value }          owner = H(OWNER, spending key)
hide   = H(HIDE, owner || rcm)
cm     = H(NOTE, rho || value || hide)
nf     = H(NULLIFIER, spending key || rho)                        testnet

nk     = H(NULLIFIER_KEY, spending key)                           mainnet
nf     = H(KEYED_NULLIFIER, nk || rho)
```

`H` is Poseidon2 over KoalaBear, with the domain and the network in every message. The
commitment `cm` enters the note-commitment tree; the nullifier `nf` is published when the
note is spent. Without the spending key, or on the mainnet the nullifier key `nk`, a
nullifier cannot be linked to its note.

**The nullifier key, on the mainnet.** The mainnet takes the nullifier from `nk`, a key
derived from the spending key with its own domain, and its full view key carries `nk`
(section 4.4). Whoever holds that view key recomputes the nullifier of every note it opened,
so it sees each spend on the chain, including a payment that left no record for the wallet's
outgoing key, as modified software could build. `nk` cannot spend: spending still needs the
spending key behind the owner, which the proof checks. This is what lets the treasury's
published view keys show every coin that leaves the treasury (section 8). The testnet keeps
its formula: a chain whose notes are already spent cannot change how nullifiers are derived
without opening the door to double spends.

**`rho` is never chosen.** Output `i` of a transfer takes `rho = H(RHO, first nullifier || i)`,
and the circuit enforces it; output `i` of the coinbase at height `h` takes
`rho = H(COINBASE_RHO, h || i)`, recomputed by every node. The first nullifier of a transfer
is spent once and heights do not repeat, so no two notes of a chain share a `rho`, or
therefore a nullifier. An earlier draft let the sender choose `rho`, which would have let a
malicious sender make two notes with one nullifier (the "Faerie Gold" attack Zcash fixed
after Sprout). The hiding of the owner and the amount comes from `rcm`, random inside `hide`.

A transfer spends two, four or eight notes and creates exactly two. A wallet that needs fewer
inputs pads them with notes worth nothing, which the circuit exempts from the membership
check, so the shape of a payment says little about the wallet that made it. It publishes a
**statement**: version, network, an anchor (a recent root of the commitment tree), the
nullifiers, the new commitments, the fee and a 32-byte digest of the transaction's other
effects, which binds the proof to its envelopes. One STARK proof shows, for the whole
transaction, that:

1. the spender knows the spending key behind the owner of every spent note;
2. every spent note is a leaf of the tree under the anchor;
3. every nullifier is correctly derived from its note and that key (on the mainnet, through
   the nullifier key derived from it);
4. every new commitment is well formed, with its `rho` derived from the first nullifier;
5. every value fits in 64 bits, and the spent value equals the created value plus the fee.

Authorization is inside the proof: there is no signature in a spend, so nothing in it rests
on an elliptic curve. The proof hides its witness with FRI's zero-knowledge mode.

**Measured on a PC, with proof v4:** a payment with two inputs is about 0.74 MB and takes
about 1 s to prove; the largest shape, eight inputs, is about 0.79 MB and takes about 5 s.
Verifying takes 0.1 to 0.2 s. The mainnet's version 5 measures the same. A 32-bit phone proves the two-input shape in about 6 s. Proofs
still dominate the size of every transaction; section 4.8 covers how they shrank.

**No trusted setup.** A STARK needs no secret parameters. There is nothing to generate in a
ceremony and nothing an operator could keep.

### 4.3 X-Wing Note Envelopes — Live on the testnet

Every output carries an envelope for its recipient. The wallet encapsulates to the recipient's
X-Wing key, which travels in the address (1,120-byte ciphertext), derives a symmetric key from
the shared secret, and seals the note's opening and a fixed-size 512-byte memo with
ChaCha20-Poly1305. The recipient decapsulates with its secret key, decrypts, and accepts the
note only if it rebuilds the published commitment. A second ciphertext, sealed with the
sender's outgoing key, lets the sender recover what it sent; without that key it reveals
nothing.

- Anyone who knows an address can compute nothing from it that opens its notes: the X-Wing
  secret key never leaves the wallet.
- The hybrid's shared secret is intended to remain secure if either X25519 or ML-KEM-768
  holds. The X-Wing specification is a work-in-progress IETF draft; ZOKA pins revision 10
  and its test vectors.
- Every memo has the same size, so its length reveals nothing.

### 4.4 Keys and Addresses — Live on the testnet

Every key derives from the wallet's 24-word recovery phrase, which encodes a 32-byte seed:

```
spending key = derived from (seed, network, account)
view seed    = BLAKE2b("ZokaPQViewKey2__", seed || network || account)
X-Wing key   = the X-Wing key pair generated from the view seed
outgoing key = BLAKE2b("ZokaPQOutKey2___", seed || network || account)
owner        = H(OWNER, spending key)                      16 field elements, 64 bytes
```

The network takes part in every derivation, so the same phrase gives unrelated wallets on
each network. An address is:

```
payload  = 0x02 || network || owner (64 bytes) || X-Wing key (1,216 bytes)
checksum = first 4 bytes of BLAKE2b-256("ZokaPQAddress2__", prefix || payload)
address  = prefix || Base58(payload || checksum)                 about 1,760 characters
```

What wallets show and share is a **short address**, a fingerprint of the full one. On the
mainnet it is the **public address**, which also carries a customer code:

```
digest   = BLAKE2b-256("ZokaPQShort2____", the full address as written)

mainnet:
public   = "ZQ" || Base58(0x01 || digest (32) || code (8, big-endian) || checksum (4))
checksum = first 4 bytes of BLAKE2b-256("ZokaPQPublicZQ1_", "ZQ" || 0x01 || digest || code)
                                                                 always 63 characters
testnet:
short    = prefix || Base58(digest || first 4 bytes of BLAKE2b-256("ZokaPQShortSum2_", prefix || digest))
                                                                 57 characters
```

A wallet's own mainnet address has code 0; a code other than 0 is a deposit address (below).
The version byte keeps the Base58 part at 61 characters for any digest and code, so every
mainnet address has the same length.

- A short address carries no key: to pay it, a wallet asks its node for the full address and
  checks it against the digest before paying. The digest covers every character of the full
  address, so nobody can keep a real address's visible beginning and swap in their own key.
- **The directory.** Nodes keep a directory of full addresses. A wallet publishes its own
  with an Argon2id stamp against spam. Each outgoing session pushes the node's own records
  and the ones it stored recently, at most 30 per minute per connection, and a node asks its
  peers for a short address that someone is waiting for. The directory is kept by the nodes,
  not by consensus, and the full address works everywhere.
- The checksum covers the network prefix: a testnet address does not decode as a mainnet one.
- Prefixes: on the mainnet `ZQ` for the public address and `ZQKEY` for the full one, so nobody
  takes the long form for the address to share; `zqtest2` on the testnet and `zqregtest2` on
  local test networks, for both forms. Mainnet addresses are Base58 and mix upper and lower
  case; testnet addresses are lowercase.
- **Several addresses per wallet.** One phrase gives up to eight addresses (accounts 0 to 7):
  payers of two of them cannot tell they paid the same wallet. A payment can spend notes of
  any of them, and its change returns to the first. Each address carries its X-Wing key, so
  whoever receives one can link to it, off chain, the payments they know about.

**Deposit addresses.** An exchange gives each customer one string with its own short address
and that customer's code. On the mainnet it is the public address itself, with a code other
than 0; there is no separate form. The testnet keeps the integrated form its wallets already
show:

```
payload    = 0x01 || short-address digest (32 bytes) || code (64-bit, big-endian)
checksum   = first 4 bytes of BLAKE2b-256("ZokaPQIntegr2___", prefix || payload)
integrated = prefix || Base58(payload || checksum)            zqtesti2, zqregtesti2
```

The payer's wallet resolves the short address as usual and writes `zoka-tag:<code>` at the
start of the encrypted memo, so only the exchange reads the code. On the chain such a payment
looks like any other. Two addresses of one wallet with different codes share their beginning
and differ at the end, so whoever sees both can tell they belong to the same owner, as with
Monero's integrated addresses. **Zoka ID**, the visual fingerprint the wallets show next to an
address, is computed over the whole public address, code included, so each deposit address
has its own. The exchange's wallet server (`zoka quantic-pq-wallet-rpc`, JSON-RPC 2.0)
lists deposits by code and makes withdrawals idempotent by request id.

**View keys.** A wallet can export a view key (node 4.0.2 and later):

```
testnet:
payload  = 0x01 || network || owner (64 bytes) || view seed (32) || outgoing key (32)
mainnet:
payload  = 0x02 || network || owner || view seed || outgoing key || nullifier key (64)

checksum = first 4 bytes of BLAKE2b-256("ZokaPQViewKeyC2_", prefix || payload)
view key = prefix || Base58(payload || checksum)          zqview2, zqtestview2, zqregtestview2
```

- It opens every note sent to the wallet (the X-Wing key and the owner) and every output of
  the wallet's own transfers (the outgoing key, which seals all of them). A wallet's balance is
  therefore exact: what it received, minus the outputs and fee of each transfer it made.
- It **cannot spend**: spending needs the spending key behind the owner, which the view key
  does not carry.
- On the testnet it cannot tell on its own which notes are spent: a nullifier needs the
  spending key, so it infers the spends from the wallet's transfers. On the mainnet it carries
  the nullifier key (section 4.2): it reads the scan pages with nullifiers (`/scan2`) and sees
  every spend of the wallet, whether or not the payment declared it.
- Whoever holds it sees every payment of the wallet, past and future. It cannot be revoked;
  the only remedy is to move the coins to a new wallet.
- **Incoming view keys** (`zqviewin2`, `zqtestviewin2`, `zqregtestviewin2`; payload
  `0x01 || network || owner || view seed`) carry no outgoing key: they show what the wallet
  received, with amounts and memos, and nothing it sent, nor its balance. They suit an
  accountant or a shop's payment page.
- **Scanning without telling anyone.** Nodes serve every output of the chain in pages of 100
  blocks, without proofs (`/scan` and `/scan2`, section 7). ZokaScan opens them with the view key inside
  the browser, compiled to WebAssembly from the same code as the node, so the server learns
  that someone downloaded the pages every visitor downloads, and nothing about the wallet.

### 4.5 Wallet Scanning — Live on the desktop, phones and the web

ZSilent and the CLI miner keep a copy of the chain for their wallets, synchronized from the
local node over the same authenticated QUIC connection, and validate it like a node. The
wallet tries every envelope with its X-Wing key, rebuilds the commitment tree to prove its own
notes' membership, and detects its spends by nullifier. Nothing about which notes are the
wallet's leaves the computer.

**Light wallets.** ZKAPriv on Android and the web wallet in a browser read the same public
scan pages as everyone, check each page against its block header and the latest signed
checkpoint, keep the commitment tree in their own state and prove their payments on the
device. The node that serves the pages learns which pages were downloaded, the same ones every
wallet downloads, and nothing about which outputs are the wallet's. With proof v4 a 32-bit
phone proves the largest shape in under half a minute, with about 100 MB of memory.

### 4.6 What Testnet v1 Ran — Retired

Testnet v1 used Ironwood transactions through the unmodified `orchard` crate: Halo 2 proofs
on the Pasta curves, RedPallas spend-authorization signatures and value commitments on
Pallas, with X-Wing envelopes in place of Orchard's key agreement. Its privacy was designed
to be post-quantum; its validity was not. Its notes used the recoverable format proposed in
ZIP 2005, a possible path for owners if discrete-logarithm validity ever had to be disabled.
Testnet v2 replaced the whole spend with the STARK pool, so no note depends on that path, and
the mainnet launches with the pool.

### 4.7 Hybrid Signatures and Node Identities — Live

**Checkpoints.** Chain checkpoints (section 7.4) carry, for each authority key that signed,
an Ed25519 and an ML-DSA-65 signature over the same domain-separated message, which includes
the chain id. A verifier requires both halves of every signature and a threshold of keys: two
of three on testnet v3 and at the mainnet's launch. Only the public halves of the keys are
compiled into the binaries, and the chain id in the message keeps a signature for one chain
from being valid on another. The mainnet has keys of its own, made in a key ceremony before
the launch, and its message also carries the hash of block 1 (section 2.1).

**Releases.** Every release publishes its list of SHA-256 checksums with a signature made with
Zoka's release key, Ed25519 and ML-DSA-65 at once: both halves must verify, so forging one
requires breaking both. `zoka release verify` (5.1.1 and later) and OpenSSL 3.5 check it.

**Node identities.** Every node has an ML-DSA-65 key, stored encrypted. On every connection
the serving node signs a message bound to that TLS connection and to the chain, so a
signature cannot be replayed on another connection. A seed is pinned by its iroh endpoint id
and the BLAKE3 fingerprint of its ML-DSA key. iroh's own endpoint identity is classical
(Ed25519); the ML-DSA signature complements it.

Signatures authenticate the publisher; they do not replace block validation.

### 4.8 Proof Size and Network Upgrades — Live

The proof of testnet v3's first two weeks (version 3) copied the whole witness into constant
columns, so a payment weighed 2.59 MB with two inputs and 7.85 MB with eight. **Proof v4**
proves the same statement under the same rules with a narrower trace: about 0.74 MB with two
inputs and 0.79 MB with eight, two to three times faster, and with about 100 MB of memory for
the largest shape on a phone instead of 741 MB.

It took effect as a **network upgrade** at block 10,000 (26 November 2026). Nodes accept
version 4 proofs from that height on, and version 3 proofs only until 100 blocks after it, so a
payment built just before the switch is still mined. The chain continued without a restart,
and formats change this way from now on.

**Proof v5, the mainnet's.** Version 5 is version 4's circuit with one more step for each
input: it derives the nullifier key from the spending key and the nullifier from that key
(section 4.2). Its size and proving time are those of version 4: 736,631 bytes and 0.96 s for
two inputs, 795,793 bytes and 5.2 s for eight, on the same PC. The mainnet accepts only
version 5, from block 1; versions 3 and 4 are never valid there, and the testnet keeps
version 4. Aggregating the proofs of a block would shrink blocks
further, but recursion is not yet practical on an ordinary PC; it is planned after the
mainnet, as another upgrade.

---

## 5. What a Quantum Computer Could Do

| An adversary with a large quantum computer, reading the archived chain, could… | Zenith | Zoka Quantic (testnet and mainnet) |
|---|---|---|
| Test whether outputs belong to an address it knows | Yes | Not unless ML-KEM-768 is also broken |
| Read the amounts and memos of outputs to an address it knows | Yes | Not unless ML-KEM-768 is also broken |
| Link a spend to the note it consumes | Yes — already exposed without one | No: a nullifier needs the spending key, which is not in the address |
| Forge proofs or create coins, once the machine exists | Yes | Not unless Poseidon2 or the STARK's soundness fails |
| Spend others' outputs, once the machine exists | Yes | Same as the row above: authorization is inside the proof |

The Zoka Quantic column rests on the hash functions and on the STARK's soundness; quantum
search lowers the margin of every hash function. Testnet v1 had the first three
rows like today's testnet, and the last two like Zenith.

The version 1.0 whitepaper stated that past privacy would survive a quantum break. For Zenith
that is not true, and this table replaces it.

---

## 6. Transaction Format and Validation — Live on the testnet

**A transfer** publishes its statement (section 4.2), one envelope per output and the STARK
proof. Since testnet v3 it has no expiry: it stays valid while its anchor is one of the last
30 roots. A transaction can be at most 16 MiB. A block carries at most 16 payments besides
the coinbase and 32 MiB of transactions: about 11,500 payments a day. Each payment has one
recipient, so an exchange pays each withdrawal separately. The limit is raised by an upgrade,
tried on the testnet first, once blocks carry more than eight payments on average for a week.
The transaction id is
the BLAKE2b digest of everything but the proof, and the same value is the statement's binding
digest, a public input of the proof, so a proof cannot be moved to another transaction.

**Every node checks**, at mempool admission and again in every block (a miner can include
transactions that never entered a local mempool):

1. strict decoding, network and version;
2. shape: two, four or eight inputs and two outputs;
3. that the anchor is the commitment-tree root at one of the last 30 blocks of the same
   branch;
4. that no nullifier was spent before in that branch or repeats within the block;
5. that the fee is exactly the fee of the shape;
6. the STARK proof, in a version its height allows (section 4.8).

**Coinbase.** The first transaction of every block, without a proof. For each output it
publishes the `hide` value and the amount, and every node recomputes the commitment with the
coinbase `rho` of that height and checks that the amounts add up to exactly the block subsidy
plus the block's fees. It has one output, or, from block 25,000 on the testnet and from
block 2 on the mainnet, up to 64, each worth more than zero. It is under 4 KB per output,
mostly the X-Wing envelope for the recipient. The amounts are public; without `rcm`, `hide` reveals no owner, and knowing an address does not let
anyone recognize its coinbases. Coinbase notes can be spent 60 blocks later.

**Fees are public and uniform.** A transfer pays exactly 100 atoms for each input of its
shape: 0.0002, 0.0004 or 0.0008 ZOKA on the mainnet (ZKA on the testnet). The fee is exact,
not a minimum, because a fee of the payer's choosing would tell payers apart.

**The block's Merkle root** also commits to the number of transactions (since testnet v3), so
two different bodies cannot share one header.

**The state commitment.** Each block commits to the network, height, total issuance, the
number of notes, the root of the commitment tree and an accumulator of every nullifier spent:

```
accumulator = BLAKE3(previous accumulator || the block's nullifiers, sorted)
state root  = BLAKE3-XOF-512("ZOKA QUANTIC STARK state v3", committed values)
```

Nodes keep a record of a few hundred bytes per block, of any branch, and validate a branch
from those records and the canonical nullifier index. A side branch can therefore spend what
the canonical chain spent after the fork and win a reorganization, but never spend the same
note twice within itself.

---

## 7. Consensus and Network

### 7.1 Proof of Work and Difficulty — Live

ZOKA uses standard RandomX (`rx/0`, the algorithm Monero uses), designed for ordinary CPUs.
On Zoka Quantic the hashing blob is 76 bytes, laid out like Monero's, so XMRig and other
`rx/0` miners work unmodified:

```
blob  = 0x02 || timestamp (6) || where (32) || nonce (4) || what (32) || 0x00
where = SHA-256("zoka-quantic-pow-v2-where", chain id, previous hash, height)
what  = SHA-256("zoka-quantic-pow-v2-what", Merkle root, state root, extranonce)
```

The work covers the whole block body through the Merkle and state roots. The 64-bit header
nonce is `extranonce << 32 | nonce`: a miner changes the 32-bit nonce, and each Stratum
connection gets its own extranonce. The hash is compared with the target as a little-endian
number, as in Monero, and the RandomX key changes every 2,048 blocks. Nodes only verify
hashes, so they use RandomX's light mode (256 MB) and leave the 2 GB dataset to the miner.

**Stratum.** On the testnet the node does not mine by itself: a miner such as XMRig connects
to the Stratum server built into the node (`--stratum host:port`), which speaks the Monero pool
protocol. A miner logs in with its own address, full or short, and every block it finds pays it
in full; a login that is not an address mines for the node's own wallet. This is solo mining
through a node. The node recomputes every share's hash. XMRig 6.25 has mined every testnet
chain since its block 1.

**The official pool.** Since 18 December 2026 the team runs a pool on the testnet, at
testnet-pool.zoka.network: a node whose Stratum counts each miner's shares (PPLNS with a
credit account). Every block it finds pays each miner, in its own coinbase, what it is owed
(its credit plus its part of that block), the largest first, up to 16 outputs. Whoever does
not fit is paid in a later block, and a miner that stops is paid first, from 0.1 coins up.
The pool never holds its miners' coins. Its fee is 0% on the testnet and 1% on the mainnet, paid in
the same coinbase to a wallet of the pool whose view key is published. A miner logs in with
its short address and names each machine with `--rig-id` or the password.

- **Target block time:** 120 seconds.
- **Difficulty: ASERT** (`aserti3-2d`, the algorithm Bitcoin Cash adopted in 2020). If blocks
  arrive faster than the target, the difficulty doubles for every half-life the chain runs
  ahead of schedule; if nobody mines, it falls on its own. Targets are 256-bit numbers stored
  in Bitcoin's compact format, with a floor of 12 leading zero bits. On the testnet ASERT is
  anchored at block 1, with a one-hour half-life, and starts at 14 bits. Each testnet chain
  mined its block 1 at launch, so its schedule starts with the chain; when one ran ahead
  during its first hours, ASERT raised the difficulty accordingly. The mainnet's start is
  described below.
- **Chain selection by accumulated work.** Each block counts 2^256 / (target + 1) for the
  target it had to meet, so the selected chain is the one with the most expected
  computation.
- **Timestamps** must be later than the median of the previous 11 blocks and no more than
  two hours ahead of the receiving node's clock on the testnet, 30 minutes on the mainnet.
- Finality is probabilistic. There is no validator set and no stake; see section 7.4 for the
  team's checkpoints.

**The mainnet's start.** On the mainnet ASERT is anchored at block 2, with a half-life of 30
minutes, and blocks 1 to 3 ask for the initial difficulty of 16 bits. No block after the
genesis may be dated before the opening time fixed in the binary with block 1 (section 2.1),
so the time of block 2, where the schedule starts, can never be set back to make the first
blocks cheap. Whoever mines before the opening runs ahead of schedule, and ASERT raises the
difficulty. If many miners arrive at the opening, the first blocks come faster for an hour
or two, until ASERT catches up; faster blocks bring the schedule forward but add no coins,
since the reward is per block.

### 7.2 Transport — Live

Nodes talk over QUIC with **iroh**. Every connection between nodes negotiates
X25519MLKEM768 in both directions: a node refuses a classical handshake. The serving node
signs each connection with its ML-DSA-65 key (section 4.7). Relays, Zoka's own (relay1 and
relay2.zoka.network, since 5.1.1) and n0's public ones, together with n0's address lookup, let
nodes behind NAT reach each other and open direct paths, so nobody needs an open port, a
public IP address or Tor. A node uses the fastest relay, and each set backs up the other.

- **Seeds** come from a manifest compiled into the binary, pinned by endpoint id and key
  fingerprint. Testnet v3 has three: the team's PC and two servers with fixed public
  addresses, which also run Zoka's relays; one of the servers also listens behind an onion
  service for Tor mode. The mainnet has its own seeds and manifest, pinned the same way.
- **Peer exchange.** A node shares only peers it dialed and authenticated in the last day, up
  to 16 per answer, and dials and authenticates every peer it learns before storing it. It
  keeps up to 8 sessions with learned peers and accepts up to 64 inbound.
- **Validation is local.** A node validates every block it receives, whoever serves it, and
  follows the latest checkpoint before moving blocks.

The relays can see that two endpoints talk, and a direct path reveals IP addresses to the
peer. Hybrid TLS protects the contents, not this metadata. Address lookup still depends on
n0's DNS service. The recovery phrase and
spending keys stay in the wallet and are never required by peer discovery, a Stratum miner or
a block explorer.

**Tor mode, optional (node 4.0.3, ZSilent 4.0.5).** QUIC runs on UDP and Tor only carries
TCP, so the node carries its QUIC packets inside Tor streams: a stream transport, an iroh custom
transport that frames each datagram with its length. With `--tor` (a local Tor's SOCKS port) a
node has no UDP socket and no relay, announces nothing, uses a new transport identity each run,
and dials only seeds with an onion address. The seed listens behind an onion service. The hybrid
post-quantum TLS and the seed's pinned ML-DSA signature still run inside the circuit, since
Tor's own handshakes are not post-quantum. Each dialer sends a random 16-byte token in every
stream's hello, so when a circuit breaks and it dials again, the listener's QUIC keeps the same
path. It is off by default: syncing is slower, and a mined block takes seconds longer to spread.
If Tor cannot start, the node does not start.

**Public API.** A node can serve a second listener for explorers and light wallets
(`--public-api`): status, block summaries, per-block statistics, issued supply, network
samples, the latest checkpoint and the scan pages for view keys and light wallets. Besides
reading, it takes only what any peer could send: a proven payment, relayed like one from a
peer, and an address record with its stamp already found. It is rate-limited, and nothing in
it mines or signs. On the testnet ZokaScan and the web wallet use one at `api.zokascan.cc`;
the mainnet's public API is `api.zoka.network`. A node given the treasury's view keys
(section 8) also reports the treasury and the circulating supply.

### 7.3 Trusted Setup — None

STARKs have no trusted setup (section 4.2). Zenith's Groth16 parameters were generated by a
single operator, which means that operator could in principle forge proofs on Zenith. That
concern does not carry over to Zoka Quantic.

### 7.4 Team Checkpoints — Live; declared trust

Checkpoints say "at height H, the canonical block is this hash". The network has three
authority keys, on the team's PC and on two servers, and a checkpoint counts when two of them
sign it. Every block is signed once three more are on top of it, while the network confirms
that tip, so, with two agreeing authorities online, a payment is typically final about six minutes after its first block. Nodes carry the public keys compiled in and do not follow any branch that
contradicts the latest valid checkpoint, even one with more work. This prevents forks below
the checkpoint caused by old or faulty clients, a network partition, or someone with more hash
power trying to rewrite history.

This is explicit trust in the team, declared here like the premine. The keys decide
which valid chain is canonical. They cannot make an invalid block valid, create coins outside
the emission schedule or spend anyone's funds: every node still validates every block. One
lost or leaked key cannot sign a checkpoint alone, and the other two still can. If two leaked,
an attacker could hold the network on a valid branch of their own until a new binary replaces
the keys. If signing stopped, the network would continue by accumulated work.

Zoka Quantic Mainnet opens with the same rule: two of three team keys of its own, made in a
key ceremony before the launch, and every mainnet checkpoint also signs the hash of block 1
(section 2.1). Within six months of the launch, three operators outside the team add their
own keys and a checkpoint then needs four of six: the team's three keys are not enough, and
neither are the three outside keys. The change takes effect at an announced height, like any
network upgrade; the node already accepts up to eight signers and a new threshold at each
rotation. A guide for outside operators describes what running a key takes.

These checkpoints are a measure for a young chain, not a permanent part of it. As the chain
and its hashrate grow, the team's checkpoints are retired, with a public criterion and
through a network upgrade. Before that, exchanges get another rule for finality, since today
a deposit counts as final when a checkpoint covers it.

---

## 8. Token Economics — ZOKA on Zoka Quantic Mainnet

| Parameter                 | Value                                         |
|---------------------------|-----------------------------------------------|
| Symbol                    | ZOKA on the mainnet (ZKA on the testnet)      |
| Decimals                  | 6 (1 atom = 0.000001 ZOKA)                    |
| Maximum supply            | 23,000,000 ZOKA                               |
| Premine at genesis        | 5,000,000 ZOKA (21.7%), the project's treasury, spendable from the first block after genesis |
| Mined supply              | 18,000,000 ZOKA                               |
| Initial block reward      | 12 ZOKA                                       |
| Subsidy reduction         | After 1,051,200 mined blocks (about 4 years at 120 s) |
| Coinbase maturity         | 60 blocks                                     |
| Tail emission             | None                                          |

Emission schedule:

| Era | Reward  | Blocks    | Mined in era    | Total supply at end of era |
|-----|---------|-----------|-----------------|----------------------------|
| —   | Genesis | —         | —               | 5,000,000 (premine)        |
| 0   | 12 ZOKA | 1,051,200 | 12,614,400 ZOKA | 17,614,400 ZOKA            |
| 1   | 6 ZOKA  | 897,600   | 5,385,600 ZOKA  | 23,000,000 ZOKA            |

The genesis block pays the premine and no subsidy. The next 1,051,200 blocks pay
12 ZOKA each, the following 897,600 pay 6 ZOKA, and the subsidy is zero afterward, about 7.4
years after genesis at the target block time. Mining can continue for transaction fees; new
coin issuance ends. The node numbers the genesis as block 1, so the subsidy runs from block 2
through block 1,948,801. The testnet runs the same schedule with ZKA, test coins of no value.

**On the premine.** The version 1.0 whitepaper said "no premine, no founder allocation",
and Zenith had none. Zoka Quantic has one, and it is stated here plainly: 5,000,000 ZOKA, paid
in block 1. Block 1 itself is fixed in the release binaries by its hash, so a node accepts no
other block 1. Testnet v3's is
`397714b6a79d7988944bb71e5b869bffadcc7ea4031e323ea4e547a4acace94f`; the mainnet's is
published on launch day, with the release that fixes it. The premine is spendable from the
next block, with no lock-up and no maturity delay.

The premine is the project's treasury, kept in three wallets:

| Wallet      | Amount         | Use                                                        |
|-------------|----------------|------------------------------------------------------------|
| Development | 2,500,000 ZOKA | 500,000 at launch for the work and its costs; the other 2,000,000 released in 24 monthly steps of 83,333.33 |
| Liquidity   | 1,500,000 ZOKA | Markets on exchanges                                       |
| Community   | 1,000,000 ZOKA | Rewards for bugs found, grants and contributors            |

Block 1 pays the whole premine to Development, and three payments in the first blocks after
genesis move the shares of Liquidity and Community and Development's first 500,000. The three
wallets publish their **full view keys**: anyone can read what each one holds and every coin
that leaves it, in the explorer's Treasury page or in their own wallet. A view key cannot
spend. Development releases at most 83,333.33 ZOKA a month, counted from the first block after
genesis, and the explorer compares what has left it with that schedule. What Development
releases goes to the team's operations wallet, which pays for the work and is not one of the
three published wallets; each release shows up as a coin leaving Development. The schedule
is a published commitment, not a consensus rule: the view keys are what let anyone hold the
team to it. The circulating supply the explorer and the public API report is what has been
issued minus what the three wallets hold. Coins that leave a treasury wallet are spent like
any other note, with the same privacy.

These rules apply to Zoka Quantic Mainnet. On the testnet the premine is test coins of no
value, like all the others.

Block rewards are paid to private notes. Every coinbase amount is public, so emission can be
audited; the recipient is not.

---

## 9. Privacy Objectives — Zoka Quantic

### 9.1 What the Chain Hides

| Field                           | Mechanism                                              |
|---------------------------------|--------------------------------------------------------|
| Recipient                       | X-Wing note envelope (section 4.3); outputs carry no address |
| Amount of a transfer            | Only commitments are public; values are checked inside the proof |
| Memo                            | Encrypted inside the envelope, always 512 bytes        |
| Which note a transaction spends | Membership proven inside the STARK (section 4.2)       |
| Sender                          | No address, key or note of the sender is published     |

### 9.2 What the Chain Necessarily Publishes

| Field                                   | Reason                                          |
|-----------------------------------------|-------------------------------------------------|
| Block height, timestamp, proof of work  | Consensus                                       |
| Transaction id; that a transaction occurred; its shape (two, four or eight inputs, two outputs) | Inherent to the format |
| Nullifiers                              | Double-spend prevention; unlinkable to notes without the owner's keys |
| Commitment-tree roots (anchors)         | Anchors for the membership proof                |
| Note commitments and envelopes          | Needed for validation and for recipients; hiding by construction |
| The fee                                 | Exact for the shape, the same for everyone (section 6) |
| Coinbase amounts, including the premine | So the supply can be audited                   |

---

## 10. Trade-offs

- **Proofs are still large.** About 0.74 MB per payment, and 0.79 MB for the largest shape
  (section 4.8). Storage and relaying cost accordingly.
- **Phone and browser wallets do not validate the chain like a node.** They check every page
  against its block header and the signed checkpoint (section 4.5).
- **Short addresses depend on the directory.** A payer's node has to find the record; until
  then, only the full address works. A published record shows that the address exists, not
  its balance or payments.
- **The official pool has an operator.** The team keeps its account of shares and decides
  each block's split, which the pool's API publishes, and on the mainnet takes a 1% fee. It
  never holds miners' coins: each block pays them in its own coinbase. Logging in tells the pool which address mines from
  which IP. Decentralized mining in the style of P2Pool, with no operator, is planned after
  the mainnet.
- **Windows binaries are not code-signed (Authenticode) yet,** so Windows may warn about
  them. Each release's checksum list carries a hybrid signature (section 4.7).
- **Capacity is limited at launch.** Up to 16 payments per block, about 11,500 a day, each
  with one recipient (section 6). Full blocks would grow the chain by about 9 GB a day: the
  limit is disk, not processing, so pruning proofs below a checkpoint comes before a higher
  cap. Both are upgrades at a height.
- **Some things are public by design:** fees, the shape of each payment (two, four or eight
  inputs), transaction sizes and timing, and every coinbase amount.
- **Nodes behind NAT depend on relays** (Zoka's and n0's) and on n0's address lookup, and
  relays and peers can see IP addresses, unless the node runs in the optional Tor mode.
- **The team holds the three checkpoint keys at launch** (section 7.4): four of six, with three
  outside operators, within six months, and retirement as the network grows. **It also
  administers the treasury**, 21.7% of the cap: 50% Development, 30% Liquidity and 20%
  Community, with public view keys and the Development release schedule of section 8. The
  schedule is a commitment the view keys make checkable, not a consensus rule.
- **Zenith's history stays linkable.** Its transaction graph is public (section 1). Moving to
  Zoka Quantic does not change what Zenith already published.
- **A global passive adversary** watching both ends of every link can correlate timing.
- **There is no recovery.** A lost seed is lost funds, and nobody can reverse a transaction.

---

## 11. Roadmap

Done:

1. October 2026 security update: desktop Tor and node dependencies updated.
2. Removal of the P2P Exchange.
3. Post-quantum building blocks (ML-KEM-768, X-Wing, ML-DSA-65) and on-device benchmarks.
4. Ironwood with X-Wing, hybrid checkpoints, ASERT and chain selection by work, on testnet v1
   (23 October 2026).
5. Short addresses, a standard QR code, XMRig-compatible proof of work and a Stratum server.
6. Zenith retired after serving as the rehearsal; Zoka has two networks, both from zero.
7. The STARK pool: transfer circuit, wallet and node, the coinbase without a proof and the
   compact state.
8. The QUIC transport with mandatory hybrid TLS and ML-DSA identities, seeds pinned by key,
   and the team's checkpoints on it.
9. Zoka Quantic Testnet v2 genesis (29 October 2026), with the team's node as the first seed,
   ZSilent 4.0 and the CLI miner 4.0 for Windows and Linux.
10. A web wallet, ZokaScan with view keys, a test-coin faucet, and ZKAPriv proving on the
    phone.
11. Zoka Quantic Testnet v3 (11 November 2026), after an internal review: fixed payment
    shapes and exact fees, several addresses per wallet, incoming view keys, Keccak for the
    proof's commitments and checkpoints signed by two of three keys.
12. The first network upgrade: proof v4 at block 10,000 (26 November 2026).
13. Signed releases, Zoka's own relays, and an exchange kit: integrated addresses and a
    JSON-RPC wallet server.
14. Blocks that pay up to 64 addresses, from block 25,000 (node 5.3.0, December 2026).
15. Blocks stored in a compact binary format, with the mempool on disk (node 5.4.1,
    December 2026).
16. Zoka Quantic Mainnet's parameters frozen in the released node: `ZQ` addresses and the
    ZOKA coin, ASERT anchored at block 2 with an opening time, and checkpoints bound to the
    genesis (node 5.5.0, 22 December 2026).

Next, in order. Each step keeps the year it was planned for, and a step finished early stays
in its year, marked as done ahead of schedule:

17. Formats frozen on the testnet, reached by upgrades, not restarts (2027).
18. Zoka Quantic Mainnet genesis, in the first quarter of 2027.
19. Mining pools (2027): the official pool without custody, **done ahead of schedule**,
    live on the testnet since 18 December 2026; then a pool tab in ZSilent and support for
    Monero pool software, so existing pools can add Zoka.
20. A bug bounty: the network reviewed by its team and its users, paid from the Community
    wallet (2027).
21. Four of six checkpoint keys, three of them outside the team, within six months of the
    mainnet's launch (2027).
22. After the mainnet (2028): decentralized shared mining in the style of P2Pool, with no
    pool operator, team checkpoints retired as the network grows, more metadata privacy,
    payment proofs and proof aggregation.

---

## 12. Reference Code

Source repositories are hosted on GitHub at [github.com/zoka-network](https://github.com/zoka-network)
and GitLab at [gitlab.com/zokanetwork](https://gitlab.com/zokanetwork). Projects include the node
(`zokanetwork`, which also holds the CLI miner in `packaging/cli-miner`), the desktop wallet
(`zsilent-core`), the Android wallet (`zkapriv`), the web wallet (`zokawallet`), the explorer
ZokaScan (`zokaexplorer`), the faucet (`zokafaucet`), this site (`zokaweb`) and the internal
security review (`audit`). The STARK pool is `crates/zoka-pq-pool`; the node that runs it is
`src/quantic/stark*.rs`, built with the `quantic-pq` feature, and its commands are
`zoka quantic-pq-node`, `zoka quantic-pq-wallet` and `zoka quantic-pq-wallet-rpc`. Testnet
v1's transaction library remains in `crates/zoka-quantic`. The mainnet's parameters, each with
its place in the code, are in `docs/MAINNET-PROTOCOLO.md` (in Spanish) and its seed manifest in
`docs/quantic-pq-mainnet-network.v1.json`; what the chain carries is in
`docs/MAINNET-CAPACITY.md`, and the guide for outside checkpoint operators is
`docs/AUTHORITY-OPERATOR.md`. Releases are verified with their published SHA-256 checksums
and the signature of that list (section 4.7).

Primary references:

- [NIST FIPS 203: ML-KEM](https://csrc.nist.gov/pubs/fips/203/final).
- [NIST FIPS 204: ML-DSA](https://csrc.nist.gov/pubs/fips/204/final).
- [X-Wing, revision 10 (work in progress)](https://www.ietf.org/archive/id/draft-connolly-cfrg-xwing-kem-10.html).
- [Plonky3](https://github.com/Plonky3/Plonky3).
- [Poseidon2: A Faster Version of the Poseidon Hash Function](https://eprint.iacr.org/2023/323).
- [ASERT difficulty adjustment (aserti3-2d)](https://upgradespecs.bitcoincashnode.org/2020-11-15-asert/).
- [iroh](https://github.com/n0-computer/iroh).

---

## 13. Closing Position

ZOKA exists because the right to transact in private is the last frontier of individual
freedom. Version 1.0 promised the strongest privacy that implementation knew how to ship,
with its limits in plain text. Version 2 kept that promise and added what we learned since:
privacy has to be measured against the computers of the future, and against our own mistakes.
Version 3 writes down what the mainnet starts with: its parameters, its premine and the trust
it asks of you at launch, with how that trust is reduced. All of it is written down here.

Verify what is true. Reveal nothing else.

— Natosh Zoka, core dev @ ZokaNetwork
