import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, BookOpen, FileText } from "lucide-react";
import { EXCHANGE_GUIDE, EXPLORER_URL, FAUCET_REPO, FAUCET_URL, MINER_GUIDE, MINER_RELEASE, MOBILE_REPO, POOL_URL, NETWORK_REPO, NODE_VERSION, papers, RELEASE_KEY_FINGERPRINT, RELEASE_SLH_DSA_FINGERPRINT, RELEASE_VERIFICATION, WALLET_RELEASE, WALLET_REPO, WEB_WALLET_REPO, WEB_WALLET_URL, ZKAPRIV_DOWNLOAD, ZKAPRIV_RELEASE, ZKAPRIV_VERSION, ZSILENT_VERSION } from "./links";
import Roadmap from "./Roadmap";
import Tokenomics from "./Tokenomics";

const External = ({ href, children }: { href: string; children: ReactNode }) => <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={14} aria-hidden="true" /></a>;
const Code = ({ children }: { children: string }) => <pre className="guide-code"><code>{children}</code></pre>;
const Steps = ({ children }: { children: ReactNode }) => <ol className="guide-steps">{children}</ol>;

const guides: { id: string; title: string; summary: string; body: ReactNode }[] = [
  {
    id: "zsilent", title: "Start with ZSilent", summary: "Install the official wallet and join the testnet.",
    body: <>
      <p>ZSilent {ZSILENT_VERSION} bundles the wallet and its own node for Windows 10 / 11 x64. You keep your keys and validate the chain on your own computer. Quantic Testnet coins have no monetary value and never become mainnet coins.</p>
      <Steps>
        <li><strong>Download and verify.</strong> Get the MSI from <External href={WALLET_RELEASE}>the official release</External>, then follow <a href="#docs/verify">Verify downloads</a> before installing.</li>
        <li><strong>Create or restore a wallet.</strong> Launch ZSilent and use the create-wallet flow, or restore a testnet wallet with its recovery phrase: the same phrase gives the same address on testnet v3. Choose a password you can remember.</li>
        <li><strong>Save the 24 words offline.</strong> Write them in order. They restore your wallet, and anyone who has them can spend its coins. A lost password can be replaced by restoring from the phrase; a lost phrase has no support reset.</li>
        <li><strong>Let the node connect and synchronize.</strong> The first start takes a moment. Watch the dashboard for chain height, peers and sync progress. The node reaches its peers over QUIC, directly or through relays; you do not need to forward router ports.</li>
        <li><strong>Use your wallet.</strong> Open Wallet to send and receive, Stratum to mine with XMRig, Node to see peers and checkpoints, or Explorer to inspect your node's chain.</li>
      </Steps>
      <p>ZSilent 5.0 moves to testnet v3 by itself: it keeps your testnet v2 wallets and setup, and its node starts the new chain from zero. Test balances do not carry over. ZSilent 3.0 belongs to testnet v1, and earlier versions to Zenith; both are retired. Keep historical backups separate.</p>
      <a className="text-link" href="#docs/payments">Next: send and receive privately →</a>
    </>,
  },
  {
    id: "payments", title: "Send & receive", summary: "Short addresses, standard QR codes and private payments.",
    body: <>
      <h4>Receive</h4>
      <Steps>
        <li>Open <strong>Wallet → Receive</strong>. Copy your short address or share its standard QR code. Quantic Testnet addresses start with <code>zqtest2</code> and contain 57 characters. To give each payer a different address, use <strong>More addresses → New address</strong>: up to eight, all in one balance.</li>
        <li>Keep the node connected until your address is published. ZSilent publishes it automatically; the payer resolves it through the network and checks the fingerprint before paying.</li>
        <li>Watch your wallet history after synchronization. Mining rewards need 60 blocks before they become spendable. The recipient and reward note remain shielded; the subsidy amount is public.</li>
      </Steps>
      <h4>Send</h4>
      <Steps>
        <li>Open <strong>Wallet → Send</strong>, paste the recipient's address and enter the amount. Use an address from the same network. An exchange's deposit address (<code>zqtesti2…</code>) carries your customer code: the wallet writes it into the encrypted memo for you.</li>
        <li>Optionally add an encrypted memo, up to 512 bytes, a few less with an exchange's code. Review the recipient, amount and displayed fee before confirming.</li>
        <li>Wait for the transaction to be included and confirmed. Confirmations reduce reorganization risk; they are not an absolute finality guarantee.</li>
      </Steps>
      <p>If an address is not found, ask its owner to connect their node and finish publishing it, then retry. Never replace an address with one supplied by an unsolicited support message.</p>
      <p>Payment details are encrypted for the recipient. Reusing an address across public identities can still link those identities outside the chain.</p>
    </>,
  },
  {
    id: "backup", title: "Back up & restore", summary: "Keep control of your wallet across devices.",
    body: <>
      <Steps>
        <li><strong>Keep the 24-word phrase offline.</strong> Store the words in order, away from the computer that runs your wallet. Do not send them to a website, chat, miner or support agent.</li>
        <li><strong>Restore in the wallet.</strong> Choose the restore flow in ZSilent, enter the phrase privately and set the local wallet password. Use the same Quantic network and allow synchronization and scanning to complete.</li>
        <li><strong>Restore in the CLI package.</strong> On Windows run <code>restore-wallet.cmd</code>; on Linux use the command below. The script prompts for the words and password.</li>
      </Steps>
      <Code>{"./zoka-miner.sh restore-wallet"}</Code>
      <p>The CLI keeps its data in <code>data</code> next to the scripts. An encrypted file backup is also supported by <code>zoka quantic-pq-wallet backup</code>; consult <External href={MINER_GUIDE}>the CLI reference</External> for the data directory and command. Do not remove your original data until you have verified the backup.</p>
      <p>A testnet reset removes that chain's coins. A recovery phrase restores keys; it cannot bring balances from a retired chain into a new one.</p>
    </>,
  },
  {
    id: "mining", title: "Mine with ZSilent", summary: "Use your CPU through XMRig and understand your rewards.",
    body: <>
      <p>On the testnet the node does not mine by itself: XMRig does the work and sends it through your node's Stratum server.</p>
      <Steps>
        <li>Finish setting up your wallet and wait for the node to synchronize and connect to peers.</li>
        <li>Download XMRig 6.25.0, the version Zoka is tested with, from <External href="https://github.com/xmrig/xmrig/releases/tag/v6.25.0">its official releases</External> and verify its published checksum. Windows Defender flags CPU miners as trojans and may delete it: allow it in Windows Security, Protection history, Allow on device.</li>
        <li>Open <strong>Stratum</strong> and enable the server. The app restarts its node with it; wait until it shows that it is listening.</li>
        <li>Run the XMRig command shown in the app. It logs in with your published short address. Choose a thread count with <code>-t</code> that leaves the computer usable, and keep ZSilent running.</li>
        <li>Check your wallet balance. The initial reward is 12 test ZKA per block; it becomes spendable after 60 blocks, about two hours at the 120-second target.</li>
      </Steps>
      <p>RandomX (<code>rx/0</code>) is designed for CPUs. GPU mining is possible with compatible software, but it is not the recommended path for this algorithm. Solo rewards are irregular: finding no block for a while is possible even when mining works.</p>
      <p>For other computers on your network and the CLI node, see <a href="#docs/stratum">the Stratum guide</a>. To be paid more often, without waiting to find a block alone, <a href="#docs/pool">mine with the pool</a>.</p>
    </>,
  },
  {
    id: "cli-miner", title: "Set up the CLI miner", summary: "Windows and Linux, without the desktop app.",
    body: <>
      <p>The package contains the same node ZSilent uses, wallet commands and ready-made scripts. Use a 64-bit CPU, at least 4 GB of RAM (XMRig uses about 2.5 GB) and an internet connection. The Linux build supports Ubuntu 20.04 / Debian 11 or later.</p>
      <Steps>
        <li>Get the Windows ZIP or Linux archive from <a href="#download">Download</a>, <a href="#docs/verify">verify its SHA-256</a>, and unpack it into its own folder.</li>
        <li>Create a wallet, choose a password of at least eight characters, and write down the 24 words. Your short receive address is shown too.</li>
        <li>Get XMRig. The package does not include it, because antivirus programs flag CPU miners; its script downloads XMRig 6.25.0 from <External href="https://github.com/xmrig/xmrig/releases/tag/v6.25.0">its official releases</External>, checks the official SHA-256 and unpacks it next to the scripts.</li>
        <li>Start mining. The Windows shortcuts are numbered in this order.</li>
      </Steps>
      <Code>{"# Windows: double-click\n1-create-wallet.cmd\n\n# Linux: inside the extracted folder\n./zoka-miner.sh create-wallet"}</Code>
      <h4>Get XMRig</h4>
      <Code>{"# Windows: double-click\n2-get-xmrig.cmd\n\n# Linux\n./zoka-miner.sh get-xmrig"}</Code>
      <p>If Windows Defender deletes XMRig, open Windows Security, Virus &amp; threat protection, Protection history; open the XMRig entry, check that its file is in the package folder and choose Allow on device. Then run <code>2-get-xmrig.cmd</code> again. The package README explains how to undo it.</p>
      <h4>Start mining</h4>
      <Code>{"# Windows: double-click\n3-start-mining.cmd\n\n# Linux: choose a thread count\n./zoka-miner.sh mine --threads 4"}</Code>
      <p>The script starts the node, which synchronizes the chain, publishes your short address and then starts XMRig. Without XMRig in the folder, the node waits and the script shows the XMRig command to run yourself. XMRig uses all CPU threads but one by default. Press Ctrl+C to stop both. Everything it writes stays in <code>data</code> next to the scripts.</p>
      <h4>Balance, address and node status</h4>
      <p>With the miner running, use a second terminal or the Windows shortcuts. These are separate commands:</p>
      <Code>{"# Windows shortcuts\ncheck-balance.cmd\nshow-address.cmd\nshow-view-key.cmd\nstatus.cmd\n\n# Linux\n./zoka-miner.sh balance\n./zoka-miner.sh address\n./zoka-miner.sh view-key\n./zoka-miner.sh status"}</Code>
      <p>The script publishes your short address each time it starts the node. To restore a wallet, use <code>restore-wallet.cmd</code> or <code>./zoka-miner.sh restore-wallet</code>.</p>
      <External href={MINER_GUIDE}>Full CLI reference, including direct send commands</External>
    </>,
  },
  {
    id: "pool", title: "Mine with the pool", summary: "XMRig and your address: no node to run, rewards more often.",
    body: <>
      <p>The official pool runs on the testnet at <External href={POOL_URL}>testnet-pool.zoka.network</External>. It is the simplest way to mine: you only need XMRig and your wallet's short address, and no node runs on the mining computer. The pool adds up the work of all its miners, so you get a share of the blocks it finds instead of waiting to find one alone. Every block the pool finds pays its miners in its own coinbase: the pool never holds your coins, and there is nothing to withdraw.</p>
      <Steps>
        <li><strong>Copy your short address.</strong> Open Receive in ZSilent, ZKAPriv or the web wallet and copy the address that starts with <code>zqtest2</code>. The wallet publishes it, and the pool pays the address you log in with.</li>
        <li><strong>Build your command.</strong> Open the pool's <External href={`${POOL_URL}/connect`}>Connect page</External>, paste the address and name the machine. It writes the XMRig command and its <code>config.json</code>; nothing you type there leaves your browser.</li>
        <li><strong>Start XMRig.</strong> Run the command, or save the <code>config.json</code> in XMRig's folder and start XMRig with no options. Use XMRig 6.25.0 from <External href="https://github.com/xmrig/xmrig/releases/tag/v6.25.0">its official releases</External>. Within a minute or two the pool adjusts to your machine; look up your address on the pool's page to follow its work and its payouts.</li>
      </Steps>
      <Code>{"xmrig -o stratum.testnet.pool.zoka.network:3333 -a rx/0 -u zqtest2… --rig-id pc"}</Code>
      <p>The user (<code>-u</code>) is your short <code>zqtest2…</code> address. The worker's name comes from <code>--rig-id</code> or, without it, from the password (<code>-p</code>): letters, digits, <code>.</code>, <code>_</code> and <code>-</code>, up to 32. A name lets you tell your machines apart; they all pay the same address.</p>
      <h4>How you are paid</h4>
      <p>Each share you send counts toward your credit, and each block the pool finds is split by the work of the latest shares. A block pays each miner what it is owed, in its own coinbase, up to 16 outputs; whoever does not fit keeps adding up and goes ahead in one of the next. There is no minimum while you mine. If you stop, you are paid first, from 0.1 ZKA up; a smaller amount waits until a block has room. Payouts are private notes, spendable after 60 blocks, like any block reward. The fee on the testnet is 0%, and test coins have no value.</p>
      <p>Logging in tells the pool which address mines from which IP, and anyone who looks that address up on the pool's page sees its work. Mine to a wallet you use only for mining; XMRig can also connect through Tor with <code>-x 127.0.0.1:9050</code>. The Zoka team runs the pool and keeps its account of shares. To mine on your own, through your own node, see <a href="#docs/stratum">XMRig &amp; Stratum</a>.</p>
      <div className="flex flex-wrap gap-5"><External href={POOL_URL}>Open the pool</External><External href={`${POOL_URL}/connect`}>Connect page</External></div>
    </>,
  },
  {
    id: "stratum", title: "XMRig & Stratum", summary: "Mine solo through your node, on one PC or your LAN.",
    body: <>
      <p>XMRig is the miner; ZSilent or the CLI package supplies the running node. On the testnet the node does not mine by itself, and XMRig alone cannot synchronize or validate the Zoka chain. Use XMRig 6.25.0, the version Zoka is tested with, from <External href="https://github.com/xmrig/xmrig/releases/tag/v6.25.0">its official releases</External>, and verify its published checksum; the CLI package downloads and checks it with <code>2-get-xmrig.cmd</code> or <code>./zoka-miner.sh get-xmrig</code>.</p>
      <p>The simple option is <a href="#docs/pool">the official pool</a>: XMRig and your short address, with no node of your own, and a share of every block the pool finds. This guide is for mining on your own, through your own node, where each block you find is entirely yours.</p>
      <h4>Option A · ZSilent</h4>
      <Steps>
        <li>Open <strong>Stratum</strong> and enable the server, for this PC only or for your local network too.</li>
        <li>The app restarts its node. Wait for the server to finish starting and show that it is listening; this can take about a minute.</li>
        <li>Use the XMRig command shown in the app with your published short address. Keep ZSilent running.</li>
      </Steps>
      <h4>Option B · CLI node</h4>
      <p><code>3-start-mining.cmd</code> or <code>./zoka-miner.sh mine</code> starts the node with its Stratum server on this computer, and XMRig too when it sits next to the scripts. To run XMRig yourself:</p>
      <Code>{"xmrig -o 127.0.0.1:3333 -u miner -p x -a rx/0"}</Code>
      <p>A login that is not an address, like <code>miner</code>, mines for the wallet the node pays; a published address of your own works too. Each miner receives the full reward for blocks it finds. This is solo mining through a node, not a shared reward pool.</p>
      <h4>Split each block among several addresses</h4>
      <p>From block 25,000 one block can pay up to 64 addresses. From version 5.3.0, a node started with <code className="whitespace-nowrap">--share-to</code> pays every block found through its Stratum to that list, split by weight, whatever the miner's login: the base for a shared pool. Before block 25,000 the first address takes the whole block. The mining scripts pay one wallet, so start the node yourself, without <code className="whitespace-nowrap">--mine-to</code>:</p>
      <Code>{"zoka quantic-pq-node serve --network testnet --db pool/db --identity pool/node.identity \\\n  --stratum 127.0.0.1:3333 --share-to zqtest2…:3 --share-to zqtest2…:1"}</Code>
      <p>Set <code>ZOKA_PQ_PASSWORD</code> first: it encrypts the node identity. Weights are whole numbers; here one address receives three quarters of each block and the other one quarter. Each share is a private note of its own and matures after 60 blocks, like any reward.</p>
      <h4>Another computer on the same network</h4>
      <p>Turn on <strong>Accept miners from my local network</strong> in ZSilent's Stratum section; the CLI Stratum listens on its own computer only. Replace <code>127.0.0.1</code> with the node computer's LAN IP and permit the Stratum port on the private-network firewall. Each miner can log in with its own published address. A remote miner outside your LAN needs a reachable server address; a LAN IP is not a public pool address.</p>
      <p>If port 3333 is already in use, stop the other Stratum instance or choose another CLI port:</p>
      <Code>{"# PowerShell\n.\\zoka-miner.ps1 mine -StratumPort 3334\n\n# Linux\n./zoka-miner.sh mine --stratum-port 3334"}</Code>
      <p>Antivirus software may flag or stop CPU miners. Check the official source and checksum before deciding whether to run them; this site does not change your security settings.</p>
    </>,
  },
  {
    id: "node", title: "Your node & peers", summary: "Connect, synchronize and inspect the network.",
    body: <>
      <p>ZSilent runs a full node alongside your wallet. The CLI miner runs one too. Both validate blocks locally. Nodes talk over QUIC with iroh, with hybrid X25519MLKEM768 TLS and an ML-DSA-65 signature on every connection. Zoka's relays (relay1 and relay2.zoka.network, with n0's as a fallback) let nodes behind NAT reach each other, so you do not open router ports.</p>
      <p>Node {NODE_VERSION} and ZSilent {ZSILENT_VERSION} include two always-on server seeds with fixed public addresses. New nodes can reach them directly even while the team's PC is off. Seed2 also serves Tor mode through its onion address. The servers share a provider and data center, so independent operators still matter. A checkpoint counts only when two of the three authority keys sign it: the team's PC and the two servers.</p>
      <p>Since block 25,000 a block can pay several addresses. A node older than 5.3.0 refused the first of those blocks and stays behind: update to node or ZSilent {NODE_VERSION}. The update keeps your wallet and your chain.</p>
      <Steps>
        <li>Start ZSilent or the CLI node. A new node finds the network through the seeds built into the release, pinned by their endpoint id and key fingerprint, and learns more peers from them.</li>
        <li>Watch peers, height and synchronization on the dashboard or in <strong>Node</strong>, which also shows the latest checkpoint and your node's identity. In the CLI, run the <code>status</code> command.</li>
        <li>Keep the node online to serve peers and to carry your mined blocks to the network.</li>
      </Steps>
      <p>Relays and direct QUIC connections can reveal your IP address to a peer or relay. Hybrid encryption protects what travels, not that network metadata.</p>
      <h4>Tor mode (optional)</h4>
      <p>To hide your IP address, turn on <strong>Tor mode</strong>: in ZSilent, Settings → Network, <strong>Reach the network only through Tor</strong>; with the CLI miner, <code>mine -Tor 127.0.0.1:9150</code> (Windows, with Tor Browser open) or <code>./zoka-miner.sh mine --tor 127.0.0.1:9050</code> (Linux). The node then connects only through Tor, to the network's onion seeds, with the same hybrid post-quantum encryption inside the circuit: peers and relays no longer see your IP, and your internet provider does not see that you use Zoka. It is off by default because it is slower to sync, and a block you mine takes a few seconds longer to reach the network. If Tor cannot start, the node stays off instead of connecting without it.</p>
      <h4>Local ports</h4>
      <div className="guide-table"><table><thead><tr><th>Address</th><th>Purpose</th></tr></thead><tbody>
        <tr><td>127.0.0.1:9140</td><td>ZSilent's local node API</td></tr>
        <tr><td>127.0.0.1:9180</td><td>The CLI node's local API, used by the scripts</td></tr>
        <tr><td>127.0.0.1:3333</td><td>Stratum for XMRig, in either one</td></tr>
      </tbody></table></div>
      <p>Wallet commands use the local API. Keep that API private; a public miner only needs the Stratum service, not access to your wallet or node control endpoints.</p>
    </>,
  },
  {
    id: "explorer", title: "Explore blocks", summary: "Public chain data and your private wallet history.",
    body: <>
      <p><External href={EXPLORER_URL}>ZokaScan</External> is the public explorer: blocks, transactions, network charts and a read-only API. ZSilent has an explorer too, which reads your own node.</p>
      <Steps>
        <li>Open ZokaScan to browse blocks, difficulty and the network's charts. Its <strong>API</strong> page lists the public endpoints.</li>
        <li>Or open ZSilent, let the node synchronize and select <strong>Explorer</strong>: the data comes from your own node, so no website receives your searches.</li>
        <li>To see your balance on ZokaScan, copy your wallet's <strong>view key</strong> (<code>zqtestview2…</code>): in ZSilent, Settings → Security, <strong>Show view key</strong>; with the CLI miner, <code>show-view-key.cmd</code> or <code>./zoka-miner.sh view-key</code>. Paste it in <strong>My wallet</strong>. The page opens your notes inside your browser, and the key never leaves it.</li>
      </Steps>
      <p>A view key sees every payment of its wallet and its balance, and it cannot spend: spending needs the recovery phrase, since a Zoka Quantic wallet has no separate spend key. Share it only as you would a bank statement; it cannot be revoked.</p>
      <p>Public data includes block heights, times, transaction hashes, fees and subsidy amounts. Private payment recipients, amounts and memos are not shown, and there is no public balance page for an address: only a view key opens one. The genesis allocation is a declared exception: its amount is public.</p>
    </>,
  },
  {
    id: "verify", title: "Verify downloads", summary: "Compare a file with the published SHA-256 and check the release signature.",
    body: <>
      <Steps>
        <li>Download the file and <code>SHA256SUMS.txt</code> from the same official <External href={WALLET_RELEASE}>ZSilent release</External> or <External href={MINER_RELEASE}>CLI release</External>.</li>
        <li>Compute the hash of the downloaded file using the matching command below.</li>
        <li>Compare all 64 hexadecimal characters with the matching filename in SHA256SUMS.txt. If they differ, do not run the file; download it again from the official release.</li>
      </Steps>
      <Code>{`# PowerShell: ZSilent\nGet-FileHash .\\ZSilent-Core-${ZSILENT_VERSION}.msi -Algorithm SHA256\n\n# PowerShell: CLI miner\nGet-FileHash .\\zoka-cli-miner-${NODE_VERSION}-windows-x64.zip -Algorithm SHA256\n\n# Linux: CLI miner, next to SHA256SUMS.txt\nsha256sum -c --ignore-missing SHA256SUMS.txt`}</Code>
      <h4>Check the release signature</h4>
      <p>Every release, from 5.1.0 and ZKAPriv 4.0.1 on, also publishes <code>SHA256SUMS.txt.sig</code>: a signature of the checksum list made with Zoka's release key, with Ed25519 and ML-DSA-65 at once. Both halves must verify, so forging it requires breaking both. The release key's fingerprint:</p>
      <Code>{RELEASE_KEY_FINGERPRINT}</Code>
      <p>OpenSSL 3.5 or later checks each half without any Zoka software; Git for Windows includes it. The <External href={RELEASE_VERIFICATION}>step-by-step guide</External> has the commands and the public keys. From 5.1.1 on, <code>zoka release verify SHA256SUMS.txt</code> also checks it, with the key compiled into the binary.</p>
      <p>From 5.5.1 on, releases add <code>SHA256SUMS.txt.slh-dsa.sig</code>: a third signature with SLH-DSA-SHA2-128s, which rests on hash functions alone. OpenSSL 3.5 checks it with the same guide. The SLH-DSA key's fingerprint:</p>
      <Code>{RELEASE_SLH_DSA_FINGERPRINT}</Code>
      <p>Windows binaries are not code-signed with Authenticode yet. A matching checksum and signature show that your file is the one the team published.</p>
    </>,
  },
  {
    id: "troubleshooting", title: "Troubleshooting", summary: "Connections, unavailable funds and miner startup.",
    body: <>
      <h4>The node has no peers or XMRig does not connect</h4><p>Allow a minute for the node to find peers and start synchronizing. Check your internet connection, a firewall that blocks outgoing UDP, and the node status. ZSilent shows details in <strong>Logs</strong>; the CLI writes them to <code>data/quantic-testnet-v3/node-errors.log</code>. XMRig needs the Stratum server running and its port free.</p>
      <h4>Stratum says STARTING</h4><p>It starts near the end of node startup. Wait for a listening status. If it fails, check whether another node uses the same port and whether the requested interface is available.</p>
      <h4>My balance is visible but not spendable</h4><p>New block rewards mature after 60 blocks. Also check synchronization and allow wallet scanning to finish. Only an available balance can fund a new transfer.</p>
      <h4>Address not found</h4><p>Check the network and the copied address. Its owner must connect and publish the short address before other nodes can resolve it.</p>
      <h4>“A node is already running”</h4><p>Find the existing CLI window and stop it with Ctrl+C before starting another instance in the same data folder. Do not delete the wallet or chain to fix a duplicate process.</p>
      <h4>I upgraded from an older ZSilent</h4><p>Updates within Testnet v3, such as 5.1, keep your wallets and balances: format changes arrive as network upgrades at an announced block, and the chain continues. Testnet v3 replaced testnet v2: ZSilent 5.0 copies your v2 wallets and setup by itself, and test balances start again from zero. Testnet v1 (ZSilent 3.0) and Zenith are retired; ZSilent 4.0 and later do not open 3.0 wallets. Keep the old wallet backup; do not overwrite it while troubleshooting.</p>
    </>,
  },
  {
    id: "developers", title: "Build & develop", summary: "Reproduce the node and find the implementation.",
    body: <>
      <p>The node and cryptographic libraries are Rust; ZSilent is Kotlin Compose Desktop. Start with the <External href={`${NETWORK_REPO}#readme`}>node build prerequisites</External>. To reproduce the CLI node release:</p>
      <Code>{`git clone https://github.com/zoka-network/zokanetwork.git\ncd zokanetwork\ngit checkout v${NODE_VERSION}\ncargo build --release --locked --features randomx,quantic-pq --bins`}</Code>
      <p>Use <code>zoka quantic-pq-node help</code> and <code>zoka quantic-pq-wallet help</code> for the current flags. Testnet commands use <code>--network testnet</code>. Passwords should be supplied through the supported prompt or password environment variable, not pasted into command arguments.</p>
      <h4>Read-only local API examples</h4>
      <p>With the CLI node running on port 9180:</p>
      <Code>{"curl http://127.0.0.1:9180/status\ncurl http://127.0.0.1:9180/blocks/1/summary"}</Code>
      <p>Use <code>curl.exe</code> in Windows PowerShell. The API listens on loopback only; keep it that way.</p>
      <div className="flex flex-wrap gap-5"><External href={`${WALLET_REPO}#readme`}>Build ZSilent, including Linux</External><External href={`${NETWORK_REPO}/tree/main/crates/zoka-pq-pool`}>Post-quantum pool source</External><External href={`${NETWORK_REPO}/tree/main/docs`}>Engineering notes</External></div>
    </>,
  },
  {
    id: "exchanges", title: "For exchanges", summary: "Deposits by customer code and withdrawals that are never paid twice.",
    body: <>
      <p>An exchange runs its own node and a wallet server next to it: <code>zoka quantic-pq-wallet-rpc</code>, a JSON-RPC 2.0 server on loopback with a bearer token. Each customer gets an <strong>integrated address</strong> (<code>zqtesti2…</code>): the exchange's address with that customer's code inside. The payer's wallet writes the code into the encrypted memo, so it cannot be forgotten. ZSilent, ZKAPriv, the web wallet and the command line pay these addresses.</p>
      <p>Withdrawals carry a <code>request_id</code>: retrying a call returns the same withdrawal, never a second payment. A deposit is final when the team's signed checkpoints cover it. The same software and methods will run on the mainnet; only <code>--network</code> changes. Keep the exchange's node up to date: a node older than 5.3.0 stopped at block 25,000, the first block that pays several addresses.</p>
      <div className="flex flex-wrap gap-5"><External href={EXCHANGE_GUIDE}>Exchange integration guide</External></div>
    </>,
  },
  {
    id: "android", title: "ZKAPriv for Android", summary: "Install, restore and pay from your phone.",
    body: <>
      <p>ZKAPriv {ZKAPRIV_VERSION} is Zoka Quantic's Android wallet. Your phone builds the STARK proof of every payment; amounts and recipients stay private. It reads the chain over HTTPS or peer to peer, checks every page against the network's checkpoint, signed by two of three authority keys, and can run only through Tor.</p>
      <Steps>
        <li>Download <code>ZKAPriv-{ZKAPRIV_VERSION}.apk</code> and check its SHA-256 against <code>SHA256SUMS.txt</code> in the release.</li>
        <li>Open the file on your phone and allow the install. It updates an older ZKAPriv in place.</li>
        <li>Create a wallet and write down its 24 words, or restore one with the 24 words from ZSilent or another ZKAPriv. Choose a 6-digit PIN.</li>
        <li>Add more wallets from the wallet name on the Wallet tab: each has its own 24 words, all share the PIN.</li>
      </Steps>
      <p>Zenith wallets do not carry over: Quantic Testnet is a new chain. Test coins have no value.</p>
      <div className="flex flex-wrap gap-5"><External href={ZKAPRIV_DOWNLOAD}>Download the APK</External><External href={ZKAPRIV_RELEASE}>Release notes & checksums</External><External href={MOBILE_REPO}>Source code</External></div>
    </>,
  },
  {
    id: "web-wallet", title: "Web wallet", summary: "A private wallet in your browser, nothing to install.",
    body: <>
      <p>The web wallet runs entirely in your browser at wallet.zoka.network. Your 24 words, your balance and the STARK proof of every payment are made and kept there, sealed with your password. The node it reads from serves the same pages of the chain to every wallet, so it cannot tell which one is yours.</p>
      <Steps>
        <li>Open <a href={WEB_WALLET_URL} target="_blank" rel="noopener noreferrer">wallet.zoka.network</a> and choose Create a wallet, or Restore with the 24 words of ZSilent or ZKAPriv: the same words open the same wallet.</li>
        <li>Write down the 24 words, type three of them back and choose a password of at least 10 characters. It seals the wallet in this browser and cannot be recovered; the words can.</li>
        <li>Wait for the first read of the chain, under a minute, and for your short address to activate. Share it from Receive, with its QR code.</li>
        <li>To pay, paste a short or full address, or an exchange's deposit address, in Send. The proof takes a few seconds in your browser: keep the tab open until it leaves.</li>
      </Steps>
      <p>Several wallets can live in one browser, all opened with the same password, and the wallet locks itself after 10 minutes without use. A web wallet is as safe as your browser and the code the site serves: for larger amounts use ZSilent or ZKAPriv.</p>
      <div className="flex flex-wrap gap-5"><External href={WEB_WALLET_URL}>Open the web wallet</External><External href={WEB_WALLET_REPO}>Source code & checksums</External></div>
    </>,
  },
  {
    id: "faucet", title: "Get test ZKA", summary: "10 test ZKA a day from the faucet, without mining.",
    body: <>
      <p>The faucet gives 10 test ZKA a day to each wallet, so you can try private payments without mining. Test coins have no value.</p>
      <Steps>
        <li>Get a short address: Receive in the web wallet, ZKAPriv or ZSilent. It starts with <code>zqtest2</code>.</li>
        <li>Open <a href={FAUCET_URL} target="_blank" rel="noopener noreferrer">faucet.zoka.network</a>, paste the address and complete the check.</li>
        <li>Payments leave one per block, about 2 minutes each. The page shows your place in line, and the ZKA appear in your wallet with the next block.</li>
      </Steps>
      <p>One request every 24 hours per wallet and per connection, and up to 400 ZKA a day in total.</p>
      <div className="flex flex-wrap gap-5"><External href={FAUCET_URL}>Open the faucet</External><External href={FAUCET_REPO}>Source code</External></div>
    </>,
  },
];

/** About the project, apart from the how-to guides: where it goes and its coins. */
const projectPages: typeof guides = [
  { id: "roadmap", title: "Roadmap", summary: "Done in 2026, then 2027 and 2028, in order.", body: <Roadmap /> },
  { id: "tokenomics", title: "Tokenomics", summary: "23,000,000 ZKA: 5M for the treasury, 18M mined.", body: <Tokenomics /> },
];
const pages = [...guides, ...projectPages];

/** The pages Docs can open (#docs/<id>), for links from elsewhere. */
// eslint-disable-next-line react-refresh/only-export-components
export const docsGuideIds = pages.map((page) => page.id);

const DocsSection = ({ topic }: { topic?: string }) => {
  const selected = pages.find((page) => page.id === topic) ?? guides[0];
  const isProject = projectPages.includes(selected);
  const guideRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!topic || topic === "papers") return;
    guideRef.current?.focus({ preventScroll: true });
    guideRef.current?.scrollIntoView?.({ block: "start" });
  }, [topic]);
  const papersRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (topic === "papers") papersRef.current?.scrollIntoView?.({ block: "start" }); }, [topic]);

  return <div className="space-y-12">
    <p>From your first private payment to running a node. These guides cover the current Quantic Testnet releases. Start with ZSilent, or jump straight to the tool you use.</p>
    <div className="docs-layout">
      <nav className="docs-navigation" aria-label="Documentation guides">
        {guides.map((guide) => <a key={guide.id} href={`#docs/${guide.id}`} aria-current={selected.id === guide.id ? "page" : undefined}>{guide.title}<span aria-hidden="true">↗</span></a>)}
        <p className="docs-group">Project</p>
        {projectPages.map((page) => <a key={page.id} href={`#docs/${page.id}`} aria-current={selected.id === page.id ? "page" : undefined}>{page.title}<span aria-hidden="true">↗</span></a>)}
        <a href="#docs/papers">Whitepaper & litepaper<span aria-hidden="true">↓</span></a>
      </nav>
      <article className="guide-content" ref={guideRef} tabIndex={-1} aria-labelledby="guide-title">
        <span className="card-label"><BookOpen size={15} aria-hidden="true" />{isProject ? "Project · Zoka Quantic" : "Guide · Quantic Testnet"}</span>
        <h3 id="guide-title">{selected.title}</h3>
        <p className="guide-summary">{selected.summary}</p>
        {selected.body}
      </article>
    </div>
    <div ref={papersRef} className="papers-section">
      <h3 className="text-2xl font-light text-foreground mb-5">The papers</h3>
      <div className="grid gap-4 sm:grid-cols-2">{papers.map((paper) => <a className="paper-card" key={paper.name} href={paper.href} target="_blank" rel="noopener noreferrer">
        <FileText size={23} aria-hidden="true" /><span className="card-label">{paper.version}</span><h4>{paper.name}</h4><p>{paper.description}</p><span className="text-link">Read PDF <ArrowUpRight size={15} aria-hidden="true" /></span>
      </a>)}</div>
      <p className="mt-4 text-xs">Revised 23 December 2026.</p>
    </div>
  </div>;
};

export default DocsSection;
