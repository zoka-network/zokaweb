import { ArrowDown, ArrowUpRight, Download } from "lucide-react";
import HeroVideo from "./HeroVideo";
import MainnetCountdown from "./MainnetCountdown";
import ParticleFloor from "./ParticleFloor";
import RingBadge from "./RingBadge";
import { MAINNET_LIVE, TESTNET_LIVE } from "./network";
import { EXPLORER_URL, MAINNET_EXPLORER_URL, MAINNET_WALLET_RELEASE, MAINNET_ZKAPRIV_RELEASE, WALLET_DOWNLOAD, ZKAPRIV_DOWNLOAD } from "./links";
import { useReveal } from "./useReveal";
import { useScrollProgress } from "./useScrollProgress";

interface HeroProps {
  active: boolean;
}

/** The first screen, in the style of the chapters below: black, glass and a floor of dots. */
const Hero = ({ active }: HeroProps) => {
  const [ref, { live }] = useReveal<HTMLDivElement>(0.05);
  useScrollProgress(ref, live);
  return (
    <div ref={ref} className="hero-stage">
      <section className="quantic-hero" aria-labelledby="quantic-title">
        <div className="quantic-copy">
          <p className="quantic-status">
            <span aria-hidden="true" />
            {MAINNET_LIVE ? (
              <>
                <a href="#mainnet" className="quantic-status-link">Quantic Mainnet live</a> · Testnet open
              </>
            ) : (
              <>
                {TESTNET_LIVE ? "Quantic Testnet live" : "Quantic Testnet launching"} ·{" "}
                <a href="#mainnet" className="quantic-status-link">Mainnet coming soon</a>
              </>
            )}
            <span className="story-rule" aria-hidden="true" />
          </p>
          <h1 id="quantic-title" className="quantic-title">
            <span>ZOKA</span>{" "}
            <span className="quantic-pink">QUANTIC</span>
          </h1>
          <p className="quantic-tagline">Zero knowledge by default.</p>
          <p className="quantic-description">A private blockchain with post-quantum encryption.<br />Your keys. Your payments. Your business.</p>
          {!MAINNET_LIVE && <MainnetCountdown variant="hero" />}
          <div className="quantic-actions">
            <a
              href={MAINNET_LIVE ? MAINNET_WALLET_RELEASE : WALLET_DOWNLOAD}
              className="quantic-cta quantic-cta-primary"
              {...(MAINNET_LIVE ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <span>Download wallet</span>
              <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
            <a href={MAINNET_LIVE ? MAINNET_EXPLORER_URL : EXPLORER_URL} target="_blank" rel="noopener noreferrer" className="quantic-cta" aria-describedby="explorer-status">
              <span>Explore the network</span>
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
          <div className="hero-apps">
            <RingBadge
              href={MAINNET_LIVE ? MAINNET_WALLET_RELEASE : WALLET_DOWNLOAD}
              label="Download ZSilent for Windows"
              ring="ZSILENT • WINDOWS WALLET • "
              icon="desktop"
              motion="hover"
              external={MAINNET_LIVE}
            />
            <RingBadge
              href={MAINNET_LIVE ? MAINNET_ZKAPRIV_RELEASE : ZKAPRIV_DOWNLOAD}
              label="Download ZKAPriv for Android"
              ring="ZKAPRIV • ANDROID WALLET • "
              icon="phone"
              motion="hover"
              external={MAINNET_LIVE}
            />
            <p className="quantic-wallet-note">
              {MAINNET_LIVE ? "Wallets for the mainnet" : "Wallets"}: Windows and Android
              <br />
              <a href="#download">All downloads</a>
            </p>
          </div>
          <p className="quantic-wallet-note" id="explorer-status">ZokaScan: blocks, network charts and your own balance by view key.</p>
        </div>
        <div className="quantic-visual">
          <div className="hero-halo" aria-hidden="true" />
          <HeroVideo active={active} />
        </div>
        <button
          type="button"
          className="hero-scroll"
          onClick={() => document.getElementById("technology")?.scrollIntoView({ behavior: "smooth" })}
        >
          The technology <ArrowDown size={13} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </section>
      <ParticleFloor seed={0.6} className="hero-floor" />
    </div>
  );
};

export default Hero;
