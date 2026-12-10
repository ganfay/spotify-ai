// New Year mode: snow, a garland of lights, Santa hats, a sleigh that flies by, and a
// countdown in the top bar that ends in fireworks at midnight. Part of the startup
// extension, so it must cost nothing while it is off: one read of local storage.
// Everything is drawn over Spotify and lets every click through (pointer-events: none).
// No imports from the app: this file ends up in the code that runs at every start.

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
}

export const FESTIVE_DEFAULT: Festive = { snow: 2, lights: true, hats: true, sleigh: true, countdown: true };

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
      this.bar = bar && bar.height > 0 ? { top: bar.top, left: bar.left, right: bar.right } : { top: Infinity, left: 0, right: 0 };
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
    const wind = Math.sin(now / 7000) * 0.4 + (this.wanted > 150 ? 1.1 : 0);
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
      if (f.y > innerHeight + 10 || f.x < -30 || f.x > innerWidth + 30) {
        this.respawn(i);
        continue;
      }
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

const HAT =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 56"><path d="M8 44C14 22 26 6 44 6c9 0 14 6 15 14l-6 2c-2-5-5-7-9-7-10 0-16 14-18 29z" fill="#d42a2a"/>` +
      `<path d="M30 44c2-15 8-29 18-29 4 0 7 2 9 7" fill="none" stroke="#a51d1d" stroke-width="2"/>` +
      `<rect x="2" y="40" width="44" height="12" rx="6" fill="#f4f4f4"/><circle cx="57" cy="24" r="7" fill="#f4f4f4"/></svg>`,
  );

const STYLE = `
#sai-festive-lights{position:fixed;left:0;right:0;top:0;height:30px;pointer-events:none;z-index:2147483001;overflow:hidden}
#sai-festive-lights svg{position:absolute;inset:0;width:100%;height:30px}
#sai-festive-lights i{position:absolute;width:9px;height:13px;border-radius:50% 50% 45% 45%;transform:translate(-50%,0) rotate(var(--r));animation:sai-blink 2.4s infinite both;animation-delay:var(--d)}
#sai-festive-lights i::before{content:"";position:absolute;left:2px;top:-3px;width:5px;height:4px;background:#3a3a3a;border-radius:1px}
@keyframes sai-blink{0%,100%{opacity:1;box-shadow:0 0 10px 3px var(--c)}50%{opacity:.35;box-shadow:0 0 2px 0 var(--c)}}
.sai-festive-hat{position:fixed;pointer-events:none;z-index:2147483001;background:url("${HAT}") no-repeat center/contain;transition:opacity .2s}
#sai-festive-chip{display:inline-flex;align-items:center;height:32px;padding:0 12px;margin:0 8px;border-radius:16px;white-space:nowrap;font:700 13px/1 var(--encore-body-font-stack,system-ui,sans-serif);color:#fff;background:linear-gradient(90deg,#b3121288,#0f7a3a88);border:1px solid #ffffff2a;font-variant-numeric:tabular-nums;cursor:default;flex:none;-webkit-app-region:no-drag}
#sai-festive-sleigh{position:fixed;top:70px;left:0;z-index:2147483002;pointer-events:none;font-size:34px;white-space:nowrap;filter:drop-shadow(0 3px 6px #0008);animation:sai-sleigh 14s linear forwards}
@keyframes sai-sleigh{0%{transform:translate(-420px,0)}25%{transform:translate(18vw,-28px)}50%{transform:translate(45vw,12px)}75%{transform:translate(72vw,-20px)}100%{transform:translate(calc(100vw + 40px),6px)}}
#sai-festive-banner{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:2147483003;pointer-events:none;text-align:center;font:900 64px/1.1 var(--encore-title-font-stack,system-ui,sans-serif);color:#fff;text-shadow:0 0 18px #ffd84d,0 4px 18px #000c;animation:sai-pop .6s cubic-bezier(.2,1.6,.4,1) both}
#sai-festive-banner small{display:block;font-size:22px;font-weight:700;margin-top:10px;opacity:.9}
@keyframes sai-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}}
@media (prefers-reduced-motion: reduce){#sai-festive-lights i{animation:none}}
`;

function lights(): () => void {
  const root = document.createElement("div");
  root.id = "sai-festive-lights";
  const colors = ["#ff3b3b", "#ffd23b", "#3bff7a", "#3bb8ff", "#ff7af2"];
  const draw = () => {
    const gap = 54;
    const n = Math.ceil(innerWidth / gap) + 1;
    let wire = "M0 4";
    let bulbs = "";
    for (let i = 0; i < n; i++) {
      const x0 = i * gap, x1 = x0 + gap;
      wire += ` Q${x0 + gap / 2} 22 ${x1} 4`;
      const c = colors[i % colors.length]!;
      bulbs += `<i style="left:${x0 + gap / 2}px;top:13px;background:${c};--c:${c};--d:${-((i * 0.37) % 2.4).toFixed(2)}s;--r:${i % 2 ? 8 : -8}deg"></i>`;
    }
    root.innerHTML = `<svg preserveAspectRatio="none" viewBox="0 0 ${n * gap} 30" style="width:${n * gap}px"><path d="${wire}" fill="none" stroke="#2c3b2c" stroke-width="2"/></svg>${bulbs}`;
  };
  draw();
  addEventListener("resize", draw, { passive: true });
  document.body.appendChild(root);
  return () => { removeEventListener("resize", draw); root.remove(); };
}

/** Where the hats sit: [selectors tried in turn, size relative to the element, offset left/up, tilt]. */
const HATS: [string[], number, number, number, number][] = [
  [['[data-testid="user-widget-link"]', ".main-userWidget-box"], 0.78, -0.18, -0.2, -22],
  [[".main-nowPlayingWidget-coverArt", '[data-testid="now-playing-widget"] img'], 0.62, -0.2, -0.3, -20],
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
    HATS.forEach(([selectors, size, left, up, tilt], i) => {
      const el = els[i]!;
      let target: Element | null = null;
      for (const sel of selectors) if ((target = document.querySelector(sel))) break;
      const r = target?.getBoundingClientRect();
      if (!r || r.width < 8) { el.style.opacity = "0"; return; }
      const w = r.width * size;
      // Never above the window's edge.
      const top = Math.max(0, r.top + r.height * up - w * 0.2);
      Object.assign(el.style, { opacity: "1", width: `${w}px`, height: `${w * 0.875}px`, left: `${r.left + r.width * left}px`, top: `${top}px`, transform: `rotate(${tilt}deg)` });
    });
  };
  place();
  const timer = setInterval(place, 700);
  addEventListener("resize", place, { passive: true });
  return () => { clearInterval(timer); removeEventListener("resize", place); for (const el of els) el.remove(); };
}

function sleigh(): () => void {
  let el: HTMLElement | null = null;
  const fly = () => {
    if (document.hidden) return;
    el?.remove();
    el = document.createElement("div");
    el.id = "sai-festive-sleigh";
    el.textContent = "🎅🛷 🦌🦌🦌";
    el.addEventListener("animationend", () => { el?.remove(); el = null; });
    document.body.appendChild(el);
  };
  // First flight half a minute after start, then every 4–9 minutes.
  let timer = setTimeout(function next() { fly(); timer = setTimeout(next, 240_000 + Math.random() * 300_000); }, 30_000);
  return () => { clearTimeout(timer); el?.remove(); };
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
  const style = document.createElement("style");
  style.id = "sai-festive-style";
  style.textContent = STYLE;
  document.head.appendChild(style);
  const state: State = { sky: null, stops: [], style };
  current = state;
  const sky = () => (state.sky ??= new Sky(0));
  if (f.snow > 0) sky().setLevel(f.snow);
  if (f.lights) state.stops.push(lights());
  if (f.hats) state.stops.push(hats());
  if (f.sleigh) state.stops.push(sleigh());
  if (f.countdown) state.stops.push(countdown(sky));
}

/** For the app's "Fireworks now" button. */
export function previewFireworks(): void {
  const state = current;
  if (!state) return;
  const sky = () => (state.sky ??= new Sky(0));
  celebrate(untilNewYear(new Date()).year, sky, language(), true);
}

/** For the app's preview of the sleigh. */
export function previewSleigh(): void {
  if (!current) return;
  const el = document.createElement("div");
  el.id = "sai-festive-sleigh";
  el.textContent = "🎅🛷 🦌🦌🦌";
  el.style.animationDuration = "7s";
  el.addEventListener("animationend", () => el.remove());
  document.body.appendChild(el);
}
