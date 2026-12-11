// Santa hats with a soft, floppy top: on the user's avatar and on the open playlist's cover.
// The top of the hat is a short chain of points (Verlet physics): every point is pulled back
// to its place in the hat's shape and keeps its distance to the next one, so the tip swings,
// overshoots and settles. It moves when the cover moves (scrolling), when the mouse brushes
// it, and gives a small hop on strong beats. When everything is still, the loop sleeps.
// Only the outline of the top is redrawn per frame; the fur and the pom-pom are pictures
// drawn once (the pom-pom is moved with a GPU transform). No imports from the app.

// ---- The shape, in units where the brim is 100 wide; origin at the middle of the brim's top ----

/** Rest positions of the spine from the brim (fixed) to the tip, and the half-width of the hat there. */
const SPINE: [number, number][] = [[0, 0], [3, -27], [12, -50], [29, -63], [47, -58]];
const HALF = [47, 37, 25, 14, 7];
/** How strongly each point is pulled back to its place: the base is stiff, the tip floppy. */
const STIFF = [1, 0.22, 0.12, 0.07, 0.05];
const LINKS = SPINE.slice(1).map((p, i) => Math.hypot(p[0] - SPINE[i]![0], p[1] - SPINE[i]![1]));
/** The picture's box in those units: x −80…80, y −100…30. */
const VIEW = { x: -80, y: -100, w: 160, h: 130 };

interface Pt { x: number; y: number; px: number; py: number }

/** One step of the physics (60 steps a second). `shift` moves the hat itself (local units). Pure, tested. */
export function stepChain(pts: Pt[], shift: { x: number; y: number }): number {
  let energy = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]!;
    // The hat moved but the floppy part did not (yet): inertia.
    p.x -= shift.x; p.y -= shift.y; p.px -= shift.x; p.py -= shift.y;
    const vx = (p.x - p.px) * 0.9, vy = (p.y - p.py) * 0.9;
    p.px = p.x; p.py = p.y;
    p.x += vx + (SPINE[i]![0] - p.x) * STIFF[i]!;
    p.y += vy + (SPINE[i]![1] - p.y) * STIFF[i]!;
  }
  // Keep the links their length (a few passes are enough for five points).
  for (let k = 0; k < 3; k++) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const diff = (d - LINKS[i - 1]!) / d;
      if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
      else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
    }
  }
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]!;
    energy += Math.abs(p.x - p.px) + Math.abs(p.y - p.py) + Math.abs(p.x - SPINE[i]![0]) * 0.05 + Math.abs(p.y - SPINE[i]![1]) * 0.05;
  }
  return energy;
}

export function restChain(): Pt[] {
  return SPINE.map(([x, y]) => ({ x, y, px: x, py: y }));
}

/** The outline of the red part around the spine, as a smooth closed path. */
export function hatPath(pts: Pt[]): string {
  const left: [number, number][] = [], right: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const n = Math.hypot(nx, ny) || 1;
    nx /= n; ny /= n;
    // The base stays exactly as wide as the brim, flat on it.
    if (i === 0) { nx = 1; ny = 0; }
    const p = pts[i]!, w = HALF[i]!;
    left.push([p.x + nx * w, p.y + ny * w]);
    right.push([p.x - nx * w, p.y - ny * w]);
  }
  const ring = [...left, ...right.reverse()];
  // A Catmull-Rom curve through the outline points.
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(ring[0]![0])} ${f(ring[0]![1])}`;
  for (let i = 0; i < ring.length - 1; i++) {
    const p0 = ring[Math.max(0, i - 1)]!, p1 = ring[i]!, p2 = ring[i + 1]!, p3 = ring[Math.min(ring.length - 1, i + 2)]!;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
}

// ---- Pictures drawn once ----

function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** The fur brim with a soft shadow under it. Same box as the hat. */
function brimSvg(): string {
  const r = rand(11);
  let tufts = "";
  for (let x = -50; x <= 50; x += 7) {
    tufts += `<circle cx="${(x + (r() - 0.5) * 2).toFixed(1)}" cy="${(-1 + r() * 2).toFixed(1)}" r="${(4.5 + r() * 2).toFixed(1)}"/>`;
    tufts += `<circle cx="${(x + 3 + (r() - 0.5) * 2).toFixed(1)}" cy="${(19 + r() * 2).toFixed(1)}" r="${(4 + r() * 2).toFixed(1)}"/>`;
  }
  // Fur: soft lighter and darker specks, no lines.
  let fuzz = "";
  for (let i = 0; i < 60; i++) {
    const x = -48 + r() * 96, y = 1 + r() * 18;
    fuzz += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + r() * 1.6).toFixed(1)}" fill="${r() < 0.5 ? "#ffffff" : "#c3ceda"}" opacity="${(0.35 + r() * 0.4).toFixed(2)}"/>`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}">` +
    `<defs><linearGradient id="f" x1="0" y1="-6" x2="0" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef2f7"/><stop offset="1" stop-color="#c9d3df"/></linearGradient>` +
    `<radialGradient id="s"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse cx="0" cy="25" rx="56" ry="7" fill="url(#s)"/>` +
    `<g fill="url(#f)"><rect x="-53" y="-2" width="106" height="22" rx="11"/>${tufts}</g>` +
    fuzz +
    `</svg>`
  );
}

/** The pom-pom, centred in a 32 × 32 box (units as the hat). */
function pomSvg(): string {
  const r = rand(5);
  let tufts = "";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    tufts += `<circle cx="${(16 + Math.cos(a) * 10).toFixed(1)}" cy="${(16 + Math.sin(a) * 10).toFixed(1)}" r="${(4 + r() * 1.5).toFixed(1)}"/>`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
    `<defs><radialGradient id="p" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e9eef5"/><stop offset="1" stop-color="#bfcad8"/></radialGradient></defs>` +
    `<g fill="url(#p)">${tufts}<circle cx="16" cy="16" r="11"/></g>` +
    `</svg>`
  );
}

// ---- One hat on the screen ----

interface Spot {
  /** The element the hat sits on, or null when it is not there now. */
  find: () => Element | null;
  /** Brim width, the middle of the brim's top and the tilt, from that element's box. */
  place: (r: DOMRect) => { size: number; x: number; y: number; tilt: number };
  /** The tip hangs to the left (for the avatar at the right edge of the window). */
  mirror: boolean;
  /** Clip to this element's box (the cover scrolls under the top bar), and hide when the hat would leave it. */
  clip?: () => Element | null;
}

const SPOTS: Spot[] = [
  {
    find: () => document.querySelector('[data-testid="user-widget-link"] img') ?? document.querySelector('[data-testid="user-widget-link"]'),
    place: (r) => ({ size: r.width * 1.06, x: r.left + r.width * 0.5, y: r.top + r.height * 0.32, tilt: -8 }),
    mirror: true,
  },
  {
    // Only on a playlist's (or album's) own page, where the big cover is.
    find: () => /^\/(playlist|album)\//.test(spicetify()?.Platform?.History?.location?.pathname ?? "") ? document.querySelector(".main-entityHeader-imageContainer") : null,
    // Pulled onto the top-left corner, as if someone hung it there: the brim runs across the
    // corner and the hat leans out over it.
    place: (r) => ({ size: r.width * 0.46, x: r.left + r.width * 0.16, y: r.top + r.width * 0.16, tilt: -42 }),
    mirror: false,
    clip: () => document.querySelector(".Root__main-view"),
  },
];

const spicetify = () => (window as unknown as { Spicetify?: any }).Spicetify;
const reduced = () => matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

class Hat {
  readonly box = document.createElement("div");
  private el = document.createElement("div");
  private body = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  private path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  private shade = document.createElementNS("http://www.w3.org/2000/svg", "path");
  private pom = document.createElement("img");
  private pts = restChain();
  private at: { size: number; x: number; y: number; tilt: number } | null = null;
  private target: Element | null = null;
  shown = false;

  constructor(private spot: Spot, brim: string, pom: string) {
    this.box.className = "sai-hat-box";
    this.el.className = "sai-hat";
    this.body.setAttribute("viewBox", `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`);
    this.body.innerHTML =
      `<defs><linearGradient id="sai-hat-red" x1="0" y1="0" x2="0" y2="-70" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a3121f"/><stop offset=".5" stop-color="#cc1f2e"/><stop offset="1" stop-color="#e0393f"/></linearGradient>` +
      // Light from the upper left: the right side and the underside of the fold are in shadow.
      `<linearGradient id="sai-hat-shade" x1="-30" y1="-40" x2="40" y2="-20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a0006" stop-opacity=".45"/></linearGradient></defs>`;
    this.path.setAttribute("fill", "url(#sai-hat-red)");
    this.shade.setAttribute("fill", "url(#sai-hat-shade)");
    this.body.append(this.path, this.shade);
    const brimImg = document.createElement("img");
    brimImg.src = brim;
    brimImg.alt = this.pom.alt = "";
    this.pom.src = pom;
    this.pom.className = "pom";
    this.el.append(this.body, this.pom, brimImg);
    if (spot.mirror) this.el.style.setProperty("--flip", "-1");
    this.box.appendChild(this.el);
    this.draw();
  }

  /** Reads where the hat should be; returns how far it moved since last time (screen px). */
  track(): { dx: number; dy: number } {
    if (!this.target?.isConnected) this.target = this.spot.find();
    const r = this.target?.getBoundingClientRect();
    let clip: DOMRect | undefined;
    if (this.spot.clip) clip = this.spot.clip()?.getBoundingClientRect();
    const visible = !!r && r.width > 8 && (!clip || (r.top > clip.top + 40 && r.top < clip.bottom - 20));
    if (visible !== this.shown) {
      this.shown = visible;
      this.el.style.opacity = visible ? "1" : "0";
    }
    if (clip) Object.assign(this.box.style, { left: `${clip.left}px`, top: `${clip.top}px`, width: `${clip.width}px`, height: `${clip.height}px`, overflow: "hidden", borderRadius: "20px" });
    else Object.assign(this.box.style, { left: "0", top: "0", width: "100vw", height: "100vh" });
    if (!r || r.width <= 8) return { dx: 0, dy: 0 };
    const next = this.spot.place(r);
    const before = this.at;
    this.at = next;
    const ox = clip ? clip.left : 0, oy = clip ? clip.top : 0;
    const k = next.size / 100;
    Object.assign(this.el.style, {
      width: `${(VIEW.w * k).toFixed(1)}px`,
      height: `${(VIEW.h * k).toFixed(1)}px`,
      transform: `translate(${(next.x - ox + VIEW.x * k).toFixed(1)}px,${(next.y - oy + VIEW.y * k).toFixed(1)}px) rotate(${next.tilt}deg) scaleX(var(--flip,1))`,
      transformOrigin: `${((-VIEW.x / VIEW.w) * 100).toFixed(2)}% ${((-VIEW.y / VIEW.h) * 100).toFixed(2)}%`,
    });
    if (!before || Math.abs(before.size - next.size) > 2) return { dx: 0, dy: 0 };
    return { dx: next.x - before.x, dy: next.y - before.y };
  }

  /** One physics step; `move` is how the hat moved on screen. Returns the motion left. */
  step(move: { dx: number; dy: number }, poke: { x: number; y: number; vx: number; vy: number } | null): number {
    if (!this.at) return 0;
    const k = this.at.size / 100;
    // Screen movement into the hat's own (tilted, maybe mirrored) units.
    const a = (-this.at.tilt * Math.PI) / 180;
    let sx = (move.dx * Math.cos(a) - move.dy * Math.sin(a)) / k;
    const sy = (move.dx * Math.sin(a) + move.dy * Math.cos(a)) / k;
    if (this.spot.mirror) sx = -sx;
    const cap = 14;
    const shift = { x: Math.max(-cap, Math.min(cap, sx)), y: Math.max(-cap, Math.min(cap, sy)) };
    if (poke) {
      // The mouse brushes the hat: the points near it get some of its speed.
      const r = this.el.getBoundingClientRect();
      for (let i = 2; i < this.pts.length; i++) {
        const p = this.pts[i]!;
        const ux = this.spot.mirror ? -p.x : p.x;
        const px = r.left + (ux - VIEW.x) * k, py = r.top + (p.y - VIEW.y) * k;
        const d = Math.hypot(poke.x - px, poke.y - py);
        if (d < 40 * k + 14) {
          const f = 0.35 * (1 - d / (40 * k + 14)) / k;
          p.px -= (this.spot.mirror ? -poke.vx : poke.vx) * f;
          p.py -= poke.vy * f;
        }
      }
    }
    const left = stepChain(this.pts, shift);
    this.draw();
    return left;
  }

  /** A small hop (a beat). */
  hop(strength: number) {
    for (let i = 2; i < this.pts.length; i++) this.pts[i]!.py += 1.2 * strength * (i / this.pts.length);
  }

  private draw() {
    const d = hatPath(this.pts);
    this.path.setAttribute("d", d);
    this.shade.setAttribute("d", d);
    const tip = this.pts[this.pts.length - 1]!;
    // The pom-pom box is 26 units wide, centred on the tip.
    this.pom.style.transform = `translate(${(((tip.x - 13 - VIEW.x) / VIEW.w) * 100 * (VIEW.w / 26)).toFixed(1)}%,${(((tip.y - 13 - VIEW.y) / VIEW.h) * 100 * (VIEW.h / 26)).toFixed(1)}%)`;
  }
}

export const HAT_STYLE = `
.sai-hat-box{position:fixed;pointer-events:none;z-index:2147482998}
.sai-hat{position:absolute;left:0;top:0;transition:opacity .35s;filter:drop-shadow(0 2px 2px #0006)}
.sai-hat>svg,.sai-hat>img{position:absolute;left:0;top:0;width:100%;height:100%}
.sai-hat>img.pom{width:${((26 / VIEW.w) * 100).toFixed(3)}%;height:${((26 / VIEW.h) * 100).toFixed(3)}%;will-change:transform}
html[data-sai-immersive] .sai-hat{opacity:0!important}
`;

export interface Hats { stop: () => void; hop: (strength: number) => void }

/** Puts the hats on and runs their physics; returns how to take them off and how to make them hop. */
export function hats(): Hats {
  const brim = `data:image/svg+xml,${encodeURIComponent(brimSvg())}`;
  const pom = `data:image/svg+xml,${encodeURIComponent(pomSvg())}`;
  const list = SPOTS.map((s) => new Hat(s, brim, pom));
  document.body.append(...list.map((h) => h.box));
  const mouse = { x: -999, y: -999, vx: 0, vy: 0, at: 0 };
  let frame = 0, running = false, quiet = 0, last = 0, lastHop = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - last < 15) return;
    const steps = last ? Math.min(3, Math.round((now - last) / 16.7)) || 1 : 1;
    last = now;
    const poke = now - mouse.at < 50 ? mouse : null;
    let motion = 0;
    for (const h of list) {
      const move = h.track();
      if (!h.shown) continue;
      motion += Math.abs(move.dx) + Math.abs(move.dy);
      for (let s = 0; s < steps; s++) motion += h.step(s === 0 ? move : { dx: 0, dy: 0 }, s === 0 ? poke : null);
    }
    // Still for half a second: sleep until something moves.
    quiet = motion < 0.05 ? quiet + 1 : 0;
    if (quiet > 30) { cancelAnimationFrame(frame); running = false; }
  };
  const wake = () => {
    if (running || reduced()) return;
    running = true;
    quiet = 0;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  const onMove = (e: MouseEvent) => {
    const now = performance.now();
    if (mouse.at) { mouse.vx = e.clientX - mouse.x; mouse.vy = e.clientY - mouse.y; }
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = now;
    // Only near a hat does the mouse wake the physics.
    if (!running && list.some((h) => h.shown && near(h.box.firstElementChild as HTMLElement, e.clientX, e.clientY))) wake();
  };
  const onScroll = () => wake();
  addEventListener("mousemove", onMove, { passive: true });
  addEventListener("resize", onScroll, { passive: true });
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  // Pages change and covers come and go: look every half second (cheap: two box reads).
  const look = setInterval(() => {
    for (const h of list) {
      const was = h.shown;
      const move = h.track();
      if (h.shown && (!was || move.dx || move.dy)) wake();
    }
  }, 500);
  wake();
  return {
    stop: () => {
      cancelAnimationFrame(frame);
      clearInterval(look);
      removeEventListener("mousemove", onMove);
      removeEventListener("resize", onScroll);
      document.removeEventListener("scroll", onScroll, { capture: true });
      for (const h of list) h.box.remove();
    },
    hop: (strength) => {
      const now = performance.now();
      if (strength < 0.6 || now - lastHop < 900 || reduced()) return;
      lastHop = now;
      for (const h of list) if (h.shown) h.hop(strength);
      wake();
    },
  };
}

function near(el: HTMLElement | null, x: number, y: number): boolean {
  const r = el?.getBoundingClientRect();
  return !!r && x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10;
}
