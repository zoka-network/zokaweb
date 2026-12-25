import { useId } from "react";
import "./ring-badge.css";

// The ring text runs on a circle of this radius; textLength spreads it over
// the whole circumference, so the two ends meet without a gap.
const TEXT_RADIUS = 35.5;
const TEXT_LENGTH = 2 * Math.PI * TEXT_RADIUS;

export type RingBadgeIcon = "pool" | "desktop" | "phone";

/** The line icons, centred on (0, 0) and about 36 units across. */
function Icon({ name }: { name: RingBadgeIcon }) {
  if (name === "pool") {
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
  if (name === "desktop") {
    return (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4">
        <rect x="-15" y="-12.5" width="30" height="20" rx="2.6" />
        <path d="M 0 7.5 V 12.5" />
        <path d="M -7 13 H 7" />
      </g>
    );
  }
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4">
      <rect x="-9" y="-15.5" width="18" height="31" rx="3.4" />
      <path d="M -2.8 10.6 H 2.8" />
    </g>
  );
}

interface RingBadgeProps {
  href: string;
  /** The link's accessible name. */
  label: string;
  /** The text around the ring, about 28 characters ending in " • ". */
  ring: string;
  icon: RingBadgeIcon;
  /** "always": the ring turns and the icon breathes; "hover": both wait for the pointer or the focus. */
  motion?: "always" | "hover";
  /** Open in a new tab (pages); direct downloads stay in the same tab. */
  external?: boolean;
  className?: string;
}

/**
 * A round link in the style of the floating pool button: black glass, thin
 * grey rings, white monospace text around the edge and a pink line icon in
 * the middle. SVG and CSS only.
 */
export default function RingBadge({ href, label, ring, icon, motion = "always", external = false, className }: RingBadgeProps) {
  const id = useId().replace(/:/g, "");
  const ringPath = `ring-badge-path-${id}`;
  const glow = `ring-badge-glow-${id}`;
  const r = TEXT_RADIUS;
  return (
    <a
      className={["ring-badge", `ring-badge--${motion}`, className].filter(Boolean).join(" ")}
      href={href}
      aria-label={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs>
          <path id={ringPath} d={`M 50 ${50 - r} A ${r} ${r} 0 1 1 50 ${50 + r} A ${r} ${r} 0 1 1 50 ${50 - r}`} />
          <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
        </defs>
        <circle className="ring-badge-edge" cx="50" cy="50" r="48.5" />
        <circle className="ring-badge-inner" cx="50" cy="50" r="29" />
        <g className="ring-badge-ring">
          <text className="ring-badge-text">
            <textPath href={`#${ringPath}`} textLength={TEXT_LENGTH} lengthAdjust="spacing">
              {ring}
            </textPath>
          </text>
        </g>
        <g transform="translate(50 50) scale(1.2)">
          <g className="ring-badge-glow" filter={`url(#${glow})`}>
            <Icon name={icon} />
          </g>
          <g className="ring-badge-icon">
            <Icon name={icon} />
          </g>
        </g>
      </svg>
    </a>
  );
}
