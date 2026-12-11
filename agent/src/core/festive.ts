// New Year mode: snow with depth, thin warm lights that glow to the beat, frost in the
// corners, a rare sleigh, gifts, and a small countdown in the top bar that ends in
// fireworks at midnight. Part of the startup extension, so it must cost nothing while
// it is off: one read of local storage. Everything is drawn over Spotify and lets every
// click through (pointer-events: none), except the gifts.
// No imports from the app: this file ends up in the code that runs at every start.

import { frostSvg, giftSvg, PREDICTIONS, SLEIGH_SVG, warmLights } from "./festive-art";

export const FESTIVE_KEY = "spotify-ai:festive";
const FIRED_KEY = "spotify-ai:festive:fired";
const SLEIGH_KEY = "spotify-ai:festive:sleigh";

export interface Festive {
  /** 0 none, 1 light, 2 normal, 3 blizzard. */
  snow: number;
  /** Thin warm lights along the top of the window. */
  lights: boolean;
  /** The lights glow to the beat of the music. */
  pulse: boolean;
  /** Frost in the corners of the window. */
  frost: boolean;
  /** Santa's sleigh, rarely. */
  sleigh: boolean;
  /** Days until New Year in the top bar; fireworks at midnight. */
  countdown: boolean;
  /** Gifts fall on parachutes now and then; each holds a prediction. */
  gifts: boolean;
}

export const FESTIVE_DEFAULT: Festive = { snow: 2, lights: true, pulse: true, frost: true, sleigh: true, countdown: true, gifts: true };

export function loadFestive(): Festive | null {
  try {
    const raw = localStorage.getItem(FESTIVE_KEY);
    if (!raw) return null;
    const f = JSON.parse(raw) as Partial<Festive>;
    // Switches that a setting saved by an older version does not have start on;
    // the ones it has but this version dropped (hats, tree) are left out.
    return {
      snow: Math.max(0, Math.min(3, Math.round(Number(f.snow ?? FESTIVE_DEFAULT.snow)) || 0)),
      lights: f.lights !== false,
      pulse: f.pulse !== false,
      frost: f.frost !== false,
      sleigh: f.sleigh !== false,
      countdown: f.countdown !== false,
      gifts: f.gifts !== false,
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

/** Its tooltip, in words: "20 days until New Year", "Happy New Year!". */
export function chipTitle(left: Left, lang: string): string {
  const t = TEXT[lang] ?? TEXT.en!;
  if (left.holidays) return t.happy;
  if (left.days === 0) return `${left.clock} ${t.until}`;
  return `${t.days(left.days)} ${t.until}`;
}

// ---- Shared helpers ----

const spicetify = () => (window as unknown as { Spicetify?: any }).Spicetify;
const reduced = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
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
 * Layers of snow, far to near. Far flakes are small, pale and slow and move less with the
 * wind; near ones are bigger, softer and faster. The last layer is a few big blurred flakes
 * that pass right in front of the "camera" now and then. Blur is drawn once into the sprite,
 * never with a canvas filter per frame (that would cost far more than all the snow).
 */
interface Layer { r: number; alpha: number; soft: number; vy: number; spread: number; swing: number; wind: number; lands: boolean }
const LAYERS: Layer[] = [
  { r: 1.4, alpha: 0.5, soft: 0.2, vy: 0.32, spread: 0.12, swing: 0.25, wind: 0.5, lands: false },
  { r: 2.3, alpha: 0.8, soft: 0.3, vy: 0.6, spread: 0.2, swing: 0.45, wind: 0.8, lands: true },
  { r: 3.6, alpha: 0.9, soft: 0.55, vy: 0.95, spread: 0.25, swing: 0.6, wind: 1, lands: true },
  { r: 14, alpha: 0.2, soft: 1, vy: 2, spread: 0.6, swing: 0.9, wind: 1.5, lands: false },
];
/** Share of the falling flakes in each of the first three layers. */
const MIX = [0.45, 0.38, 0.17];
/** Flakes per snow level, and the big blurred ones on top. */
const FLAKES = [0, 40, 85, 170];
const BOKEH = [0, 2, 3, 5];
/** Fireworks and confetti: warm golds and soft reds instead of a rainbow. */
const COLORS = ["#ffd27a", "#ffb347", "#fff1d6", "#ff8a5c", "#ffe08a", "#f4a9a0"];

interface Flake { x: number; y: number; k: number; vy: number; vx: number; swing: number; phase: number; layer: number }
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
  private wantedBokeh = 0;
  private cleared = false;
  private running = false;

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
      const bar = document.querySelector(".Root__now-playing-bar")?.getBoundingClientRect();
      this.bar = bar && bar.height > 0 && !immersive() ? { top: bar.top, left: bar.left, right: bar.right } : { top: Infinity, left: 0, right: 0 };
      const p = spicetify()?.Player;
      this.playing = typeof p?.isPlaying === "function" ? !!p.isPlaying() : true;
    }, 1000);
    this.stops.push(() => clearInterval(watch));
    // A new song: snow bursts out of its cover.
    const songchange = () => {
      const cover = document.querySelector(".main-nowPlayingWidget-coverArt")?.getBoundingClientRect();
      if (cover && this.wanted && !reduced()) this.puff(cover.left + cover.width / 2, cover.top + cover.height / 2, 24, 3.2);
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
    this.wantedBokeh = reduced() ? 0 : (BOKEH[level] ?? 0);
    const falling = this.flakes.filter((f) => f.layer < 3).slice(0, this.wanted);
    const bokeh = this.flakes.filter((f) => f.layer === 3).slice(0, this.wantedBokeh);
    while (falling.length < this.wanted) falling.push(this.flake(true));
    while (bokeh.length < this.wantedBokeh) bokeh.push(this.flake(true, 3));
    this.flakes = [...falling, ...bokeh];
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
    // The big blurred flakes start far above the window, so they come by one at a time with long gaps.
    const above = layer === 3 ? -40 - Math.random() * innerHeight * 3 : -10;
    return {
      x: x ?? Math.random() * innerWidth,
      y: y ?? (anywhere && layer !== 3 ? Math.random() * innerHeight : above),
      k: 0.8 + Math.random() * 0.4,
      vy: l.vy * (1 - l.spread + Math.random() * l.spread * 2),
      vx: 0,
      swing: l.swing * (0.6 + Math.random() * 0.8),
      phase: Math.random() * Math.PI * 2,
      layer,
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

    const speed = (this.playing ? 1 : 0.35) * step;
    // Slow gusts that blow both ways in turn (so the snow does not pile up on one side);
    // a blizzard gets a stronger second gust on top.
    const wind = Math.sin(now / 9000) * 0.35 + Math.sin(now / 3700) * 0.12 + (this.wanted > 150 ? Math.sin(now / 4300) * 1.1 : 0);
    const col = 6;
    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i]!;
      const l = LAYERS[f.layer]!;
      f.phase += 0.016 * speed;
      // Thrown flakes slow down to normal falling.
      f.vx *= 0.96;
      if (f.vy < l.vy * 0.6) f.vy += 0.08 * step;
      f.y += f.vy * speed;
      f.x += (Math.sin(f.phase) * f.swing + wind * l.wind + f.vx) * speed;
      // The mouse pushes the near flakes away (the far ones are "behind the glass").
      if (f.layer === 1 || f.layer === 2) {
        const dx = f.x - this.mouse.x, dy = f.y - this.mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 6400 && d2 > 1) {
          const d = Math.sqrt(d2), push = (1 - d / 80) * 2.4 * step * l.wind;
          f.x += (dx / d) * push;
          f.y += (dy / d) * push;
        }
      }
      // Landing on the player bar: the flake becomes part of the snowdrift.
      if (l.lands) {
        const c = Math.floor(f.x / col);
        const onBar = f.x > this.bar.left && f.x < this.bar.right && this.drift[c] !== undefined;
        if (onBar && f.y >= this.bar.top - this.drift[c]! && f.y < this.bar.top + 12) {
          this.drift[c] = Math.min(10, this.drift[c]! + l.r * 0.16);
          if (this.drift[c - 1] !== undefined) this.drift[c - 1] = Math.min(10, this.drift[c - 1]! + l.r * 0.07);
          if (this.drift[c + 1] !== undefined) this.drift[c + 1] = Math.min(10, this.drift[c + 1]! + l.r * 0.07);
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
      const w = sp.width * f.k;
      ctx.drawImage(sp, f.x * s - w / 2, f.y * s - w / 2, w, w);
    }
    this.drawDrift(step);
    this.drawFireworks(now, step);
  }

  /** A flake that left the window comes back at the top, unless there are more than wanted (a puff). */
  private respawn(i: number) {
    const f = this.flakes[i]!;
    // The big blurred flakes are always exactly wantedBokeh; the rest are falling flakes.
    if (f.layer < 3 && this.flakes.length - this.wantedBokeh > this.wanted) this.flakes.splice(i, 1);
    else this.flakes[i] = this.flake(false, f.layer === 3 ? 3 : undefined);
  }

  /** The snowdrift on the player bar: grows slowly, melts even more slowly, soft rounded top. */
  private drawDrift(step: number) {
    if (this.bar.top === Infinity || !this.drift.some((h) => h > 0.2)) return;
    const ctx = this.ctx, s = this.scale, col = 6;
    if (this.driftFor !== this.bar.top) {
      this.driftFor = this.bar.top;
      this.driftFill = ctx.createLinearGradient(0, (this.bar.top - 10) * s, 0, this.bar.top * s);
      this.driftFill.addColorStop(0, "rgba(255,255,255,.95)");
      this.driftFill.addColorStop(1, "rgba(214,228,245,.9)");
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

/** One soft white dot per layer, drawn once with that layer's blur and brightness. */
function sprite(l: Layer, scale: number): HTMLCanvasElement {
  const r = l.r * scale;
  const c = document.createElement("canvas");
  c.width = c.height = Math.ceil(r * 2 + 4);
  const g = c.getContext("2d")!;
  const m = c.width / 2;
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
#sai-festive-lights .glow{opacity:.6}
#sai-festive-lights .glow.breathe{animation:sai-breathe 3.2s ease-in-out infinite}
#sai-festive-lights i{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:radial-gradient(circle,#fff3dc 0,#ffd08a66 40%,transparent 70%);opacity:0;animation:sai-twinkle 4.8s ease-in-out infinite both;animation-delay:var(--d)}
@keyframes sai-twinkle{0%,70%,100%{opacity:0}80%{opacity:.9}}
@keyframes sai-breathe{0%,100%{opacity:.45}50%{opacity:.85}}
.sai-festive-frost{position:fixed;width:240px;height:240px;pointer-events:none;z-index:2147482999;background:no-repeat center/contain}
#sai-festive-chip{display:inline-flex;align-items:center;height:28px;padding:0 10px;margin:0 6px;border-radius:14px;white-space:nowrap;font:600 13px/1 var(--encore-body-font-stack,system-ui,sans-serif);color:#fff6e8;background:#ffffff10;border:1px solid #ffffff1c;font-variant-numeric:tabular-nums;cursor:default;flex:none;-webkit-app-region:no-drag}
#sai-festive-sleigh{position:fixed;left:0;top:0;width:290px;height:94px;z-index:2147483002;pointer-events:none;background:no-repeat center/contain;filter:drop-shadow(0 6px 8px #0009);will-change:transform}
.sai-festive-gift{position:fixed;left:0;top:0;width:64px;height:90px;z-index:2147483002;cursor:pointer;will-change:transform;filter:drop-shadow(0 4px 6px #0009)}
.sai-festive-gift svg{width:100%;height:100%;overflow:visible}
.sai-festive-gift .lid{transition:transform .5s cubic-bezier(.2,1.4,.4,1)}
.sai-festive-gift.open .lid{transform:translate(0,-26px) rotate(-25deg);transform-origin:40px 70px}
.sai-festive-gift.open .chute{opacity:0;transition:opacity .3s}
.sai-festive-gift.landed{animation:sai-wiggle 1.6s ease-in-out infinite}
@keyframes sai-wiggle{0%,80%,100%{rotate:0deg}85%{rotate:-8deg}90%{rotate:8deg}95%{rotate:-4deg}}
.sai-festive-note{position:fixed;z-index:2147483003;max-width:260px;padding:12px 14px;border-radius:12px;background:#fffdf5;color:#3a2414;font:700 14px/1.4 var(--encore-body-font-stack,system-ui,sans-serif);box-shadow:0 10px 30px #000a;border-top:4px solid #d8a13a;pointer-events:none;animation:sai-pop .4s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:2147483003;pointer-events:none;text-align:center;font:900 64px/1.1 var(--encore-title-font-stack,system-ui,sans-serif);color:#fff8ea;text-shadow:0 0 18px #ffc96b,0 4px 18px #000c;animation:sai-pop .6s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner small{display:block;font-size:22px;font-weight:700;margin-top:10px;opacity:.9}
@keyframes sai-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
#sai-festive-lights,.sai-festive-frost{transition:opacity .6s}
html[data-sai-immersive] :is(#sai-festive-lights,.sai-festive-frost){opacity:0!important}
@media (prefers-reduced-motion: reduce){#sai-festive-lights i,#sai-festive-lights .glow,.sai-festive-gift.landed{animation:none}}
`;

// ---- Warm lights with their glow and reflection on the top bar ----

interface Lights { stop: () => void; pulse: (strength: number) => void; breathe: (on: boolean) => void }

function lights(): Lights {
  const root = document.createElement("div");
  root.id = "sai-festive-lights";
  const glow = document.createElement("img");
  glow.className = "glow";
  glow.alt = "";
  const wire = document.createElement("img");
  wire.alt = "";
  let width = 0;
  const draw = () => {
    if (innerWidth === width) return;
    width = innerWidth;
    const plan = warmLights(width);
    glow.src = `data:image/svg+xml,${encodeURIComponent(plan.glow)}`;
    wire.src = `data:image/svg+xml,${encodeURIComponent(plan.svg)}`;
    // A quiet twinkle: now and then one bulb in four flares up a little.
    const sparks = plan.bulbs.filter((_, i) => i % 4 === 1).map((b, i) => {
      const el = document.createElement("i");
      el.style.cssText = `left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;--d:${-((i * 1.7) % 4.8).toFixed(2)}s`;
      return el;
    });
    root.replaceChildren(glow, wire, ...sparks);
  };
  draw();
  addEventListener("resize", draw, { passive: true });
  document.body.appendChild(root);
  let last = 0;
  return {
    stop: () => { removeEventListener("resize", draw); root.remove(); },
    // One opacity animation on one picture: it runs on the GPU, nothing is redrawn.
    pulse: (strength) => {
      const now = performance.now();
      if (now - last < 180 || immersive() || reduced()) return;
      last = now;
      const peak = Math.min(1, 0.72 + strength * 0.28);
      glow.animate?.([{ opacity: peak }, { opacity: 0.6 }], { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" });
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
function beat(l: Lights): () => void {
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
    l.breathe(playing && !beats.length);
    if (!playing || !beats.length || document.hidden) { timer = setTimeout(schedule, 1000); return; }
    // Never the same beat twice: after a beat fires, the next one must come after it.
    const i = nextBeat(beats, Math.max(pos - 20, firedAt));
    const next = beats[i];
    if (!next) { timer = setTimeout(schedule, 1000); return; }
    const wait = next.at - pos;
    if (wait > 1000) { timer = setTimeout(schedule, 1000); return; }
    timer = setTimeout(() => {
      firedAt = next.at;
      l.pulse(next.strength);
      schedule();
    }, Math.max(0, wait));
  };
  const song = () => { void load().then(schedule); };
  const stopSong = onPlayer("songchange", song);
  const first = setTimeout(song, 1500);
  timer = setTimeout(schedule, 1000);
  return () => { stopped = true; clearTimeout(timer); clearTimeout(first); stopSong(); l.breathe(false); };
}

// ---- Frost in the corners ----

function frost(): () => void {
  const url = svgUrl(frostSvg(240));
  const corners: [string, string][] = [["left:0;top:0", "none"], ["right:0;top:0", "scaleX(-1)"], ["left:0;bottom:0", "scaleY(-1)"], ["right:0;bottom:0", "scale(-1,-1)"]];
  const els = corners.map(([where, flip]) => {
    const el = document.createElement("div");
    el.className = "sai-festive-frost";
    el.style.cssText = `${where};transform:${flip};background-image:${url}`;
    return el;
  });
  document.body.append(...els);
  return () => { for (const el of els) el.remove(); };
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
  const start = performance.now();
  const seconds = 9;
  let frame = 0, done = false, note: HTMLElement | null = null, x = x0, y = -100;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const fall = (now: number) => {
    const p = Math.min(1, (now - start) / (seconds * 1000));
    x = x0 + Math.sin(p * Math.PI * 3) * 40;
    y = -100 + (floor + 100) * p;
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.cos(p * Math.PI * 3) * 8).toFixed(1)}deg)`;
    if (p < 1) frame = requestAnimationFrame(fall);
    else {
      el.classList.add("landed");
      (el.querySelector(".chute") as SVGElement | null)?.style.setProperty("opacity", "0");
      // Nobody opened it: it leaves after half a minute.
      timers.push(setTimeout(stop, 30_000));
    }
  };
  const stop = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    el.remove();
    note?.remove();
  };
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    if (el.classList.contains("open")) return;
    el.classList.remove("landed");
    el.classList.add("open");
    cancelAnimationFrame(frame);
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
  frame = requestAnimationFrame(fall);
  return stop;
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

function countdown(sky: () => Sky, pulse: (s: number) => void): () => void {
  const chip = document.createElement("div");
  chip.id = "sai-festive-chip";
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
    chip.textContent = chipText(left);
    chip.title = chipTitle(left, lang);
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
  if (!f) return;
  // A setting saved by an older version has fewer switches: the new ones start on.
  f = { ...FESTIVE_DEFAULT, ...f };
  const style = document.createElement("style");
  style.id = "sai-festive-style";
  style.textContent = STYLE;
  document.head.appendChild(style);
  const state: State = { sky: null, stops: [], style, previews: { sleigh: () => {}, gift: () => {} } };
  current = state;
  const sky = () => (state.sky ??= new Sky(0));
  // When Spotify hides its controls (lyrics or full screen, a few seconds without the mouse),
  // everything that hangs on them hides too; only the snow stays.
  const watch = setInterval(() => {
    const on = !!document.querySelector(".Root__cinema-view--controls-hidden");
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
  let pulse = (_: number) => {};
  start(f.snow > 0, () => void sky().setLevel(f.snow));
  start(f.lights, () => {
    const l = lights();
    pulse = l.pulse;
    if (f.pulse) {
      const stopBeat = beat(l);
      return () => { stopBeat(); l.stop(); };
    }
    return l.stop;
  });
  start(f.frost, frost);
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
