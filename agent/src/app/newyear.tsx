// The New Year page: one switch for the whole mode, then what it shows. Every change
// is saved and shown at once; the startup extension brings it back after a restart (src/core/festive.ts).

import { applyFestive, type Festive, FESTIVE_DEFAULT, FESTIVE_KEY, loadFestive, untilNewYear } from "../core/festive";
import { looksReady } from "./appearance";
import { count, t, type Key } from "./i18n";
import { BackLink, css, hooks } from "./ui";

declare const Spicetify: any;

interface Hooks { apply: typeof applyFestive; sleigh: () => void; gift?: () => void }
// The startup extension's own copy when it is there: only it can switch off what it switched on.
const live = (): Hooks | undefined => (window as unknown as { __spotifyAiFestive?: Hooks }).__spotifyAiFestive;

const section = { ...css.muted, textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 700, fontSize: 11, margin: "26px 0 10px" } as const;
const row = { display: "flex", alignItems: "center", gap: 12, margin: "12px 0", cursor: "pointer" } as const;
const box = { accentColor: "var(--spice-button, #1ed760)", width: 16, height: 16 } as const;

export function NewYearView({ onBack }: { onBack: () => void }) {
  const { useState, useEffect } = hooks();
  const [festive, setFestive] = useState(() => loadFestive());
  const [works] = useState(looksReady);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const save = (next: Festive | null) => {
    if (next) localStorage.setItem(FESTIVE_KEY, JSON.stringify(next));
    else localStorage.removeItem(FESTIVE_KEY);
    (live()?.apply ?? applyFestive)(next);
    setFestive(next);
  };
  const set = (patch: Partial<Festive>) => festive && save({ ...festive, ...patch });
  const left = untilNewYear(now);
  const option = (key: "lights" | "frost" | "pulse" | "hats" | "sleigh" | "countdown" | "gifts" | "calm", disabled = false) => (
    <label style={{ ...row, ...(disabled ? { opacity: 0.45, cursor: "default" } : {}) }}>
      <input type="checkbox" style={box} disabled={disabled} checked={!!festive?.[key]} onChange={() => set({ [key]: !festive?.[key] })} />
      <span>{t(`ny.${key}` as Key)}</span>
    </label>
  );

  return (
    <div style={{ ...css.column, marginTop: 20, maxWidth: 640 }}>
      <BackLink label={t("back.tools")} onClick={onBack} />
      <h2 style={{ fontSize: 20, margin: "6px 0 4px" }}>🎄 {t("f.newyear.title")}</h2>
      <p style={{ ...css.muted, margin: 0 }}>{t("ny.note")}</p>
      {!works && <p style={{ ...css.notice, marginTop: 16 }}>{t("look.missing")}</p>}

      <div className="sai-ny-hero">
        <div>
          <div style={{ fontSize: 13, opacity: 0.85 }}>{left.holidays ? t("ny.happy") : t("ny.left")}</div>
          {!left.holidays && <div className="big">{count(left.days, "day")} · {left.clock}</div>}
        </div>
        <button style={festive ? css.secondary : css.primary} onClick={() => save(festive ? null : { ...FESTIVE_DEFAULT })}>
          {t(festive ? "ny.turnOff" : "ny.turnOn")}
        </button>
      </div>

      {festive && (
        <div className="sai-in">
          <div style={section}>{t("ny.snow")} <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>{t("look.fps")}</span></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[0, 1, 2, 3].map((level) => (
              <button key={level} className={`sai-pill${festive.snow === level ? " on" : ""}`} onClick={() => set({ snow: level })}>
                {t(`ny.snow${level}` as Key)}
              </button>
            ))}
          </div>
          <p style={{ ...css.muted, margin: "10px 0 0", fontSize: 13 }}>{t("ny.snowNote")}</p>

          <div style={section}>{t("ny.extras")}</div>
          {option("lights")}
          {option("frost")}
          {option("hats")}
          {option("pulse", !festive.lights && !festive.hats)}
          {option("sleigh")}
          {option("gifts")}
          {option("countdown")}
          {option("calm")}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            <button style={css.secondary} onClick={() => live()?.sleigh()} disabled={!live() || !festive.sleigh}>🛷 {t("ny.sleighNow")}</button>
            <button style={css.secondary} onClick={() => live()?.gift?.()} disabled={!live()?.gift}>🎁 {t("ny.giftNow")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
