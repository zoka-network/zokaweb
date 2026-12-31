import { useEffect, useState } from "react";
import { BOUNTY_PAUSED, SEASON, seasonCloses, seasonStatus, type SeasonConfig } from "./bounty/program";
import { remainingParts } from "./MainnetCountdown";

const MINUTE = 60_000;

interface Props {
  /** Only for tests: the site reads SEASON, BOUNTY_PAUSED and the clock. */
  season?: SeasonConfig;
  paused?: boolean;
  now?: number;
}

/**
 * A quiet line under the hero's text: the time left until the bug bounty
 * season opens and, while it is open, until it closes. Nothing without a date,
 * once it is over or while the program is paused. No seconds: it changes once a
 * minute.
 */
const SeasonCountdown = ({ season = SEASON, paused = BOUNTY_PAUSED, now }: Props) => {
  const [clock, setClock] = useState(() => now ?? Date.now());
  useEffect(() => {
    if (now !== undefined) return;
    const id = window.setInterval(() => setClock(Date.now()), MINUTE / 4);
    return () => window.clearInterval(id);
  }, [now]);

  const status = seasonStatus(season, clock);
  const target = status === "open" ? seasonCloses(season) : status === "upcoming" && season.opensAt ? Date.parse(season.opensAt) : null;
  if (paused || target === null) return null;

  // Rounded up to the minute, so the last one reads 1m and not 0m.
  const parts = remainingParts(Math.ceil((target - clock) / MINUTE) * 60).slice(0, 3);
  const label = `Bug bounty season ${season.number} ${status === "open" ? "closes" : "opens"} in`;
  return (
    <a href="#bounty" className="mn-countdown-pill" data-countdown="season">
      <span className="mn-countdown-pill-label">{label}</span>{" "}
      <span className="mn-countdown-pill-time">
        {parts.map((p) => (
          <span key={p.unit}>
            <strong>{p.value}</strong>
            {p.short}
          </span>
        ))}
      </span>
    </a>
  );
};

export default SeasonCountdown;
