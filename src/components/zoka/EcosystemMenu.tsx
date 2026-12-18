import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ecosystemApps, ecosystemBuild, type EcosystemLink } from "./ecosystem";

const external = (href: string) => /^https?:\/\//.test(href) || href.endsWith(".pdf");

const EcosystemItem = ({ item, onPick }: { item: EcosystemLink; onPick: () => void }) => (
  <li>
    <a
      href={item.href}
      onClick={onPick}
      className="eco-item"
      {...(external(item.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      <span className="eco-item-head">
        <span className="eco-item-name">{item.name}</span>
        {item.tag && <span className="eco-tag">{item.tag}</span>}
        <ArrowUpRight className="eco-item-arrow" size={14} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <span className="eco-item-where">{item.where}</span>
      <span className="eco-item-text">{item.description}</span>
    </a>
  </li>
);

const EcosystemColumn = ({ title, items, onPick }: { title: string; items: EcosystemLink[]; onPick: () => void }) => (
  <div className="eco-column">
    <h2 className="eco-title">{title}</h2>
    <ul>
      {items.map((item) => (
        <EcosystemItem key={item.name} item={item} onPick={onPick} />
      ))}
    </ul>
  </div>
);

/** The menu's Ecosystem button: every Zoka site and tool, in one panel. */
const EcosystemMenu = () => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="eco"
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={toggle}
        type="button"
        className="eco-toggle"
        aria-expanded={open}
        aria-controls="ecosystem-menu"
        data-ecosystem-toggle
        onClick={() => setOpen((value) => !value)}
      >
        Ecosystem
        <ChevronDown className="eco-chevron" size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <div id="ecosystem-menu" className="eco-panel" hidden={!open}>
        <nav className="eco-columns" aria-label="Ecosystem">
          <EcosystemColumn title="Apps" items={ecosystemApps} onPick={close} />
          <EcosystemColumn title="Build" items={ecosystemBuild} onPick={close} />
        </nav>
        <div className="eco-foot">
          <span>
            <span className="eco-dot" aria-hidden="true" />
            Quantic Testnet · test coins have no value
          </span>
          <a href="#docs/developers" onClick={close} className="eco-foot-link">
            Build &amp; develop <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
};

/** The same sites in the phone menu: a short list under the sections. */
export const EcosystemMobile = ({ onPick }: { onPick: () => void }) => (
  <nav className="eco-mobile" aria-label="Ecosystem">
    {[
      { title: "Apps", items: ecosystemApps },
      { title: "Build", items: ecosystemBuild },
    ].map((group) => (
      <div key={group.title} className="eco-mobile-group">
        <h2 className="eco-title">{group.title}</h2>
        <ul>
          {group.items.map((item) => (
            <li key={item.name}>
              <a
                href={item.href}
                onClick={onPick}
                className="eco-mobile-item"
                {...(external(item.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <span className="eco-mobile-name">
                  {item.name}
                  {item.tag && <span className="eco-tag">{item.tag}</span>}
                </span>
                <span className="eco-mobile-where">{item.where}</span>
                <ArrowUpRight className="eco-mobile-arrow" size={15} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </nav>
);

export default EcosystemMenu;
