# Published paper sources

Revised **23 December 2026**, version **3.0**. ZOKA QUANTIC is the blockchain:
zero-knowledge proofs and private payments by default. On Quantic Testnet v3,
live since 11 November 2026 and upgraded without restarts (proof v4 from block
10,000), the private pool is post-quantum by design: STARK spend proofs, X-Wing
note encryption and ML-DSA signatures. Zenith is its retired foundation, and
testnets v1 and v2 its retired earlier chains; Zoka Quantic Mainnet launches in
the first quarter of 2027 with the same protocol.
Version 3.0 sets down the mainnet's frozen parameters (whitepaper section 2.1,
litepaper "The mainnet at a glance"): coin ZOKA, `ZQ` addresses of 63
characters, ASERT anchored at block 2 with an opening time, up to 16 payments
per block, checkpoints bound to the genesis, two of three team keys at launch
and four of six within six months, and proof v5, whose nullifiers come from a
key the full view key carries, so the treasury's view keys see every spend. The papers also describe end-to-end payment
privacy, implementation boundaries and their limits, and the premine: the
project's treasury, in three wallets with public view keys. The hash of block 1
and the opening time are published on launch day.

| Source | Public artifact (stable URL) |
| --- | --- |
| `whitepaper-v2.md` | `public/ZOKA_Quantic_Whitepaper.pdf` |
| `litepaper-v2.md` | `public/ZOKA_Quantic_Litepaper.pdf` |
| `whitepaper.md` | `public/ZOKA_Whitepaper_v1.0.pdf` |
| `litepaper.md` | `public/ZOKA_Litepaper_v1.0.pdf` |

The current papers keep one stable name; their version is inside the PDF.
`public/_redirects` sends the names used until 29 October 2026
(`ZOKA_Quantic_Whitepaper_v2.0.pdf` and `ZOKA_Quantic_Litepaper_v2.0.pdf`) to
them. The v1 documents retain their historical body with a dated correction.
Their old privacy claims, downloads and network labels are historical material.

From `zokaweb/`:

```sh
python -m pip install markdown xhtml2pdf pypdf
python scripts/build-papers.py
```

The builder embeds Arial/Consolas/Segoe UI Symbol on Windows or DejaVu fonts on
Linux. It checks extracted text for empty pages and unreadable characters,
then atomically replaces each valid PDF. It does not publish the website.
Local paper links become absolute PDF links so downloaded copies work.

Review rendered pages, headings, status notices and emission figures before
publishing. The mining schedule is 12 * 1,051,200 + 6 * 897,600 = 18,000,000
ZOKA (ZKA on the testnet); adding the 5,000,000 premine yields the 23,000,000
cap. The premine is
split 2,500,000 / 1,500,000 / 1,000,000 (Development, Liquidity, Community).

The official mining pool, planned for 2027, has been live on the testnet since
18 December 2026; the roadmap keeps it in 2027, marked done ahead of schedule.
Further work includes a pool tab in ZSilent, support for Monero pool software,
decentralized P2Pool-style mining, proof performance on mobile hardware and a bug
bounty in which the team and the users review the network. STARKs use no trusted
setup; no ceremony is part of this plan.
