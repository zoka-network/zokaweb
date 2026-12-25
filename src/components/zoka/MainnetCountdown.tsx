import { useEffect, useState } from "react";
import { MAINNET_NAME, MAINNET_OPENING_UNIX, MAINNET_TARGET_SHORT } from "./network";

// The countdown to the mainnet's opening. Until the date is announced
// (MAINNET_OPENING_UNIX null) it shows no number at all: the mainnet window
// says "Coming soon" with the quarter, and the hero adds nothing. With a value,
// both count down to it, in UTC, and say so once the time has come.

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");

/** "<weekday> <day> <month> <year> · HH:MM UTC": the same text in every browser and time zone. */
export const openingLabel = (unix: number) => {
  const d = new Date(unix * 1000);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
};

export const remainingParts = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return [
    { value: Math.floor(s / 86400), unit: "days", short: "d" },
    { value: Math.floor((s % 86400) / 3600), unit: "hours", short: "h" },
    { value: Math.floor((s % 3600) / 60), unit: "min", short: "m" },
    { value: s % 60, unit: "sec", short: "s" },
  ];
};

const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
};

interface Props {
  variant: "hero" | "panel";
  /** Only for tests: the site reads MAINNET_OPENING_UNIX. */
  opening?: number | null;
}

const MainnetCountdown = ({ variant, opening = MAINNET_OPENING_UNIX }: Props) => {
  const now = useNow(opening !== null);

  if (opening === null) {
    if (variant === "hero") return null;
    return (
      <p className="section-notice" data-countdown="soon">
        <span className="status-dot" />
        {`${MAINNET_NAME} · Coming soon · ${MAINNET_TARGET_SHORT}. The date is announced a week before.`}
      </p>
    );
  }

  const left = opening - now;
  const parts = remainingParts(left);
  const date = openingLabel(opening);

  if (variant === "hero") {
    return (
      <a href="#mainnet" className="mn-countdown-pill" data-countdown="hero">
        <span className="status-dot" aria-hidden="true" />
        {left > 0 ? (
          <>
            <span className="mn-countdown-pill-label">Mainnet opens in</span>
            <span role="timer" aria-label={`Mainnet opens ${date}`} className="mn-countdown-pill-time">
              {parts.map((p) => (
                <span key={p.unit}>
                  <strong>{p.unit === "days" ? p.value : two(p.value)}</strong>
                  {p.short}
                </span>
              ))}
            </span>
          </>
        ) : (
          <span className="mn-countdown-pill-label">Mainnet opening now</span>
        )}
      </a>
    );
  }

  return (
    <div className="space-y-5" data-countdown="panel">
      <p className="section-notice">
        <span className="status-dot" />
        {left > 0 ? `${MAINNET_NAME} · Opens ${date}.` : `${MAINNET_NAME} · Opening now: the first blocks are on their way.`}
      </p>
      {left > 0 && (
        <ol className="mn-countdown" role="timer" aria-label={`Time until ${MAINNET_NAME} opens`}>
          {parts.map((p) => (
            <li key={p.unit}>
              <strong>{p.unit === "days" ? p.value : two(p.value)}</strong>
              <span>{p.unit}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export default MainnetCountdown;
