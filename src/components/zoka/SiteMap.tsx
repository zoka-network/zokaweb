import { EXCHANGE_GUIDE, GITLAB_URL, MINER_RELEASE, NETWORK_STATUS_URL, PUBLIC_API_URL, REPO_BASE, papers } from "./links";
import { ecosystemApps, ecosystemMainnet } from "./ecosystem";
import { MAINNET_LIVE, TESTNET_LIVE } from "./network";

// The footer's map of the site, in columns like the footers of Aleo and Aptos.
// Hash links open the same windows as the menu (Tech, Download, Docs guides);
// the Ecosystem column is the menu's Apps, and the social icons sit just below.

export interface MapLink {
  label: string;
  href: string;
  external?: boolean;
}

const whitepaper = papers.find((p) => p.name === "Whitepaper")?.href ?? "/ZOKA_Quantic_Whitepaper.pdf";
const litepaper = papers.find((p) => p.name === "Litepaper")?.href ?? "/ZOKA_Quantic_Litepaper.pdf";

const siteMap: { title: string; links: MapLink[] }[] = [
  {
    title: "Ecosystem",
    links: [
      // From launch day the mainnet's sites come first and the testnet's say so.
      ...(MAINNET_LIVE ? ecosystemMainnet : []).map((app) => ({ label: app.name, href: app.href, external: true })),
      ...ecosystemApps.map((app) => ({
        label: MAINNET_LIVE ? `Testnet ${/[A-Z]/.test(app.name.slice(1)) ? app.name : app.name.toLowerCase()}` : app.name,
        href: app.href,
        external: true,
      })),
      { label: "Network status", href: NETWORK_STATUS_URL, external: true },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Download ZSilent", href: "#download" },
      { label: "ZKAPriv for Android", href: "#docs/android" },
      { label: "CLI miner", href: "#docs/cli-miner" },
      { label: "Mine with the pool", href: "#docs/pool" },
      { label: "Mine with XMRig", href: "#docs/stratum" },
      { label: "Run a node", href: "#docs/node" },
      { label: "Verify downloads", href: "#docs/verify" },
    ],
  },
  {
    title: "Learn",
    links: [
      { label: "Technology", href: "#tech" },
      { label: "Mainnet", href: "#mainnet" },
      { label: "Roadmap", href: "#docs/roadmap" },
      { label: "Tokenomics", href: "#docs/tokenomics" },
      { label: "Documentation", href: "#docs" },
      { label: "Whitepaper", href: whitepaper, external: true },
      { label: "Litepaper", href: litepaper, external: true },
      { label: "About · Manifesto", href: "#about" },
      { label: "Privacy", href: "/privacy" },
    ],
  },
  {
    title: "Build",
    links: [
      { label: "Build & develop", href: "#docs/developers" },
      { label: "Bug bounty", href: "#bounty" },
      { label: "Public API", href: PUBLIC_API_URL, external: true },
      { label: "Integration kit", href: EXCHANGE_GUIDE, external: true },
      { label: "Source on GitHub", href: REPO_BASE, external: true },
      { label: "GitLab mirror", href: GITLAB_URL, external: true },
      { label: "Releases", href: MINER_RELEASE.replace(/\/tag\/.*$/, ""), external: true },
      { label: "Repositories", href: "#github" },
    ],
  },
];

const SiteMap = () => (
  <div className="site-map">
    <div className="site-map-brand">
      <p className="site-map-name">ZOKA QUANTIC</p>
      <p className="site-map-tag">Zero knowledge by default.</p>
      <p className="site-map-status">
        <span aria-hidden="true" />
        {MAINNET_LIVE
          ? "Quantic Mainnet live · Quantic Testnet open"
          : `${TESTNET_LIVE ? "Quantic Testnet live" : "Quantic Testnet launching"} · Mainnet coming soon`}
      </p>
    </div>
    <nav className="site-map-columns" aria-label="Site map">
      {siteMap.map((column) => (
        <div key={column.title} className="site-map-column">
          <h2 className="site-map-title">{column.title}</h2>
          <ul>
            {column.links.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="site-map-link"
                >
                  {link.label}
                  {link.external && (
                    <span className="site-map-arrow" aria-hidden="true">
                      ↗
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  </div>
);

export default SiteMap;
