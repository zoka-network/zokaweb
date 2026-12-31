import { useEffect } from "react";
import Nav, { type SectionKey } from "@/components/zoka/Nav";
import SiteFooter from "@/components/zoka/SiteFooter";
import "@/components/zoka/home.css";

// The privacy policy of Zoka's apps and services, at /privacy: the address
// Google Play and the app stores link to. It describes what ZKAPriv, ZSilent
// and the web wallet do in their code, and what the servers the team runs can
// see. The menu and the footer go back to the home page's sections.

export const PRIVACY_UPDATED = "31 December 2026";
export const PRIVACY_CONTACT = "zokanetwork@proton.me";

const toSection = (key: SectionKey) => window.location.assign(`/#${key}`);
const toHome = () => window.location.assign("/");

const Privacy = () => {
  useEffect(() => {
    const before = document.title;
    document.title = "Privacy · Zoka Quantic";
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <main className="relative min-h-svh overflow-x-hidden bg-background">
      <Nav active={null} onSelect={toSection} onHome={toHome} />
      <article className="privacy-page guide-content" aria-labelledby="privacy-title">
        <p className="card-label">
          <span className="status-dot" aria-hidden="true" />
          Updated {PRIVACY_UPDATED}
        </p>
        <h1 id="privacy-title" className="privacy-title">
          Privacy
        </h1>
        <p className="guide-summary">
          Zoka's apps are self-custodial. There are no accounts, no sign-up, no advertising and no analytics of our own.
          Your recovery words, spending keys and view keys stay on your device. This page covers ZKAPriv for
          Android, ZSilent for Windows, the web wallet and the servers the Zoka team runs for the network.
        </p>

        <h2>What never leaves your device</h2>
        <ul className="privacy-list">
          <li>The 24 recovery words and the keys made from them.</li>
          <li>Your view keys, unless you choose to share one.</li>
          <li>Your PIN, password and biometrics. Android or Windows checks biometrics; the app only receives the result.</li>
          <li>
            The proofs that authorize your payments are made on your device. Only the finished payment, with its proof and
            its encrypted outputs, is sent to the network.
          </li>
        </ul>

        <h2>What is public on the chain</h2>
        <p>
          Amounts, senders and recipients of payments are not public. Each payment publishes its proof, its encrypted
          outputs, its nullifiers and note commitments, its fee, its size and the time it was mined. Mining rewards
          (coinbase) are public: their recipient and amount can be read by anyone. A memo is encrypted with the payment
          and can be read by the sender and the recipient, and by whoever holds one of their view keys. Transactions on
          the chain cannot be deleted.
        </p>

        <h2>ZKAPriv for Android</h2>
        <ul className="privacy-list">
          <li>
            The recovery words are stored encrypted with the Android Keystore, together with a salted PIN verifier and the
            security settings. The wallet's copy of the chain is encrypted with ChaCha20-Poly1305. The app turns off
            Android backups, so none of this is copied to a cloud backup.
          </li>
          <li>
            The app reads public block pages and signed checkpoints from the network's public API (on the testnet,
            api.zokascan.cc) and from peers of the network. Its requests name block heights, never your addresses or view
            keys: the outputs are opened on the phone.
          </li>
          <li>
            The app publishes your short address in the network's address directory, so others can pay it: this shares
            your full address with the directory, which is public. Resolving someone's short address reveals that lookup
            to the peers that answer it. Paying an exchange's deposit address
            puts the customer code it carries into the encrypted memo, for the exchange to read.
          </li>
          <li>
            Tor is optional. When it is on, the app uses an embedded Tor client (Arti) and does not fall back to direct
            connections if Tor fails.
          </li>
          <li>
            The camera is used only to scan QR codes, and only if you allow it. Screenshots of the wallet are blocked.
            Copying or sharing an address hands it to the clipboard or the app you choose.
          </li>
          <li>
            The QR scanner is Google's ML Kit, which runs on the phone. When you use it, ML Kit sends Google diagnostic
            data: the device model and Android version, the app's name and version, performance figures and a
            per-installation identifier that Google says does not identify you or your phone.
          </li>
          <li>Uninstalling the app removes its private storage. Keep your 24 words first: nobody can recover them for you.</li>
        </ul>

        <h2>ZSilent for Windows</h2>
        <ul className="privacy-list">
          <li>
            ZSilent runs a full Zoka node on your computer and connects to other nodes of the network, directly or through
            the relays that help computers behind a router reach each other.
          </li>
          <li>
            Wallet operations run locally, through the Zoka program installed with ZSilent. The wallet file is encrypted
            with a key derived from your password (Argon2 and AES-256-GCM). Passwords and recovery words are passed to it
            through protected channels, not on the command line, and the logs ZSilent shows hide secrets.
          </li>
          <li>
            Mining runs on your computer. If you mine with a pool, the pool you choose receives your payout address and the
            worker name you give it.
          </li>
          <li>Tor is optional, as in ZKAPriv.</li>
        </ul>

        <h2>The web wallet</h2>
        <ul className="privacy-list">
          <li>
            Everything that touches the keys runs in your browser. The recovery words, wallet names and the wallet's copy of
            the chain are kept in the browser's storage (IndexedDB), sealed with AES-256-GCM under a key derived from your
            password with Argon2id. The wallet locks after 10 minutes without input.
          </li>
          <li>
            The wallet reads the same public block pages every visitor reads, so the node does not learn which wallet is
            reading. Payments are proved in the browser; only the finished payment is sent.
          </li>
          <li>
            The site only runs its own code and only talks to the network's public API. A web wallet is as safe as the
            browser it runs in: for larger amounts, use ZSilent or ZKAPriv.
          </li>
        </ul>

        <h2>The servers we run</h2>
        <p>
          The Zoka team runs nodes and the public API, the explorer (ZokaScan), the relays (relay1 and relay2.zoka.network),
          the testnet faucet, the mining pool and this website. Like any server on the internet, they see the IP address,
          time and size of each connection made to them. We do not combine that with any other data and we do not sell
          it. The relays of the peer-to-peer library (n0), hosting and network providers, and other nodes of the network
          you connect to can see the same kind of metadata, and may be in other countries. We do not control their logs,
          and no app can promise absolute anonymity on the internet: Tor reduces what they see.
        </p>
        <ul className="privacy-list">
          <li>
            The faucet receives the address you enter and a Cloudflare Turnstile token. It keeps client IP addresses only
            as salted hashes, to limit requests, and deletes requests after 30 days.
          </li>
          <li>
            The mining pool receives your payout address, worker name and IP address, and shows public statistics per
            address.
          </li>
          <li>This website uses no analytics, and no cookies other than those of the bug bounty's sign-in.</li>
        </ul>

        <h2>The bug bounty</h2>
        <ul className="privacy-list">
          <li>
            To report a vulnerability you sign in with GitHub. We read only your public profile and keep its id, its login
            and the date the account was created. We ask GitHub for no permissions and do not keep its token. The sign-in
            uses two cookies: one while it finishes, for 10 minutes at most, and one for your session, for 7 days or until
            you sign out.
          </li>
          <li>
            Your browser encrypts the report and your payout address before sending them, and only the project can open
            them. In the clear we keep what your account page shows of each report: its number, time, component, claimed
            severity, tag, whether you ran the reproduction, hash, size, status and our note.
          </li>
          <li>IP addresses are kept only as keyed hashes, for up to two hours, to limit requests.</li>
          <li>
            Claiming a Season 1 reward sends your claim code and the address to pay. The code is kept only as a hash, and
            the address together with its payment. A winner's name is published only if the winner asks for it.
          </li>
        </ul>

        <h2>Children</h2>
        <p>Zoka's apps and services are not directed at children.</p>

        <h2>Changes and contact</h2>
        <p>
          When this policy changes, the new version is published on this page with a new date. Questions:{" "}
          <a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a>. The code of every app is public at{" "}
          <a href="https://github.com/zoka-network" target="_blank" rel="noopener noreferrer">
            github.com/zoka-network
          </a>
          . Never send recovery words, view keys, PINs or passwords to anyone, us included.
        </p>
      </article>
      <SiteFooter onSelect={toSection} />
    </main>
  );
};

export default Privacy;
