import { useId } from "react";
import { POOL_URL } from "./links";
import "./pool-fab.css";

const RING_TEXT = "MINING POOL • MINING POOL • ";
// The ring text runs on a circle of this radius; textLength spreads it over
// the whole circumference, so the two halves meet without a gap.
const TEXT_RADIUS = 35.5;
const TEXT_LENGTH = 2 * Math.PI * TEXT_RADIUS;

/** Two crossed pickaxes, centred on (0, 0): one drawn, the other mirrored; each head arcs over its handle's top end. */
function Pickaxes() {
  const pickaxe = (
    <>
      <path d="M -11 11 L 11 -11" strokeWidth="2.4" />
      <path d="M 4.5 -17.5 Q 14.5 -14.5 17.5 -4.5" strokeWidth="3" />
    </>
  );
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g>{pickaxe}</g>
      <g transform="scale(-1 1)">{pickaxe}</g>
    </g>
  );
}

/**
 * The floating mining pool button on the home page: a ring of text that turns,
 * crossed pickaxes in Quantic pink that stay still and breathe, and the
 * testnet pool in a new tab. SVG and CSS only.
 */
export default function PoolFab() {
  const id = useId().replace(/:/g, "");
  const ringPath = `pool-fab-ring-${id}`;
  const glow = `pool-fab-glow-${id}`;
  const r = TEXT_RADIUS;
  return (
    <a
      className="pool-fab"
      href={POOL_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Mining pool: open the Zoka Quantic Testnet pool in a new tab"
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs>
          <path id={ringPath} d={`M 50 ${50 - r} A ${r} ${r} 0 1 1 50 ${50 + r} A ${r} ${r} 0 1 1 50 ${50 - r}`} />
          <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
        </defs>
        <circle className="pool-fab-edge" cx="50" cy="50" r="48.5" />
        <circle className="pool-fab-inner" cx="50" cy="50" r="29" />
        <g className="pool-fab-ring">
          <g className="pool-fab-ring-boost">
            <text className="pool-fab-text">
              <textPath href={`#${ringPath}`} textLength={TEXT_LENGTH} lengthAdjust="spacing">
                {RING_TEXT}
              </textPath>
            </text>
          </g>
        </g>
        <g transform="translate(50 50) scale(1.3)">
          <g className="pool-fab-glow-boost">
            <g className="pool-fab-glow" filter={`url(#${glow})`}>
              <Pickaxes />
            </g>
          </g>
          <g className="pool-fab-icon">
            <Pickaxes />
          </g>
        </g>
      </svg>
    </a>
  );
}
