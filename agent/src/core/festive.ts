// New Year mode: snow, a garland of lights, Santa hats, a sleigh that flies by, and a
// countdown in the top bar that ends in fireworks at midnight. Part of the startup
// extension, so it must cost nothing while it is off: one read of local storage.
// Everything is drawn over Spotify and lets every click through (pointer-events: none).
// No imports from the app: this file ends up in the code that runs at every start.

import { garland, giftSvg, HAT_SVG, PREDICTIONS, SLEIGH_SVG, SNOWMAN_SVG, treeSvg } from "./festive-art";

export const FESTIVE_KEY = "spotify-ai:festive";
const FIRED_KEY = "spotify-ai:festive:fired";

export interface Festive {
  /** 0 none, 1 light, 2 normal, 3 blizzard. */
  snow: number;
  /** A garland of blinking lights along the top of the window. */
  lights: boolean;
  /** Santa hats on the user's avatar and the playing song's cover. */
  hats: boolean;
  /** Santa's sleigh crosses the window now and then. */
  sleigh: boolean;
  /** Days until New Year in the top bar; fireworks at midnight. */
  countdown: boolean;
  /** A Christmas tree by the library and a snowman by the player. */
  tree: boolean;
  /** Gifts fall on parachutes now and then; each holds a prediction. */
  gifts: boolean;
}

export const FESTIVE_DEFAULT: Festive = { snow: 2, lights: true, hats: true, sleigh: true, countdown: true, tree: true, gifts: true };

export function loadFestive(): Festive | null {
  try {
    const raw = localStorage.getItem(FESTIVE_KEY);
    if (!raw) return null;
    const f = JSON.parse(raw) as Partial<Festive>;
    return {
      snow: Math.max(0, Math.min(3, Math.round(Number(f.snow ?? FESTIVE_DEFAULT.snow)) || 0)),
      lights: f.lights !== false,
      hats: f.hats !== false,
      sleigh: f.sleigh !== false,
      countdown: f.countdown !== false,
      tree: f.tree !== false,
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

/** The text of the top-bar chip, e.g. "🎄 20 days until New Year", "🎄 03:12:45", "🎆 Happy New Year!". */
export function chipText(left: Left, lang: string): string {
  const t = TEXT[lang] ?? TEXT.en!;
  if (left.holidays) return `🎆 ${t.happy}`;
  if (left.days === 0) return `🎄 ${left.clock}`;
  return `🎄 ${t.days(left.days)} ${t.until}`;
}

// ---- Shared helpers ----

const spicetify = () => (window as unknown as { Spicetify?: any }).Spicetify;
const reduced = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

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

interface Flake { x: number; y: number; r: number; vy: number; vx: number; swing: number; phase: number; sprite: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string; rocket: boolean; target?: number }

const FLAKES = [0, 45, 100, 230];
const COLORS = ["#ff4d4d", "#ffd84d", "#4dff88", "#4dc3ff", "#c84dff", "#ffffff", "#ff9a3c"];

class Sky {
  private canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  private flakes: Flake[] = [];
  private sparks: Spark[] = [];
  private sprites: HTMLCanvasElement[] = [];
  private drift: number[] = [];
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

  constructor(level: number) {
    this.canvas.id = "sai-festive-sky";
    Object.assign(this.canvas.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "2147483000" });
    document.body.appendChild(this.canvas);
    for (const r of [2, 3.5, 5]) this.sprites.push(sprite(r * this.scale));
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
      const hidden = document.documentElement.hasAttribute("data-sai-immersive");
      this.bar = bar && bar.height > 0 && !hidden ? { top: bar.top, left: bar.left, right: bar.right } : { top: Infinity, left: 0, right: 0 };
      const p = spicetify()?.Player;
      this.playing = typeof p?.isPlaying === "function" ? !!p.isPlaying() : true;
    }, 1000);
    this.stops.push(() => clearInterval(watch));
    // A new song: snow bursts out of its cover.
    const songchange = () => {
      const cover = document.querySelector(".main-nowPlayingWidget-coverArt")?.getBoundingClientRect();
      if (cover && this.wanted && !reduced()) this.puff(cover.left + cover.width / 2, cover.top + cover.height / 2, 28, 3.2);
    };
    const hook = setInterval(() => {
      const p = spicetify()?.Player;
      if (p?.addEventListener) {
        clearInterval(hook);
        p.addEventListener("songchange", songchange);
        this.stops.push(() => p.removeEventListener?.("songchange", songchange));
      }
    }, 500);
    this.stops.push(() => clearInterval(hook));
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  setLevel(level: number) {
    this.wanted = Math.round((FLAKES[level] ?? 0) * (reduced() ? 0.4 : 1));
    if (this.flakes.length > this.wanted) this.flakes.length = Math.floor(this.wanted);
    while (this.flakes.length < this.wanted) this.flakes.push(this.flake(true));
    if (!this.wanted) this.drift.fill(0);
  }

  /** Golden dust behind the sleigh. */
  dust(x: number, y: number) {
    for (let i = 0; i < 2; i++) {
      this.sparks.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, vx: -Math.random() * 0.6, vy: Math.random() * 0.6, life: 0.9, color: Math.random() < 0.3 ? "#ffffff" : "#ffd96b", rocket: false });
    }
  }

  /** A burst of coloured confetti (an opened gift). */
  confetti(x: number, y: number) {
    for (let i = 0; i < 60; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 2 + Math.random() * 5;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: COLORS[i % COLORS.length]!, rocket: false });
    }
  }

  fireworks(seconds: number) {
    this.fireworksUntil = performance.now() + seconds * 1000;
    this.nextRocket = 0;
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    for (const stop of this.stops) stop();
    this.canvas.remove();
  }

  private resize() {
    this.canvas.width = Math.round(innerWidth * this.scale);
    this.canvas.height = Math.round(innerHeight * this.scale);
    this.drift = new Array(Math.ceil(innerWidth / 6) + 1).fill(0);
  }

  private flake(anywhere: boolean, x?: number, y?: number): Flake {
    const sprite = Math.random() < 0.5 ? 0 : Math.random() < 0.7 ? 1 : 2;
    return {
      x: x ?? Math.random() * innerWidth,
      y: y ?? (anywhere ? Math.random() * innerHeight : -10),
      r: [2, 3.5, 5][sprite]!,
      vy: 0.35 + Math.random() * 0.5 + sprite * 0.25,
      vx: 0,
      swing: 0.3 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      sprite,
    };
  }

  /** Flakes thrown out of a point; they join the normal snow and fall away. */
  private puff(x: number, y: number, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const f = this.flake(false, x, y);
      const a = Math.random() * Math.PI * 2;
      f.vx = Math.cos(a) * power * Math.random();
      f.vy = Math.sin(a) * power * Math.random() - power * 0.6;
      this.flakes.push(f);
    }
  }

  private tick(now: number) {
    this.frame = requestAnimationFrame((t) => this.tick(t));
    // About 40 frames a second is plenty for snow and saves the CPU for Spotify.
    if (now - this.last < 24) return;
    const step = Math.min(3, (now - this.last) / 16.7);
    this.last = now;
    const ctx = this.ctx;
    const s = this.scale;
    // Nothing to draw (snow off, no fireworks, the drift melted): clear once, then idle.
    const idle = !this.flakes.length && !this.sparks.length && now >= this.fireworksUntil && !this.drift.some((h) => h > 0.2);
    if (idle && this.cleared) return;
    this.cleared = idle;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const speed = (this.playing ? 1 : 0.35) * step;
    // Gusts blow both ways in turn, so the snow does not pile up on one side of the window.
    const wind = Math.sin(now / 7000) * 0.4 + (this.wanted > 150 ? Math.sin(now / 4300) * 1.2 : 0);
    const col = 6;
    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i]!;
      f.phase += 0.02 * speed;
      // Thrown flakes slow down to normal falling.
      f.vx *= 0.96;
      if (f.vy < 0.35) f.vy += 0.08 * step;
      f.y += f.vy * speed;
      f.x += (Math.sin(f.phase) * f.swing + wind + f.vx) * speed;
      // The mouse pushes flakes away.
      const dx = f.x - this.mouse.x, dy = f.y - this.mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 6400 && d2 > 1) {
        const push = (1 - Math.sqrt(d2) / 80) * 2.4 * step;
        f.x += (dx / Math.sqrt(d2)) * push;
        f.y += (dy / Math.sqrt(d2)) * push;
      }
      // Landing on the player bar: the flake becomes part of the snowdrift.
      const c = Math.floor(f.x / col);
      const onBar = f.x > this.bar.left && f.x < this.bar.right && this.drift[c] !== undefined;
      if (onBar && f.y >= this.bar.top - this.drift[c]! && f.y < this.bar.top + 12) {
        this.drift[c] = Math.min(14, this.drift[c]! + f.r * 0.35);
        if (this.drift[c - 1] !== undefined) this.drift[c - 1] = Math.min(14, this.drift[c - 1]! + f.r * 0.12);
        if (this.drift[c + 1] !== undefined) this.drift[c + 1] = Math.min(14, this.drift[c + 1]! + f.r * 0.12);
        this.respawn(i);
        continue;
      }
      if (f.y > innerHeight + 10) {
        this.respawn(i);
        continue;
      }
      // Blown out on one side, it comes back on the other.
      if (f.x > innerWidth + 20) f.x = -20;
      else if (f.x < -20) f.x = innerWidth + 20;
      const sp = this.sprites[f.sprite]!;
      ctx.drawImage(sp, f.x * s - sp.width / 2, f.y * s - sp.height / 2);
    }

    // The snowdrift slowly melts, so it stays a thin cap instead of a wall.
    if (this.bar.top < Infinity && this.drift.some((h) => h > 0.2)) {
      ctx.fillStyle = "rgba(245,250,255,.92)";
      ctx.beginPath();
      ctx.moveTo(this.bar.left * s, this.bar.top * s);
      for (let c = 0; c < this.drift.length; c++) {
        const x = c * col + col / 2;
        if (x < this.bar.left || x > this.bar.right) continue;
        this.drift[c] = Math.max(0, this.drift[c]! - 0.0025 * step);
        ctx.lineTo(x * s, (this.bar.top - this.drift[c]!) * s);
      }
      ctx.lineTo(this.bar.right * s, this.bar.top * s);
      ctx.closePath();
      ctx.fill();
    }

    this.drawFireworks(now, step);
  }

  private respawn(i: number) {
    if (this.flakes.length > this.wanted) this.flakes.splice(i, 1);
    else this.flakes[i] = this.flake(false);
  }

  private drawFireworks(now: number, step: number) {
    if (now < this.fireworksUntil && now >= this.nextRocket) {
      this.nextRocket = now + 250 + Math.random() * 650;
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
          const n = 70;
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
      ctx.beginPath();
      ctx.arc(p.x * s, p.y * s, (p.rocket ? 2.2 : 1.8) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

/** A soft white dot, drawn once and reused for every flake of that size. */
function sprite(r: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = Math.ceil(r * 2 + 4);
  const g = c.getContext("2d")!;
  const m = c.width / 2;
  const grad = g.createRadialGradient(m, m, 0, m, m, r);
  grad.addColorStop(0, "rgba(255,255,255,.95)");
  grad.addColorStop(0.55, "rgba(255,255,255,.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(m, m, r, 0, Math.PI * 2);
  g.fill();
  return c;
}

// ---- Styles: garland, hats, sleigh, chip, banner ----

const HAT = "data:image/svg+xml," + encodeURIComponent(HAT_SVG);
const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const STYLE = `
#sai-festive-lights{position:fixed;left:0;top:0;width:100vw;height:60px;pointer-events:none;z-index:2147483001}
#sai-festive-lights img{position:absolute;left:0;top:0;filter:drop-shadow(0 2px 2px #0007)}
#sai-festive-lights i{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:radial-gradient(circle,var(--c) 0,color-mix(in srgb,var(--c) 45%,transparent) 30%,transparent 70%);mix-blend-mode:screen;animation:sai-blink 2.4s ease-in-out infinite both;animation-delay:var(--d)}
@keyframes sai-blink{0%,100%{opacity:.95}50%{opacity:.15}}
.sai-festive-hat{position:fixed;pointer-events:none;z-index:2147483001;background:url("${HAT}") no-repeat center/contain;transition:opacity .2s}
#sai-festive-chip{display:inline-flex;align-items:center;height:32px;padding:0 12px;margin:0 8px;border-radius:16px;white-space:nowrap;font:700 13px/1 var(--encore-body-font-stack,system-ui,sans-serif);color:#fff;background:linear-gradient(90deg,#b3121288,#0f7a3a88);border:1px solid #ffffff2a;font-variant-numeric:tabular-nums;cursor:default;flex:none;-webkit-app-region:no-drag}
#sai-festive-sleigh{position:fixed;left:0;top:0;width:290px;height:94px;z-index:2147483002;pointer-events:none;background:no-repeat center/contain;filter:drop-shadow(0 6px 8px #0009);will-change:transform}
.sai-festive-deco{position:fixed;pointer-events:none;z-index:2147483000;background:no-repeat bottom center/contain;filter:drop-shadow(0 4px 6px #0008)}
.sai-festive-gift{position:fixed;left:0;top:0;width:64px;height:90px;z-index:2147483002;cursor:pointer;will-change:transform;filter:drop-shadow(0 4px 6px #0009)}
.sai-festive-gift svg{width:100%;height:100%;overflow:visible}
.sai-festive-gift .lid{transition:transform .5s cubic-bezier(.2,1.4,.4,1)}
.sai-festive-gift.open .lid{transform:translate(0,-26px) rotate(-25deg);transform-origin:40px 70px}
.sai-festive-gift.open .chute{opacity:0;transition:opacity .3s}
.sai-festive-gift.landed{animation:sai-wiggle 1.6s ease-in-out infinite}
@keyframes sai-wiggle{0%,80%,100%{rotate:0deg}85%{rotate:-8deg}90%{rotate:8deg}95%{rotate:-4deg}}
.sai-festive-note{position:fixed;z-index:2147483003;max-width:260px;padding:12px 14px;border-radius:12px;background:#fffdf5;color:#3a2414;font:700 14px/1.4 var(--encore-body-font-stack,system-ui,sans-serif);box-shadow:0 10px 30px #000a;border-top:4px solid #d81f26;pointer-events:none;animation:sai-pop .4s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:2147483003;pointer-events:none;text-align:center;font:900 64px/1.1 var(--encore-title-font-stack,system-ui,sans-serif);color:#fff;text-shadow:0 0 18px #ffd84d,0 4px 18px #000c;animation:sai-pop .6s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner small{display:block;font-size:22px;font-weight:700;margin-top:10px;opacity:.9}
@keyframes sai-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
#sai-festive-lights,.sai-festive-hat,.sai-festive-deco{transition:opacity .6s}
html[data-sai-immersive] :is(#sai-festive-lights,.sai-festive-hat,.sai-festive-deco){opacity:0!important}
@media (prefers-reduced-motion: reduce){#sai-festive-lights i,.sai-festive-gift.landed{animation:none}}
`;

function lights(): () => void {
  const root = document.createElement("div");
  root.id = "sai-festive-lights";
  let width = 0;
  const draw = () => {
    if (innerWidth === width) return;
    width = innerWidth;
    const plan = garland(width);
    const img = document.createElement("img");
    img.src = `data:image/svg+xml,${encodeURIComponent(plan.svg)}`;
    img.alt = "";
    root.replaceChildren(img);
    // Glows over the bulbs, in their own layer so nothing cuts them off.
    plan.bulbs.forEach((b, i) => {
      const glow = document.createElement("i");
      glow.style.cssText = `left:${b.x.toFixed(1)}px;top:${b.y.toFixed(1)}px;--c:${b.color};--d:${-((i * 0.37) % 2.4).toFixed(2)}s`;
      root.appendChild(glow);
    });
  };
  draw();
  addEventListener("resize", draw, { passive: true });
  document.body.appendChild(root);
  return () => { removeEventListener("resize", draw); root.remove(); };
}

/** Where the hats sit: [selectors tried in turn, hat width relative to the element, how far the brim comes down (share of the element), tilt]. */
const HATS: [string[], number, number, number][] = [
  [['[data-testid="user-widget-link"]', ".main-userWidget-box"], 0.78, 0.14, -6],
  [[".main-nowPlayingWidget-coverArt", '[data-testid="now-playing-widget"] img'], 0.95, 0.16, -6],
];

/** Santa hats as small pictures laid over Spotify's own avatar and cover (no clipping by its boxes). */
function hats(): () => void {
  const els = HATS.map(() => {
    const el = document.createElement("div");
    el.className = "sai-festive-hat";
    document.body.appendChild(el);
    return el;
  });
  const place = () => {
    HATS.forEach(([selectors, size, down, tilt], i) => {
      const el = els[i]!;
      let target: Element | null = null;
      for (const sel of selectors) if ((target = document.querySelector(sel))) break;
      const r = target?.getBoundingClientRect();
      if (!r || r.width < 8) { el.style.opacity = "0"; return; }
      // The picture is 100 × 90: the brim spans x 4…70 and ends at y 80, the tip flops to the right.
      const w = r.width * size, h = w * 0.9;
      const left = r.left + r.width / 2 - w * 0.37;
      const top = Math.max(0, r.top + r.height * down - h * (80 / 90));
      Object.assign(el.style, { opacity: "1", width: `${w}px`, height: `${h}px`, left: `${left}px`, top: `${top}px`, transform: `rotate(${tilt}deg)`, transformOrigin: "37% 85%" });
    });
  };
  place();
  const timer = setInterval(place, 700);
  addEventListener("resize", place, { passive: true });
  return () => { clearInterval(timer); removeEventListener("resize", place); for (const el of els) el.remove(); };
}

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

function sleigh(sky: () => Sky): () => void {
  let stopFlight = () => {};
  // First flight half a minute after start, then every 4–9 minutes.
  let timer = setTimeout(function next() {
    if (!document.hidden) { stopFlight(); stopFlight = flySleigh(sky, 13); }
    timer = setTimeout(next, 240_000 + Math.random() * 300_000);
  }, 30_000);
  return () => { clearTimeout(timer); stopFlight(); };
}

/** A Christmas tree at the bottom of the library and a waving snowman by the player, both standing on the player bar. */
function decor(): () => void {
  const tree = document.createElement("div");
  tree.className = "sai-festive-deco";
  tree.style.backgroundImage = svgUrl(treeSvg());
  const snowman = document.createElement("div");
  snowman.className = "sai-festive-deco";
  snowman.style.backgroundImage = svgUrl(SNOWMAN_SVG);
  document.body.append(tree, snowman);
  const place = () => {
    const bar = document.querySelector(".Root__now-playing-bar")?.getBoundingClientRect();
    const nav = document.querySelector(".Root__nav-bar")?.getBoundingClientRect();
    const show = !!bar && bar.height > 0;
    tree.style.display = snowman.style.display = show ? "" : "none";
    if (!show) return;
    // The library slides away in the lyrics and full-screen views: the tree goes with it.
    tree.style.display = nav && nav.width > 150 && nav.right > 150 ? "" : "none";
    const right = nav ? nav.right : 0;
    Object.assign(tree.style, { width: "84px", height: "107px", left: `${right - 98}px`, top: `${bar.top - 108}px` });
    Object.assign(snowman.style, { width: "54px", height: "70px", left: `${bar.right - 74}px`, top: `${bar.top - 68}px` });
  };
  place();
  const timer = setInterval(place, 1000);
  addEventListener("resize", place, { passive: true });
  return () => { clearInterval(timer); removeEventListener("resize", place); tree.remove(); snowman.remove(); };
}

const GIFT_COLORS: [string, string][] = [["#d81f26", "#f2c14e"], ["#2d7fd8", "#ffffff"], ["#2fa64d", "#ff4b4b"], ["#8b3fd9", "#f2c14e"]];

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

function countdown(sky: () => Sky): () => void {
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
    chip.textContent = chipText(left, lang);
    chip.title = `${left.days} · ${left.clock}`;
    if (!chip.isConnected) put();
    // The last ten seconds: big numbers in the middle of the window.
    const sec = Math.ceil(left.ms / 1000);
    if (left.days === 0 && sec <= 10 && sec >= 1) banner(String(sec), "", 950);
    // Midnight passed while Spotify was open, or it was opened in the first 10 minutes of the year.
    const crossed = left.ms > before + 1000; // the target jumped a whole year ahead
    const early = now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0 && now.getMinutes() < 10;
    if (crossed || early) celebrate(now.getFullYear(), sky, lang);
    before = left.ms;
  };
  tick();
  const timer = setInterval(tick, 1000);
  return () => { clearInterval(timer); stopWait(); chip.remove(); };
}

function celebrate(year: number, sky: () => Sky, lang: string, force = false): void {
  if (!force) {
    try {
      if (localStorage.getItem(FIRED_KEY) === String(year)) return;
      localStorage.setItem(FIRED_KEY, String(year));
    } catch { /* show it anyway */ }
  }
  sky().fireworks(90);
  banner(`🎆 ${year} 🎆`, (TEXT[lang] ?? TEXT.en!).happy, 12_000);
}

// ---- Switching it on and off ----

interface State { sky: Sky | null; stops: (() => void)[]; style: HTMLStyleElement }
let current: State | null = null;

/** Turns New Year mode on with these settings, or off completely when given null. */
export function applyFestive(f: Festive | null): void {
  if (current) {
    for (const stop of current.stops) stop();
    current.sky?.destroy();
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
  const state: State = { sky: null, stops: [], style };
  current = state;
  const sky = () => (state.sky ??= new Sky(0));
  // When Spotify hides its controls (lyrics or full screen, a few seconds without the mouse),
  // everything that hangs on them hides too; only the snow stays.
  const immersive = setInterval(() => {
    const on = !!document.querySelector(".Root__cinema-view--controls-hidden");
    if (on !== document.documentElement.hasAttribute("data-sai-immersive")) document.documentElement.toggleAttribute("data-sai-immersive", on);
  }, 400);
  state.stops.push(() => { clearInterval(immersive); document.documentElement.removeAttribute("data-sai-immersive"); });
  if (f.snow > 0) sky().setLevel(f.snow);
  if (f.lights) state.stops.push(lights());
  if (f.hats) state.stops.push(hats());
  if (f.sleigh) state.stops.push(sleigh(sky));
  if (f.tree) state.stops.push(decor());
  if (f.gifts) state.stops.push(gifts(sky));
  if (f.countdown) state.stops.push(countdown(sky));
}

/** For the app's "Fireworks now" button. */
export function previewFireworks(): void {
  const state = current;
  if (!state) return;
  const sky = () => (state.sky ??= new Sky(0));
  celebrate(untilNewYear(new Date()).year, sky, language(), true);
}

/** For the app's "Call the sleigh" button. */
export function previewSleigh(): void {
  const state = current;
  if (!state) return;
  const stop = flySleigh(() => (state.sky ??= new Sky(0)), 8);
  state.stops.push(stop);
}

/** For the app's "Drop a gift" button. */
export function previewGift(): void {
  const state = current;
  if (!state) return;
  state.stops.push(dropGift(() => (state.sky ??= new Sky(0))));
}
