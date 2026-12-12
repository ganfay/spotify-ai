// New Year mode: snow with crystals and depth, a warm string of lights that glows to the beat, Santa hats
// with a floppy top (festive-hat.ts), a rare sleigh, gifts, and a small countdown in the top bar that ends in
// fireworks at midnight. Part of the startup extension, so it must cost nothing while
// it is off: one read of local storage. Everything is drawn over Spotify and lets every
// click through (pointer-events: none), except the gifts.
// No imports from the app: this file ends up in the code that runs at every start.

import { bulbSvg, giftSvg, PREDICTIONS, SLEIGH_SVG, warmLights, type Bulb } from "./festive-art";
import { frost, FROST_STYLE, GLASS_CARDS } from "./festive-frost";
import { HAT_STYLE, hats } from "./festive-hat";
import { reduced, setCalm } from "./festive-motion";

export const FESTIVE_KEY = "spotify-ai:festive";
const FIRED_KEY = "spotify-ai:festive:fired";
const SLEIGH_KEY = "spotify-ai:festive:sleigh";

export interface Festive {
  /** 0 none, 1 light, 2 normal, 3 blizzard. */
  snow: number;
  /** A fir garland with warm lights along the top of the window. */
  lights: boolean;
  /** Hoarfrost growing in from the edges of the glass panels. */
  frost: boolean;
  /** The lights glow and the hats hop to the beat of the music. */
  pulse: boolean;
  /** Santa hats with a floppy top on the avatar and the playing track's cover in the player bar. */
  hats: boolean;
  /** Santa's sleigh, rarely. */
  sleigh: boolean;
  /** Days until New Year in the top bar; fireworks at midnight. */
  countdown: boolean;
  /** Gifts fall on parachutes now and then; each holds a prediction. */
  gifts: boolean;
  /** Calm motion: less snow, no puffs, the lights and hats hang still. Off by default (festive-motion.ts). */
  calm: boolean;
}

export const FESTIVE_DEFAULT: Festive = { snow: 2, lights: true, frost: true, pulse: true, hats: true, sleigh: true, countdown: true, gifts: true, calm: false };

export function loadFestive(): Festive | null {
  try {
    const raw = localStorage.getItem(FESTIVE_KEY);
    if (!raw) return null;
    const f = JSON.parse(raw) as Partial<Festive>;
    // Switches that a setting saved by an older version does not have start on;
    // the ones it has but this version dropped (tree) are left out.
    return {
      snow: Math.max(0, Math.min(3, Math.round(Number(f.snow ?? FESTIVE_DEFAULT.snow)) || 0)),
      lights: f.lights !== false,
      frost: f.frost !== false,
      pulse: f.pulse !== false,
      hats: f.hats !== false,
      sleigh: f.sleigh !== false,
      countdown: f.countdown !== false,
      gifts: f.gifts !== false,
      calm: f.calm === true,
    };
  } catch {
    return null;
  }
}

// ---- Time until New Year (pure, tested) ----

export interface Left {
  /** Milliseconds until the next 1 January, 00:00 local time. */
  ms: number;
  days: number;
  /** HH:MM:SS of the part under one day. */
  clock: string;
  /** The year that starts at that midnight. */
  year: number;
  /** 1–14 January: still the holidays (up to the Old New Year). */
  holidays: boolean;
}

export function untilNewYear(now: Date): Left {
  const year = now.getFullYear() + 1;
  const ms = new Date(year, 0, 1).getTime() - now.getTime();
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const rest = total % 86400;
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(Math.floor(rest / 3600))}:${pad(Math.floor((rest % 3600) / 60))}:${pad(rest % 60)}`;
  return { ms, days, clock, year, holidays: now.getMonth() === 0 && now.getDate() <= 14 };
}

// ---- Texts for the top bar (the app's own texts live in src/app/i18n.ts) ----

const TEXT: Record<string, { days: (n: number) => string; until: string; happy: string }> = {
  en: { days: (n) => `${n} ${n === 1 ? "day" : "days"}`, until: "until New Year", happy: "Happy New Year!" },
  uk: { days: (n) => `${n} ${plural(n, "день", "дні", "днів")}`, until: "до Нового року", happy: "З Новим роком!" },
  ru: { days: (n) => `${n} ${plural(n, "день", "дня", "дней")}`, until: "до Нового года", happy: "С Новым годом!" },
  de: { days: (n) => `${n} ${n === 1 ? "Tag" : "Tage"}`, until: "bis Neujahr", happy: "Frohes neues Jahr!" },
};

function plural(n: number, one: string, few: string, many: string): string {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}

function language(): string {
  let chosen = "auto";
  try { chosen = JSON.parse(localStorage.getItem("spotify-ai:settings") || "{}").language || "auto"; } catch { /* default */ }
  const s = (window as unknown as { Spicetify?: any }).Spicetify;
  const raw = chosen !== "auto" ? chosen : String(s?.Locale?.getLocale?.() ?? navigator.language ?? "en");
  const code = raw.slice(0, 2).toLowerCase();
  return code in TEXT ? code : "en";
}

/** The small top-bar chip: "❄ 20" (days left), "❄ 03:12:45" on the last day, "🎆 2027" in the holidays. */
export function chipText(left: Left): string {
  if (left.holidays) return `🎆 ${left.year - 1}`;
  if (left.days === 0) return `❄ ${left.clock}`;
  return `❄ ${left.days}`;
}

/**
 * What the chip shows, in parts: a picture, the big value and a small word after it.
 * "19" + "days", "03:12:45" + "" on the last day, "2027" + "" in the holidays. Pure, tested.
 */
export function chipParts(left: Left, lang: string): { icon: "flake" | "star"; value: string; unit: string } {
  const t = TEXT[lang] ?? TEXT.en!;
  if (left.holidays) return { icon: "star", value: String(left.year - 1), unit: "" };
  if (left.days === 0) return { icon: "flake", value: left.clock, unit: "" };
  return { icon: "flake", value: String(left.days), unit: t.days(left.days).replace(/^\d+\s*/, "") };
}

/** Its tooltip, in words: "20 days until New Year", "Happy New Year!". */
export function chipTitle(left: Left, lang: string): string {
  const t = TEXT[lang] ?? TEXT.en!;
  if (left.holidays) return t.happy;
  if (left.days === 0) return `${left.clock} ${t.until}`;
  return `${t.days(left.days)} ${t.until}`;
}

// ---- Shared helpers ----

const spicetify = () => (window as unknown as { Spicetify?: any }).Spicetify;
/**
 * How wide the window's own buttons (minimise, maximise, close) are in the top-right corner.
 * Only Windows draws them over the page; Spotify keeps 135 system pixels free for them,
 * which its zoom (--zoom-level, in per cent) turns into fewer or more CSS pixels. 0 elsewhere.
 */
function captionWidth(): number {
  const windows = document.querySelector(".spotify__os--is-windows") ?? (/Windows/.test(navigator.userAgent) ? document.body : null);
  if (!windows) return 0;
  const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--zoom-level")) || 100;
  return Math.round(135 / (zoom / 100));
}

/**
 * The window's own buttons, through Spotify's desktop services: hiding the system ones (Windows
 * paints a dark box behind them that no style can reach) and minimising, maximising and closing
 * the window. The requests are tiny protobuf messages, all { state: int32 = 1 }:
 * spotify.desktop.window_state_esperanto.proto.DesktopWindowState (Spotify 1.3.13). Null when
 * this Spotify has none of it; then the system buttons stay.
 */
interface WindowApi { show: (on: boolean) => Promise<unknown>; state: () => Promise<number>; set: (state: number) => Promise<unknown>; close: () => Promise<unknown> }
const WINDOW_SERVICE = "spotify.desktop.window_state_esperanto.proto.DesktopWindowState";
export const WINDOW_STATE = { normal: 1, maximized: 2, minimized: 3 } as const;
function windowApi(): WindowApi | null {
  const native = spicetify()?.Platform?.NativeAPI;
  const transport = native?._updateUiClient?.transport;
  if (typeof native?.setWindowButtonsVisibility !== "function" || typeof transport?.callSingle !== "function") return null;
  const call = (method: string, payload: number[] = []) => transport.callSingle({ service: WINDOW_SERVICE, method, payload: new Uint8Array(payload) }) as Promise<Uint8Array>;
  return {
    show: (on) => native.setWindowButtonsVisibility(on),
    state: async () => { const r = await call("GetWindowState"); return r?.[0] === 8 ? (r[1] ?? 0) : 0; },
    set: (state) => call("SetWindowState", [8, state]),
    close: () => call("CloseWindow"),
  };
}

const CAPTION_ICONS = {
  min: '<svg viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor" stroke-width="1"/></svg>',
  max: '<svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1.2" fill="none" stroke="currentColor" stroke-width="1"/></svg>',
  restore: '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><rect x=".5" y="2.5" width="7" height="7" rx="1.1"/><path d="M2.5 2.5V1.6C2.5 1 3 .5 3.6 .5h4.8C9 .5 9.5 1 9.5 1.6v4.8c0 .6-.5 1.1-1.1 1.1H7.5"/></svg>',
  close: '<svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" stroke-width="1.05"/></svg>',
};

/**
 * Our own minimise / maximise / close in the glass capsule, in place of the system buttons.
 * They appear only once Spotify has answered for the window; if anything fails later, the
 * system buttons come back. Returns how to undo it.
 */
function ownCaption(capsule: HTMLElement): () => void {
  let api: WindowApi | null = null, alive = true, hidden = false;
  const giveBack = () => {
    if (hidden) void api?.show(true).catch(() => {});
    hidden = false;
    capsule.classList.remove("own");
    capsule.replaceChildren();
  };
  const button = (kind: keyof typeof CAPTION_ICONS, label: string, act: () => Promise<unknown>) => {
    const b = document.createElement("button");
    b.className = `sai-caption-btn ${kind}`;
    b.setAttribute("aria-label", label);
    b.innerHTML = CAPTION_ICONS[kind];
    b.addEventListener("click", () => { act().catch((e) => { console.warn("[spotify-ai] window button:", e); giveBack(); }); });
    return b;
  };
  let maxBtn: HTMLButtonElement | null = null;
  const sync = async () => {
    if (!api || !maxBtn) return;
    const max = (await api.state().catch(() => 0)) === WINDOW_STATE.maximized;
    maxBtn.innerHTML = CAPTION_ICONS[max ? "restore" : "max"];
    maxBtn.setAttribute("aria-label", max ? "Restore" : "Maximize");
  };
  // Spicetify fills Platform a moment after start: wait for it (up to a minute).
  let tries = 0;
  const look = setInterval(async () => {
    if (++tries > 120 || !alive) { clearInterval(look); return; }
    const found = windowApi();
    if (!found) return;
    clearInterval(look);
    try {
      await found.state(); // Spotify answers for this window: the buttons will work
      if (!alive) return;
      api = found;
      await api.show(false);
      hidden = true;
      maxBtn = button("max", "Maximize", async () => api!.set((await api!.state()) === WINDOW_STATE.maximized ? WINDOW_STATE.normal : WINDOW_STATE.maximized));
      capsule.replaceChildren(
        button("min", "Minimize", () => api!.set(WINDOW_STATE.minimized)),
        maxBtn,
        button("close", "Close", () => api!.close()),
      );
      capsule.classList.add("own");
      void sync();
    } catch (e) {
      console.warn("[spotify-ai] own window buttons not available:", e);
      giveBack();
    }
  }, 500);
  const onResize = () => void sync();
  addEventListener("resize", onResize, { passive: true });
  addEventListener("beforeunload", giveBack);
  return () => {
    alive = false;
    clearInterval(look);
    removeEventListener("resize", onResize);
    removeEventListener("beforeunload", giveBack);
    giveBack();
  };
}

/** Spotify hides its controls (lyrics or full screen after a few seconds without the mouse). */
const immersive = () => document.documentElement.hasAttribute("data-sai-immersive");

/** Calls found(el) once the selector exists (Spotify draws its parts a moment after start). */
function waitFor(selector: string, found: (el: HTMLElement) => void): () => void {
  let tries = 0;
  const look = () => {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) { clearInterval(timer); found(el); } else if (++tries > 120) clearInterval(timer);
  };
  const timer = setInterval(look, 500);
  look();
  return () => clearInterval(timer);
}

// ---- Snow and fireworks: one canvas ----

/**
 * Layers of snow, far to near. Far flakes are tiny, pale, slow dots that move less with the
 * wind; the middle ones are crisp round grains; the near ones are real six-armed crystals
 * that turn slowly as they fall. Each look is drawn once into a sprite, never per frame.
 * No big blurred flakes: on a dark screen they read as grey smudges, not as snow.
 */
interface Layer { r: number; alpha: number; soft: number; vy: number; spread: number; swing: number; wind: number; lands: boolean; resp: number; crystal: boolean }
const LAYERS: Layer[] = [
  { r: 1.1, alpha: 0.5, soft: 0.3, vy: 0.32, spread: 0.15, swing: 0.22, wind: 0.5, lands: false, resp: 0.02, crystal: false },
  { r: 1.9, alpha: 0.92, soft: 0.1, vy: 0.6, spread: 0.22, swing: 0.42, wind: 0.8, lands: true, resp: 0.035, crystal: false },
  { r: 9, alpha: 0.95, soft: 0, vy: 0.95, spread: 0.25, swing: 0.6, wind: 1, lands: true, resp: 0.045, crystal: true },
];
/** Share of the falling flakes in each layer. */
const MIX = [0.5, 0.36, 0.14];
/** Flakes per snow level. */
const FLAKES = [0, 40, 80, 160];
/** Fireworks and confetti: warm golds and soft reds instead of a rainbow. */
const COLORS = ["#ffd27a", "#ffb347", "#fff1d6", "#ff8a5c", "#ffe08a", "#f4a9a0"];

/** fall: its own falling speed; vx/vy: how it moves now (it eases towards where the wind and its sway push it). */
interface Flake { x: number; y: number; k: number; fall: number; vx: number; vy: number; swing: number; phase: number; phase2: number; freq: number; layer: number; rot: number; spin: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string; rocket: boolean; target?: number }

class Sky {
  private canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  private flakes: Flake[] = [];
  private sparks: Spark[] = [];
  private sprites: HTMLCanvasElement[] = [];
  private drift: number[] = [];
  private driftFill: CanvasGradient | null = null;
  private driftFor = -1;
  private bar = { top: Infinity, left: 0, right: 0 };
  private mouse = { x: -999, y: -999 };
  private playing = true;
  private frame = 0;
  private last = 0;
  private fireworksUntil = 0;
  private nextRocket = 0;
  private stops: (() => void)[] = [];
  private scale = Math.min(window.devicePixelRatio || 1, 1.5);
  private wanted = 0;
  private cleared = false;
  private running = false;
  /** The wind now and where it is heading: a new gust every few seconds, reached slowly. */
  private wind = 0;
  private gust = 0.3;
  private nextGust = 0;

  constructor(level: number) {
    this.canvas.id = "sai-festive-sky";
    Object.assign(this.canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "2147483000" });
    document.body.appendChild(this.canvas);
    for (const l of LAYERS) this.sprites.push(sprite(l, this.scale));
    this.setLevel(level);
    this.resize();
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      addEventListener(type, fn, { passive: true });
      this.stops.push(() => removeEventListener(type, fn));
    };
    on("resize", () => this.resize());
    on("mousemove", (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    // A click anywhere sends up a small puff of snow (the click itself still reaches Spotify).
    on("mousedown", (e) => { if (this.wanted && !reduced()) this.puff(e.clientX, e.clientY, 10, 2.2); });
    // Where the player bar is (snow piles up on it), and whether music plays (snow slows when paused).
    const watch = setInterval(() => {
      // Snow settles on the player bar, or on the bottom edge of the window when the bar is hidden.
      const bar = document.querySelector(".Root__now-playing-bar")?.getBoundingClientRect();
      const ledge = bar && bar.height > 0 && !immersive() ? { top: bar.top, left: bar.left, right: bar.right } : { top: innerHeight, left: 0, right: innerWidth };
      if (Math.abs(ledge.top - this.bar.top) > 20) this.drift.fill(0);
      this.bar = ledge;
      // Spicetify's isPlaying throws until Spotify's player has a state (right after start).
      try {
        const p = spicetify()?.Player;
        this.playing = typeof p?.isPlaying === "function" ? !!p.isPlaying() : true;
      } catch { this.playing = true; }
    }, 1000);
    this.stops.push(() => clearInterval(watch));
    // A new song: snow bursts out of its cover.
    const songchange = () => {
      const cover = document.querySelector(".main-nowPlayingWidget-coverArt")?.getBoundingClientRect();
      if (cover && this.wanted && !reduced() && !immersive()) this.puff(cover.left + cover.width / 2, cover.top + cover.height / 2, 24, 3.2);
    };
    this.stops.push(onPlayer("songchange", songchange));
    this.wake();
  }

  /** Starts the frame loop if it was asleep (it sleeps when there is nothing to draw). */
  private wake() {
    if (this.running) return;
    this.running = true;
    this.cleared = false;
    this.last = 0;
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  setLevel(level: number) {
    const less = reduced() ? 0.4 : 1;
    this.wanted = Math.round((FLAKES[level] ?? 0) * less);
    this.flakes = this.flakes.slice(0, this.wanted);
    while (this.flakes.length < this.wanted) this.flakes.push(this.flake(true));
    if (!this.wanted) this.drift.fill(0);
    this.wake();
  }

  /** Golden dust behind the sleigh. */
  dust(x: number, y: number) {
    for (let i = 0; i < 2; i++) {
      this.sparks.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, vx: -Math.random() * 0.6, vy: Math.random() * 0.6, life: 0.9, color: Math.random() < 0.3 ? "#ffffff" : "#ffd96b", rocket: false });
    }
    this.wake();
  }

  /** A burst of confetti (an opened gift). */
  confetti(x: number, y: number) {
    for (let i = 0; i < 50; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 2 + Math.random() * 5;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: COLORS[i % COLORS.length]!, rocket: false });
    }
    this.wake();
  }

  fireworks(seconds: number) {
    this.fireworksUntil = performance.now() + seconds * 1000;
    this.nextRocket = 0;
    this.wake();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.running = false;
    for (const stop of this.stops) stop();
    this.canvas.remove();
  }

  private resize() {
    this.canvas.width = Math.round(innerWidth * this.scale);
    this.canvas.height = Math.round(innerHeight * this.scale);
    this.drift = new Array(Math.ceil(innerWidth / 6) + 1).fill(0);
    this.driftFor = -1;
  }

  /** A new flake: in a random layer by MIX (or the given one), anywhere on screen or just above it. */
  private flake(anywhere: boolean, layer?: number, x?: number, y?: number): Flake {
    if (layer === undefined) {
      const r = Math.random();
      layer = r < MIX[0]! ? 0 : r < MIX[0]! + MIX[1]! ? 1 : 2;
    }
    const l = LAYERS[layer]!;
    return {
      x: x ?? Math.random() * innerWidth,
      y: y ?? (anywhere ? Math.random() * innerHeight : -10),
      // Many small flakes, few big ones; crystals stay big enough to show their arms.
      k: l.crystal ? 0.75 + Math.random() * 0.6 : 0.55 + Math.random() ** 2 * 0.95,
      fall: l.vy * (1 - l.spread + Math.random() * l.spread * 2),
      vx: 0,
      vy: l.vy,
      swing: l.swing * (0.6 + Math.random() * 0.8),
      phase: Math.random() * Math.PI * 2,
      phase2: Math.random() * Math.PI * 2,
      freq: 0.01 + Math.random() * 0.014,
      layer,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.03,
    };
  }

  /** Flakes thrown out of a point; they join the normal snow and fall away. */
  private puff(x: number, y: number, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const f = this.flake(false, 1 + (i % 2), x, y);
      const a = Math.random() * Math.PI * 2;
      f.vx = Math.cos(a) * power * Math.random();
      f.vy = Math.sin(a) * power * Math.random() - power * 0.6;
      this.flakes.push(f);
    }
    this.wake();
  }

  private tick(now: number) {
    this.frame = requestAnimationFrame((t) => this.tick(t));
    // About 40 frames a second is plenty for snow and saves the CPU for Spotify.
    if (now - this.last < 24) return;
    const step = Math.min(3, (now - this.last) / 16.7);
    this.last = now;
    // A hidden window draws nothing (the browser slows the frames down anyway).
    if (document.hidden) return;
    const ctx = this.ctx;
    const s = this.scale;
    // Nothing to draw (snow off, no fireworks, the drift melted): clear once, then the loop sleeps until wake().
    const idle = !this.flakes.length && !this.sparks.length && now >= this.fireworksUntil && !this.drift.some((h) => h > 0.2);
    if (idle && this.cleared) { cancelAnimationFrame(this.frame); this.running = false; return; }
    this.cleared = idle;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Paused music: the snow slows down (gently, through the flakes' own inertia).
    const pace = this.playing ? 1 : 0.35;
    // Gusts: every few seconds a new one, the other way round (so the snow does not pile
    // up on one side), and the wind turns towards it slowly. A blizzard blows harder.
    if (now >= this.nextGust) {
      const strong = this.wanted > 150 ? 1.6 : 0.55;
      this.gust = -Math.sign(this.gust || 1) * strong * (0.3 + Math.random() * 0.7);
      this.nextGust = now + 4000 + Math.random() * 5000;
    }
    this.wind += (this.gust - this.wind) * 0.008 * step;
    const wind = this.wind;
    const col = 6;
    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i]!;
      const l = LAYERS[f.layer]!;
      f.phase += f.freq * step;
      f.phase2 += f.freq * 1.63 * step;
      // Where the air pushes it: the wind, its own sway (two waves, so it never repeats),
      // a little flutter in the fall. The flake eases towards that: inertia, no jerks.
      const tx = (wind * l.wind + f.swing * (Math.sin(f.phase) + 0.45 * Math.sin(f.phase2))) * pace;
      const ty = f.fall * (1 + 0.12 * Math.sin(f.phase2 * 0.7)) * pace;
      f.vx += (tx - f.vx) * l.resp * step;
      f.vy += (ty - f.vy) * l.resp * 1.2 * step;
      // The mouse pushes the near flakes away (the far ones are "behind the glass").
      if (f.layer === 1 || f.layer === 2) {
        const dx = f.x - this.mouse.x, dy = f.y - this.mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 6400 && d2 > 1) {
          const d = Math.sqrt(d2), push = (1 - d / 80) * 0.5 * step * l.wind;
          f.vx += (dx / d) * push;
          f.vy += (dy / d) * push;
        }
      }
      f.x += f.vx * step;
      f.y += f.vy * step;
      // Landing on the player bar: the flake becomes part of the snowdrift.
      if (l.lands) {
        const c = Math.floor(f.x / col);
        const onBar = f.x > this.bar.left && f.x < this.bar.right && this.drift[c] !== undefined;
        if (onBar && f.y >= this.bar.top - this.drift[c]! && f.y < this.bar.top + 12) {
          this.drift[c] = Math.min(7, this.drift[c]! + l.r * 0.12);
          if (this.drift[c - 1] !== undefined) this.drift[c - 1] = Math.min(7, this.drift[c - 1]! + l.r * 0.05);
          if (this.drift[c + 1] !== undefined) this.drift[c + 1] = Math.min(7, this.drift[c + 1]! + l.r * 0.05);
          this.respawn(i);
          continue;
        }
      }
      if (f.y > innerHeight + 40) {
        this.respawn(i);
        continue;
      }
      // Blown out on one side, it comes back on the other.
      if (f.x > innerWidth + 40) f.x = -40;
      else if (f.x < -40) f.x = innerWidth + 40;
      if (f.y < -40) continue;
      const sp = this.sprites[f.layer]!;
      const w = sp.width * f.k * (l.crystal ? 0.5 : 1);
      if (l.crystal) {
        // A crystal turns slowly as it falls (and a bit faster in the wind).
        f.rot += (f.spin + f.vx * 0.004) * step;
        ctx.setTransform(Math.cos(f.rot), Math.sin(f.rot), -Math.sin(f.rot), Math.cos(f.rot), f.x * s, f.y * s);
        ctx.drawImage(sp, -w / 2, -w / 2, w, w);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else ctx.drawImage(sp, f.x * s - w / 2, f.y * s - w / 2, w, w);
    }
    this.drawDrift(step);
    this.drawFireworks(now, step);
  }

  /** A flake that left the window comes back at the top, unless there are more than wanted (a puff). */
  private respawn(i: number) {
    const f = this.flakes[i]!;
    if (this.flakes.length > this.wanted) this.flakes.splice(i, 1);
    else this.flakes[i] = this.flake(false);
  }

  /** The snowdrift on the player bar: grows slowly, melts even more slowly, soft rounded top. */
  private drawDrift(step: number) {
    if (this.bar.top === Infinity || !this.drift.some((h) => h > 0.2)) return;
    const ctx = this.ctx, s = this.scale, col = 6;
    if (this.driftFor !== this.bar.top) {
      this.driftFor = this.bar.top;
      this.driftFill = ctx.createLinearGradient(0, (this.bar.top - 7) * s, 0, this.bar.top * s);
      this.driftFill.addColorStop(0, "rgba(255,255,255,.85)");
      this.driftFill.addColorStop(1, "rgba(214,228,245,.6)");
    }
    ctx.fillStyle = this.driftFill!;
    ctx.beginPath();
    ctx.moveTo(this.bar.left * s, this.bar.top * s);
    let px = this.bar.left, py = this.bar.top;
    for (let c = 0; c < this.drift.length; c++) {
      const x = c * col + col / 2;
      if (x < this.bar.left || x > this.bar.right) continue;
      this.drift[c] = Math.max(0, this.drift[c]! - 0.0012 * step);
      const y = this.bar.top - this.drift[c]!;
      // A curve through the middles between the columns: no steps on the top of the snow.
      ctx.quadraticCurveTo(px * s, py * s, ((px + x) / 2) * s, ((py + y) / 2) * s);
      px = x;
      py = y;
    }
    ctx.lineTo(this.bar.right * s, this.bar.top * s);
    ctx.closePath();
    ctx.fill();
  }

  private drawFireworks(now: number, step: number) {
    // New rockets only while there are not too many sparks (keeps the frame time flat).
    if (now < this.fireworksUntil && now >= this.nextRocket && this.sparks.length < 600) {
      this.nextRocket = now + 300 + Math.random() * 700;
      this.sparks.push({
        x: innerWidth * (0.15 + Math.random() * 0.7), y: innerHeight, vx: (Math.random() - 0.5) * 1.5, vy: -(9 + Math.random() * 4),
        life: 1, color: "#fff6d5", rocket: true, target: innerHeight * (0.15 + Math.random() * 0.35),
      });
    }
    if (!this.sparks.length) return;
    const ctx = this.ctx, s = this.scale;
    ctx.globalCompositeOperation = "lighter";
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i]!;
      p.x += p.vx * step;
      p.y += p.vy * step;
      if (p.rocket) {
        p.vy += 0.12 * step;
        if (p.y <= p.target! || p.vy >= -1) {
          this.sparks.splice(i, 1);
          const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
          const n = 48;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2, v = 2 + Math.random() * 3.5;
            this.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: Math.random() < 0.2 ? "#ffffff" : color, rocket: false });
          }
          continue;
        }
      } else {
        p.vx *= 0.975;
        p.vy = p.vy * 0.975 + 0.06 * step;
        p.life -= 0.012 * step;
        if (p.life <= 0) { this.sparks.splice(i, 1); continue; }
      }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect((p.x - 1) * s, (p.y - 1) * s, (p.rocket ? 3 : 2.2) * s, (p.rocket ? 3 : 2.2) * s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

/** One sprite per layer, drawn once: a round grain, or a six-armed crystal for the near layer. */
function sprite(l: Layer, scale: number): HTMLCanvasElement {
  // Crystals are drawn at twice the size and shrunk when drawn: thin arms stay crisp.
  const r = l.r * scale * (l.crystal ? 2 : 1);
  const c = document.createElement("canvas");
  c.width = c.height = Math.ceil(r * 2 + 4);
  const g = c.getContext("2d")!;
  const m = c.width / 2;
  if (l.crystal) {
    // A faint cold glow behind it, so it stays visible on light covers too.
    const halo = g.createRadialGradient(m, m, 0, m, m, r);
    halo.addColorStop(0, `rgba(235,245,255,${(0.35 * l.alpha).toFixed(3)})`);
    halo.addColorStop(1, "rgba(235,245,255,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, c.width, c.height);
    g.translate(m, m);
    g.strokeStyle = `rgba(255,255,255,${l.alpha})`;
    g.lineCap = "round";
    g.lineWidth = Math.max(1.2, r * 0.085);
    for (let k = 0; k < 6; k++) {
      g.save();
      g.rotate((k * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -r * 0.95);
      // Two pairs of short side branches on each arm.
      for (const [at, len] of [[0.45, 0.2], [0.7, 0.14]] as const) {
        g.moveTo(0, -r * at);
        g.lineTo(-r * len, -r * (at + len * 0.75));
        g.moveTo(0, -r * at);
        g.lineTo(r * len, -r * (at + len * 0.75));
      }
      g.stroke();
      g.restore();
    }
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(0, 0, g.lineWidth * 1.1, 0, Math.PI * 2);
    g.fill();
    return c;
  }
  const grad = g.createRadialGradient(m, m, 0, m, m, r);
  const a = (v: number) => `rgba(255,255,255,${(v * l.alpha).toFixed(3)})`;
  // A sharper flake keeps its brightness further out; a soft one fades from the centre.
  grad.addColorStop(0, a(1));
  grad.addColorStop(0.5 - l.soft * 0.3, a(0.85 - l.soft * 0.35));
  grad.addColorStop(0.85, a(0.25 * (1 - l.soft * 0.5)));
  grad.addColorStop(1, a(0));
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Listens to a Spicetify player event once the player is there; returns the way to stop. */
function onPlayer(event: string, fn: () => void): () => void {
  let player: any = null, tries = 0;
  const hook = setInterval(() => {
    const p = spicetify()?.Player;
    if (++tries > 120) clearInterval(hook);
    if (p?.addEventListener) {
      clearInterval(hook);
      player = p;
      p.addEventListener(event, fn);
    }
  }, 500);
  return () => { clearInterval(hook); player?.removeEventListener?.(event, fn); };
}

// ---- Styles ----

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const STYLE = `
#sai-festive-lights{position:fixed;left:0;top:0;width:100vw;height:64px;pointer-events:none;z-index:2147483001}
#sai-festive-lights img{position:absolute;left:0;top:0}
#sai-festive-lights .sai-caption{position:absolute;right:4px;height:36px;border-radius:18px;background:linear-gradient(180deg,#ffffff1f,#ffffff0a 60%,#ffffff06);border:1px solid #ffffff22;box-shadow:inset 0 1px 0 #ffffff30,inset 0 -1px 0 #00000026,0 4px 14px #00000038;box-sizing:border-box}
#sai-festive-lights .sai-caption.own{display:flex;pointer-events:auto;-webkit-app-region:no-drag;overflow:hidden}
.sai-caption-btn{flex:1;display:grid;place-items:center;height:100%;padding:0;border:0;background:transparent;color:#f4f1ff;cursor:default;transition:background .15s,color .15s;-webkit-app-region:no-drag}
.sai-caption-btn svg{width:10px;height:10px;overflow:visible}
.sai-caption-btn:hover{background:#ffffff1c}
.sai-caption-btn:active{background:#ffffff10}
.sai-caption-btn.close:hover{background:#c42b1c;color:#fff}
#sai-festive-lights .sai-caption::before{content:"";position:absolute;left:14px;right:14px;top:-1px;height:4px;border-radius:0 0 4px 4px;background:radial-gradient(circle at 20% 0,#f4f8ff 0 1.4px,transparent 1.8px) 0 0/19px 4px repeat-x;opacity:.75}
#sai-festive-lights img.bulb{transform-origin:11px 0;will-change:transform}
#sai-festive-lights .glow{opacity:.7}
#sai-festive-lights .glow.breathe{animation:sai-breathe 3.2s ease-in-out infinite}
#sai-festive-lights i{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:radial-gradient(circle,#fffaf0 0,#ffd08a88 30%,transparent 70%);opacity:0;animation:sai-twinkle var(--t,6s) ease-in-out infinite both;animation-delay:var(--d)}
.sai-sheen{position:absolute;left:0;top:0;right:0;height:160px;pointer-events:none;opacity:.75;border-radius:inherit;transition:opacity .6s;background:radial-gradient(ellipse 55% 80px at 50% 0,#ffc98c14,transparent),linear-gradient(#ffd6a20c,transparent 28px);box-shadow:inset 0 1px 0 #ffd9a833}
@keyframes sai-twinkle{0%,70%,100%{opacity:0}80%{opacity:.9}}
@keyframes sai-breathe{0%,100%{opacity:.45}50%{opacity:.85}}
#sai-festive-chip{position:relative;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 13px 0 9px;margin:0 8px;border-radius:16px;white-space:nowrap;font:400 12px/1 var(--encore-body-font-stack,system-ui,sans-serif);color:#fff6e8;background:linear-gradient(180deg,#ffffff24,#ffffff0d 60%,#ffffff08);border:1px solid #ffffff26;box-shadow:inset 0 1px 0 #ffffff38,inset 0 -1px 0 #0000002e,0 4px 14px #00000040;font-variant-numeric:tabular-nums;cursor:default;flex:none;-webkit-app-region:no-drag;transition:background .25s,border-color .25s}
#sai-festive-chip:hover{background:linear-gradient(180deg,#ffffff30,#ffffff14 60%,#ffffff0c);border-color:#ffe3b84d}
#sai-festive-chip svg{width:18px;height:18px;flex:none;overflow:visible;filter:drop-shadow(0 0 4px #9fd0ff99)}
#sai-festive-chip svg.star{filter:drop-shadow(0 0 5px #ffc96bcc)}
#sai-festive-chip svg.spin{animation:sai-flake 1.1s cubic-bezier(.3,1.4,.5,1)}
#sai-festive-chip b{font-weight:800;font-size:15px;letter-spacing:.2px;color:#fff}
#sai-festive-chip span{font-weight:600;color:#fff6e8a8;margin-left:-1px}
@keyframes sai-flake{from{transform:rotate(-60deg) scale(.7)}}
html[data-sai-calm] #sai-festive-chip svg{animation:none}
#sai-festive-sleigh{position:fixed;left:0;top:0;width:290px;height:94px;z-index:2147483002;pointer-events:none;background:no-repeat center/contain;filter:drop-shadow(0 6px 8px #0009);will-change:transform}
.sai-festive-gift{position:fixed;left:0;top:0;width:64px;height:90px;z-index:2147483002;cursor:pointer;will-change:transform;transform-origin:32px 16px}
.sai-festive-gift svg{width:100%;height:100%;overflow:visible;transform-origin:50% 94%;filter:drop-shadow(0 4px 5px #0008)}
.sai-festive-gift .chute{transform-box:fill-box;transform-origin:50% 100%;transition:opacity .7s ease,transform .8s cubic-bezier(.4,0,.2,1)}
.sai-festive-gift.landed .chute{opacity:0;transform:translateY(18px) scale(.55,.35)}
.sai-festive-gift .lid{transition:transform .5s cubic-bezier(.2,1.4,.4,1)}
.sai-festive-gift.open .lid{transform:translate(0,-26px) rotate(-25deg);transform-origin:40px 70px}
.sai-festive-gift.open .chute{opacity:0}
.sai-festive-gift.landed svg{animation:sai-wiggle 6s ease-in-out 2s infinite}
@keyframes sai-wiggle{0%,82%,100%{rotate:0deg}87%{rotate:-3.5deg}93%{rotate:2.5deg}97%{rotate:-1deg}}
.sai-festive-note{position:fixed;z-index:2147483003;max-width:260px;padding:12px 14px;border-radius:12px;background:#fffdf5;color:#3a2414;font:700 14px/1.4 var(--encore-body-font-stack,system-ui,sans-serif);box-shadow:0 10px 30px #000a;border-top:4px solid #d8a13a;pointer-events:none;animation:sai-pop .4s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:2147483003;pointer-events:none;text-align:center;font:900 64px/1.1 var(--encore-title-font-stack,system-ui,sans-serif);color:#fff8ea;text-shadow:0 0 18px #ffc96b,0 4px 18px #000c;animation:sai-pop .6s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner small{display:block;font-size:22px;font-weight:700;margin-top:10px;opacity:.9}
@keyframes sai-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
#sai-festive-lights{transition:opacity .6s}
html[data-sai-immersive] :is(#sai-festive-lights,.sai-sheen){opacity:0!important}
html[data-sai-calm] :is(#sai-festive-lights i,#sai-festive-lights .glow,.sai-festive-gift.landed svg){animation:none}
` + HAT_STYLE + FROST_STYLE;

// ---- Warm lights with their glow and reflection on the top bar ----

interface Lights { stop: () => void; pulse: (strength: number) => void; breathe: (on: boolean) => void }

/** One swinging bulb: its picture, where it hangs, its angle away from rest and how fast that changes (degrees). */
interface Swing { el: HTMLImageElement; b: Bulb; angle: number; speed: number; kickAt: number; kick: number; shown: string }

/**
 * A step of a damped pendulum for each bulb (dt in seconds). Returns how much is still moving.
 * Pure, tested: a kicked bulb swings past its rest, back, and settles.
 */
export function swingStep(list: { angle: number; speed: number }[], dt: number): number {
  let motion = 0;
  for (const s of list) {
    // About one swing a second, and it dies down in a few.
    s.speed += (-30 * s.angle - 1.5 * s.speed) * dt;
    s.angle += s.speed * dt;
    motion += Math.abs(s.angle) + Math.abs(s.speed) * 0.05;
  }
  return motion;
}

function lights(): Lights {
  const root = document.createElement("div");
  root.id = "sai-festive-lights";
  const glow = document.createElement("img");
  glow.className = "glow";
  glow.alt = "";
  const garland = document.createElement("img");
  garland.alt = "";
  // The warm light also falls on the top edges of the glass cards below: a layer inside each
  // card (so it has the card's shape and hides with it); they pulse together.
  const panes = GLASS_CARDS.map(() => { const d = document.createElement("div"); d.className = "sai-sheen"; return d; });
  const fit = () => {
    GLASS_CARDS.forEach((sel, i) => {
      const card = document.querySelector(sel);
      const pane = panes[i]!;
      if (!card) { pane.remove(); return; }
      if (pane.parentElement !== card) card.appendChild(pane);
    });
  };
  // Spotify zoom (Ctrl +/-) changes how wide the window's buttons are in CSS pixels: check now and then.
  const fitTimer = setInterval(() => { fit(); draw(); }, 1000);
  const pictures = new Map<string, string>();
  const picture = (glass: number, lead: number) => {
    const key = `${glass}:${lead.toFixed(1)}`;
    if (!pictures.has(key)) pictures.set(key, `data:image/svg+xml,${encodeURIComponent(bulbSvg(glass, lead))}`);
    return pictures.get(key)!;
  };
  let swings: Swing[] = [];
  const place = (s: Swing) => {
    const t = `translate(${(s.b.x - 11).toFixed(1)}px,${s.b.y.toFixed(1)}px) rotate(${(s.b.tilt + s.angle).toFixed(2)}deg) scale(${s.b.scale.toFixed(2)})`;
    if (t !== s.shown) { s.el.style.transform = t; s.shown = t; }
  };
  // On Windows the window's buttons get a glass capsule of their own, like the other top-bar
  // pills, so they sit in the theme instead of on a bare dark corner; the garland stops before it.
  const capsule = document.createElement("div");
  capsule.className = "sai-caption";
  const caption = captionWidth() ? ownCaption(capsule) : () => {};
  let width = 0, end = 0, bar = 0;
  const draw = () => {
    const buttons = captionWidth();
    const nav = document.querySelector(".Root__globalNav")?.getBoundingClientRect().height || 64;
    const stop = buttons ? innerWidth - buttons - 26 : innerWidth;
    if (innerWidth === width && stop === end && nav === bar) return;
    width = innerWidth;
    end = stop;
    bar = nav;
    if (buttons) Object.assign(capsule.style, { width: `${buttons + 8}px`, top: `${Math.max(0, (Math.min(nav, 64) - 36) / 2).toFixed(1)}px` });
    const plan = warmLights(width, end);
    glow.src = `data:image/svg+xml,${encodeURIComponent(plan.glow)}`;
    garland.src = `data:image/svg+xml,${encodeURIComponent(plan.svg)}`;
    swings = plan.bulbs.map((b) => {
      const el = document.createElement("img");
      el.alt = "";
      el.className = "bulb";
      el.src = picture(b.glass, Math.round(b.lead * 2) / 2);
      const s: Swing = { el, b, angle: 0, speed: 0, kickAt: 0, kick: 0, shown: "" };
      place(s);
      return s;
    });
    // A quiet twinkle: now and then one bulb in four flares up a little, each at its own pace.
    const sparks = plan.bulbs.filter((_, i) => i % 4 === 1).map((b, i) => {
      const el = document.createElement("i");
      const t = 5 + ((i * 2.3) % 4);
      el.style.cssText = `left:${b.gx.toFixed(1)}px;top:${b.gy.toFixed(1)}px;--t:${t.toFixed(1)}s;--d:${-((i * 3.1) % t).toFixed(2)}s`;
      return el;
    });
    root.replaceChildren(glow, garland, ...swings.map((s) => s.el), ...sparks, ...(captionWidth() ? [capsule] : []));
    fit();
  };

  // The swinging: a frame loop that runs only while something moves, then sleeps.
  let frame = 0, running = false, last = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    let pending = false;
    for (const s of swings) {
      if (s.kickAt) {
        if (now >= s.kickAt) { s.speed += s.kick; s.kickAt = 0; }
        else pending = true;
      }
    }
    const motion = swingStep(swings, dt);
    for (const s of swings) place(s);
    if (motion / Math.max(1, swings.length) < 0.02 && !pending) {
      for (const s of swings) { s.angle = 0; s.speed = 0; place(s); }
      running = false;
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (running || reduced() || immersive() || document.hidden) return;
    running = true;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  // The mouse brushing along the top pushes the bulbs it passes.
  let mx = -1;
  const onMove = (e: MouseEvent) => {
    const dx = mx < 0 ? 0 : e.clientX - mx;
    mx = e.clientX;
    if (e.clientY > 60 || !dx) return;
    let hit = false;
    for (const s of swings) {
      const d = Math.abs(s.b.gx - e.clientX);
      if (d < 36 && Math.abs(s.b.gy - e.clientY) < 30) {
        s.speed += Math.max(-80, Math.min(80, dx * 9)) * (1 - d / 36);
        hit = true;
      }
    }
    if (hit) wake();
  };
  // Now and then a breath of wind runs along the garland from one side to the other.
  const breeze = () => {
    if (!swings.length) return;
    const from = Math.random() < 0.5 ? 0 : innerWidth, now = performance.now();
    const power = 10 + Math.random() * 22, dir = from ? -1 : 1;
    for (const s of swings) {
      s.kickAt = now + Math.abs(s.b.x - from) * 1.4;
      s.kick = dir * power * (0.6 + Math.random() * 0.8);
    }
    wake();
  };
  const breezeTimer = setInterval(() => { if (Math.random() < 0.55) breeze(); }, 6000);
  draw();
  addEventListener("resize", draw, { passive: true });
  addEventListener("mousemove", onMove, { passive: true });
  document.body.append(root);
  let lastPulse = 0;
  return {
    stop: () => {
      cancelAnimationFrame(frame);
      clearInterval(breezeTimer);
      removeEventListener("resize", draw);
      removeEventListener("mousemove", onMove);
      clearInterval(fitTimer);
      caption();
      root.remove();
      for (const p of panes) p.remove();
    },
    // One opacity animation on one picture: it runs on the GPU, nothing is redrawn.
    pulse: (strength) => {
      const now = performance.now();
      if (now - lastPulse < 180 || immersive() || reduced()) return;
      lastPulse = now;
      const peak = Math.min(1, 0.72 + strength * 0.28);
      const ease = { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" };
      glow.animate?.([{ opacity: peak }, { opacity: 0.6 }], ease);
      for (const p of panes) p.animate?.([{ opacity: 0.75 + strength * 0.25 }, { opacity: 0.75 }], ease);
      // A strong beat gives every bulb a little nudge, each its own way.
      if (strength > 0.75) {
        for (const s of swings) s.speed += (Math.random() - 0.5) * 14 * strength;
        wake();
      }
    },
    breathe: (on) => glow.classList.toggle("breathe", on),
  };
}

// ---- The lights follow the beat: Spotify's analysis of the song (beat times), not its sound ----

interface Beat { at: number; strength: number }

/** First beat later than `ms` (beats sorted by time). */
export function nextBeat(beats: Beat[], ms: number): number {
  let lo = 0, hi = beats.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid]!.at <= ms) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Beats with some confidence, in milliseconds, from Spicetify's audio analysis. */
export function beatsOf(data: unknown): Beat[] {
  const list = (data as { beats?: { start?: number; confidence?: number }[] } | null)?.beats;
  if (!Array.isArray(list)) return [];
  return list
    .filter((b) => typeof b?.start === "number" && (b.confidence ?? 0) >= 0.15)
    .map((b) => ({ at: b.start! * 1000, strength: Math.min(1, b.confidence ?? 0) }));
}

/**
 * Pulses the lights on every beat of the playing song. The beat times come from
 * Spicetify.getAudioData (one request per song); the position from the player, read again
 * before every beat, so a seek or a pause never puts it off for long. Without beat data
 * (no analysis for this track, or Spotify refused it) the lights breathe slowly instead.
 */
function beat(onBeat: (strength: number) => void, breathe: (on: boolean) => void): () => void {
  let beats: Beat[] = [];
  let uri = "";
  let token = 0;
  let firedAt = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const player = () => spicetify()?.Player;
  const load = async () => {
    const p = player();
    let u = "";
    try { u = String(p?.data?.item?.uri ?? p?.data?.track?.uri ?? ""); } catch { /* player not ready */ }
    if (!u || u === uri) return;
    uri = u;
    beats = [];
    firedAt = -1;
    const mine = ++token;
    const get = spicetify()?.getAudioData;
    if (typeof get !== "function" || !u.startsWith("spotify:track:")) return;
    try {
      const data = await Promise.race([get(u), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 8000))]);
      if (mine === token) beats = beatsOf(data);
    } catch { /* no analysis: the lights breathe instead */ }
  };
  const schedule = () => {
    clearTimeout(timer);
    if (stopped) return;
    const p = player();
    // Right after Spotify starts its player is there but not ready, and reading it throws.
    let playing = false, pos = 0;
    try {
      playing = typeof p?.isPlaying === "function" && !!p.isPlaying();
      pos = playing && typeof p?.getProgress === "function" ? Number(p.getProgress()) || 0 : 0;
    } catch { playing = false; }
    breathe(playing && !beats.length);
    if (!playing || !beats.length || document.hidden) { timer = setTimeout(schedule, 1000); return; }
    // Never the same beat twice: after a beat fires, the next one must come after it.
    const i = nextBeat(beats, Math.max(pos - 20, firedAt));
    const next = beats[i];
    if (!next) { timer = setTimeout(schedule, 1000); return; }
    const wait = next.at - pos;
    if (wait > 1000) { timer = setTimeout(schedule, 1000); return; }
    timer = setTimeout(() => {
      firedAt = next.at;
      onBeat(next.strength);
      schedule();
    }, Math.max(0, wait));
  };
  const song = () => { void load().then(schedule); };
  const stopSong = onPlayer("songchange", song);
  const first = setTimeout(song, 1500);
  timer = setTimeout(schedule, 1000);
  return () => { stopped = true; clearTimeout(timer); clearTimeout(first); stopSong(); breathe(false); };
}

// ---- Santa's sleigh: a rare surprise ----

/** One flight of the sleigh across the window, with golden dust behind it. */
function flySleigh(sky: () => Sky, seconds: number): () => void {
  const el = document.createElement("div");
  el.id = "sai-festive-sleigh";
  el.style.backgroundImage = svgUrl(SLEIGH_SVG);
  document.body.appendChild(el);
  const start = performance.now();
  const high = 70 + Math.random() * 60;
  let frame = 0;
  const move = (now: number) => {
    const p = (now - start) / (seconds * 1000);
    if (p >= 1) { el.remove(); return; }
    const x = -320 + (innerWidth + 640) * p;
    const y = high + Math.sin(p * Math.PI * 2) * 26 - p * 20;
    const tilt = Math.cos(p * Math.PI * 2) * -4;
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg)`;
    // Dust from under the sleigh's runners.
    if (!reduced()) sky().dust(x + 12, y + 80);
    frame = requestAnimationFrame(move);
  };
  frame = requestAnimationFrame(move);
  return () => { cancelAnimationFrame(frame); el.remove(); };
}

/** Whether the sleigh may fly now: at most twice a day. Records the flight when it may. */
export function sleighAllowed(now: Date, store: Pick<Storage, "getItem" | "setItem">): boolean {
  const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let seen = { day: "", n: 0 };
  try { seen = { ...seen, ...JSON.parse(store.getItem(SLEIGH_KEY) || "{}") }; } catch { /* first time */ }
  const n = seen.day === day ? seen.n : 0;
  if (n >= 2) return false;
  try { store.setItem(SLEIGH_KEY, JSON.stringify({ day, n: n + 1 })); } catch { /* fly anyway */ }
  return true;
}

function sleigh(sky: () => Sky): () => void {
  let stopFlight = () => {};
  // Every quarter of an hour a small chance: about once in three hours, never more than twice a day.
  const timer = setInterval(() => {
    if (document.hidden || immersive() || Math.random() > 0.08) return;
    if (!sleighAllowed(new Date(), localStorage)) return;
    stopFlight();
    stopFlight = flySleigh(sky, 13);
  }, 15 * 60_000);
  return () => { clearInterval(timer); stopFlight(); };
}

// ---- Gifts ----

const GIFT_COLORS: [string, string][] = [["#b3262b", "#f2c14e"], ["#1f4e8c", "#f3e6c8"], ["#2c6e45", "#f2c14e"], ["#6d3a8c", "#f2c14e"]];

/** One gift on a parachute: it floats down, waits on the player bar and opens with a prediction when clicked. */
function dropGift(sky: () => Sky): () => void {
  const [box, ribbon] = GIFT_COLORS[Math.floor(Math.random() * GIFT_COLORS.length)]!;
  const el = document.createElement("div");
  el.className = "sai-festive-gift";
  el.title = "🎁";
  el.innerHTML = giftSvg(box, ribbon);
  document.body.appendChild(el);
  const bar = document.querySelector(".Root__now-playing-bar")?.getBoundingClientRect();
  const floor = (bar && bar.height > 0 ? bar.top : innerHeight) - 86;
  const x0 = innerWidth * (0.3 + Math.random() * 0.45);
  const seconds = 10;
  let done = false, note: HTMLElement | null = null;
  const timers: ReturnType<typeof setTimeout>[] = [];
  // The whole fall is worked out in advance and played as one animation: it runs on the
  // GPU, so a busy Spotify cannot make it stutter.
  const fall = el.animate(giftFall(x0, floor, seconds), { duration: seconds * 1000, easing: "linear", fill: "forwards" });
  fall.onfinish = () => {
    if (done) return;
    fall.commitStyles?.();
    fall.cancel();
    el.classList.add("landed");
    // A soft landing: the box gives a little and springs back.
    el.querySelector("svg")?.animate?.([{ transform: "scale(1.05,.93)" }, { transform: "scale(.98,1.03)", offset: 0.55 }, { transform: "none" }], { duration: 520, easing: "ease-out" });
    // Nobody opened it: it leaves after half a minute.
    timers.push(setTimeout(stop, 30_000));
  };
  const stop = () => {
    if (done) return;
    done = true;
    fall.cancel();
    timers.forEach(clearTimeout);
    el.remove();
    note?.remove();
  };
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    if (el.classList.contains("open")) return;
    el.classList.remove("landed");
    el.classList.add("open");
    // Opened in the air: it stays where it is.
    if (fall.playState === "running") { fall.commitStyles?.(); fall.cancel(); }
    const r = el.getBoundingClientRect();
    sky().confetti(r.left + r.width / 2, r.top + r.height * 0.65);
    const list = PREDICTIONS[language()] ?? PREDICTIONS.en!;
    note = document.createElement("div");
    note.className = "sai-festive-note";
    note.textContent = `🎁 ${list[Math.floor(Math.random() * list.length)]}`;
    document.body.appendChild(note);
    note.style.left = `${Math.max(8, Math.min(innerWidth - 276, r.left + r.width / 2 - 130))}px`;
    note.style.top = `${Math.max(8, r.top - note.offsetHeight - 12)}px`;
    timers.push(setTimeout(stop, 7000));
  });
  return stop;
}

/**
 * The path of a gift on a parachute, as keyframes. The canopy drifts down with the wind
 * and slows before touching down; the box hangs under it as a pendulum (it swings from the
 * canopy's movement, the swing dies down, and it hangs straight when it lands). Pure, tested.
 */
export function giftFall(x0: number, floor: number, seconds: number, seed = Math.random()): Keyframe[] {
  const frames: Keyframe[] = [];
  const dt = 1 / 60, n = Math.round(seconds / dt);
  const drift = 26 + seed * 22, waves = 1 + seed * 0.6;
  const xAt = (t: number) => x0 + Math.sin((t / seconds) * Math.PI * 2 * waves * 0.5 + seed * 6) * drift;
  // Height: steady fall, then the last ninth eases to a stop.
  const yAt = (p: number) => {
    const ease = 0.89;
    const q = p < ease ? (p / ease) * 0.94 : 0.94 + (1 - (1 - (p - ease) / (1 - ease)) ** 2) * 0.06;
    return -110 + (floor + 110) * q;
  };
  let angle = 0.22 * (seed < 0.5 ? -1 : 1), speed = 0;
  const w2 = 15, damping = 0.55, length = 60;
  for (let i = 0; i <= n; i++) {
    const t = i * dt, p = i / n;
    // The canopy's sideways acceleration pushes the pendulum the other way.
    const ax = (xAt(t + dt) - 2 * xAt(t) + xAt(t - dt)) / (dt * dt);
    speed += (-w2 * Math.sin(angle) - damping * speed - (ax / length) * Math.cos(angle)) * dt;
    angle += speed * dt;
    // Touching down: the swing is let out gently so it stands straight.
    const settle = p > 0.9 ? 1 - (p - 0.9) / 0.1 : 1;
    if (i % 4 === 0 || i === n) {
      frames.push({ transform: `translate(${xAt(t).toFixed(1)}px,${yAt(p).toFixed(1)}px) rotate(${((angle * settle * 180) / Math.PI).toFixed(2)}deg)`, offset: Math.min(1, p) });
    }
  }
  return frames;
}

function gifts(sky: () => Sky): () => void {
  let stopGift = () => {};
  // The first gift two minutes after start, then every 5–9 minutes.
  let timer = setTimeout(function next() {
    if (!document.hidden) { stopGift(); stopGift = dropGift(sky); }
    timer = setTimeout(next, 300_000 + Math.random() * 240_000);
  }, 120_000);
  return () => { clearTimeout(timer); stopGift(); };
}

// ---- Countdown and midnight ----

function banner(big: string, small: string, ms: number): void {
  document.getElementById("sai-festive-banner")?.remove();
  const el = document.createElement("div");
  el.id = "sai-festive-banner";
  el.textContent = big;
  if (small) {
    const s = document.createElement("small");
    s.textContent = small;
    el.appendChild(s);
  }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/** A six-armed crystal in icy blues, and a golden star for the holidays: the same on every system (no emoji). */
const CHIP_FLAKE =
  '<svg class="flake" viewBox="-10 -10 20 20" fill="none" stroke-linecap="round">' +
  '<g stroke="#dff0ff" stroke-width="1.5">' +
  [0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0-8.5V8.5M0-5.2L-2.4-7.4M0-5.2L2.4-7.4M0 5.2L-2.4 7.4M0 5.2L2.4 7.4"/>`).join("") +
  '</g><circle r="1.6" fill="#ffffff"/></svg>';
const CHIP_STAR =
  '<svg class="star" viewBox="-10 -10 20 20"><path d="M0-9L2.3-3.2 8.6-2.8 3.7 1.2 5.3 7.3 0 3.9-5.3 7.3-3.7 1.2-8.6-2.8-2.3-3.2Z" fill="#ffd27a" stroke="#fff1cc" stroke-width=".8" stroke-linejoin="round"/></svg>';

function countdown(sky: () => Sky, pulse: (s: number) => void): () => void {
  const chip = document.createElement("div");
  chip.id = "sai-festive-chip";
  const value = document.createElement("b");
  const unit = document.createElement("span");
  let icon = "";
  // A click on the chip spins its snowflake and sends up a puff of snow.
  chip.addEventListener("click", () => {
    const svg = chip.querySelector("svg");
    svg?.classList.remove("spin");
    void svg?.getBoundingClientRect();
    svg?.classList.add("spin");
  });
  // Next to the row of app buttons (inside it the chip would be cut off), else after our own button.
  const put = () => {
    const link = document.querySelector(".main-globalNav-navLink[aria-label=\"AI Playlists\"]");
    (link?.closest(".custom-navlinks-scrollable_container") ?? link)?.insertAdjacentElement("afterend", chip);
  };
  const stopWait = waitFor(".main-globalNav-navLink[aria-label=\"AI Playlists\"]", put);
  let before = untilNewYear(new Date()).ms;
  const tick = () => {
    const now = new Date();
    const left = untilNewYear(now);
    const lang = language();
    const parts = chipParts(left, lang);
    if (parts.icon !== icon) {
      icon = parts.icon;
      chip.innerHTML = icon === "star" ? CHIP_STAR : CHIP_FLAKE;
      chip.append(value, unit);
    }
    if (value.textContent !== parts.value) value.textContent = parts.value;
    if (unit.textContent !== parts.unit) unit.textContent = parts.unit;
    unit.hidden = !parts.unit;
    chip.title = chipTitle(left, lang);
    chip.setAttribute("aria-label", chip.title);
    if (!chip.isConnected) put();
    // The last ten seconds: big numbers in the middle of the window.
    const sec = Math.ceil(left.ms / 1000);
    if (left.days === 0 && sec <= 10 && sec >= 1) banner(String(sec), "", 950);
    // Midnight passed while Spotify was open, or it was opened in the first 10 minutes of the year.
    const crossed = left.ms > before + 1000; // the target jumped a whole year ahead
    const early = now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0 && now.getMinutes() < 10;
    if (crossed || early) celebrate(now.getFullYear(), sky, pulse, lang);
    before = left.ms;
  };
  tick();
  const timer = setInterval(tick, 1000);
  return () => { clearInterval(timer); stopWait(); chip.remove(); };
}

/** Midnight: fireworks for a minute and a half, the new year in big golden letters, the lights flash. Once a year. */
function celebrate(year: number, sky: () => Sky, pulse: (s: number) => void, lang: string): void {
  try {
    if (localStorage.getItem(FIRED_KEY) === String(year)) return;
    localStorage.setItem(FIRED_KEY, String(year));
  } catch { /* show it anyway */ }
  sky().fireworks(90);
  banner(`${year}`, (TEXT[lang] ?? TEXT.en!).happy, 12_000);
  for (let i = 0; i < 12; i++) setTimeout(() => pulse(1), i * 450);
}

// ---- Switching it on and off ----

interface State { sky: Sky | null; stops: (() => void)[]; style: HTMLStyleElement; previews: { sleigh: () => void; gift: () => void } }
let current: State | null = null;

/** Turns New Year mode on with these settings, or off completely when given null. */
export function applyFestive(f: Festive | null): void {
  if (current) {
    for (const stop of current.stops) stop();
    current.previews.sleigh();
    current.previews.gift();
    current.sky?.destroy();
    document.getElementById("sai-festive-banner")?.remove();
    current.style.remove();
    current = null;
  }
  setCalm(false);
  if (!f) return;
  // A setting saved by an older version has fewer switches: the new ones start on.
  f = { ...FESTIVE_DEFAULT, ...f };
  // Before anything starts: the snow counts its flakes by it.
  setCalm(f.calm);
  const style = document.createElement("style");
  style.id = "sai-festive-style";
  style.textContent = STYLE;
  document.head.appendChild(style);
  const state: State = { sky: null, stops: [], style, previews: { sleigh: () => {}, gift: () => {} } };
  current = state;
  const sky = () => (state.sky ??= new Sky(0));
  // When Spotify hides its controls (lyrics or full screen, a few seconds without the mouse),
  // or stage mode covers them (src/core/stage.ts), everything that hangs on them hides too;
  // only the snow stays.
  const watch = setInterval(() => {
    const on = !!document.querySelector(".Root__cinema-view--controls-hidden") || document.documentElement.hasAttribute("data-sai-stage");
    if (on !== immersive()) document.documentElement.toggleAttribute("data-sai-immersive", on);
  }, 400);
  state.stops.push(() => { clearInterval(watch); document.documentElement.removeAttribute("data-sai-immersive"); });
  // Each part starts on its own: one that fails (Spotify changed something) leaves the rest working.
  const start = (on: boolean, part: () => (() => void) | void) => {
    if (!on) return;
    try {
      const stop = part();
      if (stop) state.stops.push(stop);
    } catch (e) {
      console.warn("[spotify-ai] New Year mode:", e);
    }
  };
  // The beat goes to whatever listens: the lights glow, the hats hop.
  const onBeat: ((strength: number) => void)[] = [];
  let breathe = (_: boolean) => {};
  const pulse = (strength: number) => { for (const fn of onBeat) fn(strength); };
  start(f.snow > 0, () => void sky().setLevel(f.snow));
  start(f.lights, () => {
    const l = lights();
    onBeat.push(l.pulse);
    breathe = l.breathe;
    return l.stop;
  });
  start(f.frost, () => frost());
  start(f.hats, () => {
    const h = hats();
    onBeat.push(h.hop);
    return h.stop;
  });
  start(f.pulse && (f.lights || f.hats), () => beat(pulse, (on) => breathe(on)));
  start(f.sleigh, () => sleigh(sky));
  start(f.gifts, () => gifts(sky));
  start(f.countdown, () => countdown(sky, pulse));
}

/** For the app's "Call the sleigh" button. */
export function previewSleigh(): void {
  const state = current;
  if (!state) return;
  state.previews.sleigh();
  state.previews.sleigh = flySleigh(() => (state.sky ??= new Sky(0)), 8);
}

/** For the app's "Drop a gift" button. */
export function previewGift(): void {
  const state = current;
  if (!state) return;
  state.previews.gift();
  state.previews.gift = dropGift(() => (state.sky ??= new Sky(0)));
}
