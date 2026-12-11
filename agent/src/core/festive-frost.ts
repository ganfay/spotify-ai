// Hoarfrost on the glass panels: ice ferns that grow in from the edges and corners, a milky
// haze where the ice is thick, a fine grain of rime along the rim, and a few glints that
// twinkle. Like on a real window, the ice is heaviest at the bottom corners and lighter at
// the top. Everything is drawn once per panel size into a canvas (it costs nothing per
// frame); only the glints are animated, by CSS. No imports from the app.

/** Pseudo-random numbers that repeat for the same seed, so the ice does not change on every redraw. */
function random(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface FrostPlan {
  /** Where the glints sit, in panel px. */
  glints: { x: number; y: number }[];
}

/** One corner of a panel: where it is, which way is inwards, how far the ice reaches. */
interface Corner { x: number; y: number; ix: number; iy: number; reach: number }

const ICE = (a: number) => `rgba(236,244,255,${a.toFixed(3)})`;

/**
 * Draws the frost for a panel of w × h (CSS px). Two pictures, both already scaled to CSS px:
 * `mask` says where the glass is frozen (white = fully, soft and blurred: it shapes the
 * matte, milky glass); `ctx` gets the fine crystal lines, shown faintly on top for detail.
 * Returns where the glints go. The same size gives the same ice.
 */
export function drawFrost(ctx: CanvasRenderingContext2D, mask: CanvasRenderingContext2D, w: number, h: number, seed: number): FrostPlan {
  const rnd = random(seed * 7919 + Math.round(w) * 31 + Math.round(h));
  const short = Math.min(w, h);
  const big = Math.max(60, Math.min(190, short * 0.24));
  const corners: Corner[] = [
    { x: 0, y: h, ix: 1, iy: -1, reach: big },
    { x: w, y: h, ix: -1, iy: -1, reach: big * 0.9 },
    { x: 0, y: 0, ix: 1, iy: 1, reach: big * 0.45 },
    { x: w, y: 0, ix: -1, iy: 1, reach: big * 0.4 },
  ];
  const glints: FrostPlan["glints"] = [];

  // 1. Where the glass is frozen solid: thick in the corners, fading out quickly.
  for (const c of corners) {
    const k = c.reach / big;
    const g = mask.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.reach * 0.95);
    g.addColorStop(0, ICE(0.95 * k));
    g.addColorStop(0.35, ICE(0.55 * k));
    g.addColorStop(0.7, ICE(0.12 * k));
    g.addColorStop(1, ICE(0));
    mask.fillStyle = g;
    mask.fillRect(0, 0, w, h);
  }
  // Along the bottom the ice is a thin frozen band; along the sides and the top, a fainter one.
  const band = (x0: number, y0: number, x1: number, y1: number, a: number) => {
    const g = mask.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, ICE(a));
    g.addColorStop(1, ICE(0));
    mask.fillStyle = g;
    mask.fillRect(0, 0, w, h);
  };
  band(0, h, 0, h - 22, 0.6);
  band(0, 0, 0, 10, 0.3);
  band(0, 0, 10, 0, 0.3);
  band(w, 0, w - 10, 0, 0.3);

  // 2. The ferns, drawn into their own layer first so it can get a soft glow underneath.
  const layer = document.createElement("canvas");
  const sc = ctx.getTransform().a || 1;
  layer.width = Math.ceil(w * sc);
  layer.height = Math.ceil(h * sc);
  const fx = layer.getContext("2d")!;
  fx.scale(sc, sc);
  fx.lineCap = "round";

  /**
   * One ice dendrite, like the ferns on a frozen window: a stem that bends a little as it
   * grows; along it, pairs of side branches at about 60° (ice grows in hexagons), longer near
   * the base and shorter towards the tip; the same again on every branch, three levels deep,
   * so it looks feathery. Now and then a stem forks. Each level is thinner and fainter.
   */
  const fern = (x: number, y: number, ang: number, len: number, depth: number) => {
    const stepLen = depth === 0 ? 2.4 : 1.6;
    const steps = Math.max(2, Math.round(len / stepLen));
    const bend = (rnd() - 0.5) * (depth === 0 ? 0.03 : 0.05);
    const width = [0.85, 0.6, 0.45, 0.35][depth]!;
    const alpha = [0.42, 0.34, 0.27, 0.2][depth]!;
    // Where the side branches come out: every few steps, a little uneven.
    const every = depth === 0 ? 3 : 2;
    fx.beginPath();
    fx.moveTo(x, y);
    const kids: [number, number, number, number][] = [];
    const forks: [number, number, number, number][] = [];
    let forked = depth > 0;
    for (let i = 1; i <= steps; i++) {
      ang += bend + (rnd() - 0.5) * 0.06;
      x += Math.cos(ang) * stepLen;
      y += Math.sin(ang) * stepLen;
      fx.lineTo(x, y);
      const left = 1 - i / steps;
      if (depth < 3 && i % every === 0 && left > 0.08) {
        const kidLen = len * [0.36, 0.42, 0.5][depth]! * left * (0.6 + rnd() * 0.55);
        const spread = Math.PI / 3 + (rnd() - 0.5) * 0.2;
        // Usually a pair, sometimes only one side.
        if (kidLen > 2) {
          if (rnd() < 0.9) kids.push([x, y, ang + spread, kidLen]);
          if (rnd() < 0.9) kids.push([x, y, ang - spread, kidLen * (0.8 + rnd() * 0.4)]);
        }
      }
      // A stem may split in two about halfway.
      if (!forked && i > steps * 0.45 && rnd() < 0.04) {
        forked = true;
        forks.push([x, y, ang + (rnd() < 0.5 ? 1 : -1) * (0.35 + rnd() * 0.25), len * left * 0.85]);
      }
    }
    fx.strokeStyle = ICE(alpha);
    fx.lineWidth = width;
    fx.stroke();
    if (depth === 0 && len > 30 && rnd() < 0.5) glints.push({ x, y });
    for (const [kx, ky, ka, kl] of kids) fern(kx, ky, ka, kl, depth + 1);
    for (const [kx, ky, ka, kl] of forks) fern(kx, ky, ka, kl, depth);
  };

  for (const c of corners) {
    // Seeds along the two edges that meet in this corner: many and long close to the
    // corner, fewer and shorter further away.
    const seeds = Math.round(c.reach / 7);
    for (let i = 0; i < seeds; i++) {
      const along = rnd() ** 1.6 * c.reach * 1.25;
      const onBottom = rnd() < 0.5;
      const sx = onBottom ? c.x + c.ix * along : c.x;
      const sy = onBottom ? c.y : c.y + c.iy * along;
      // Grow inwards, leaning towards the middle of the corner.
      const inward = onBottom ? Math.atan2(c.iy, 0) : Math.atan2(0, c.ix);
      const diagonal = Math.atan2(c.iy, c.ix);
      let d = diagonal - inward;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const ang = inward + d * (0.35 + rnd() * 0.4) + (rnd() - 0.5) * 0.5;
      const len = c.reach * (1 - along / (c.reach * 1.3)) * (0.35 + rnd() * 0.75);
      if (len > 6) fern(sx, sy, ang, len, 0);
    }
  }
  // Small ferns here and there along the bottom edge, where the ice starts first.
  for (let x = big * 0.8; x < w - big * 0.8; x += 26 + rnd() * 50) fern(x, h, -Math.PI / 2 + (rnd() - 0.5) * 0.9, 8 + rnd() * 22, 1);

  // 3. Fine rime: tiny frozen grains where the ice is, thinning out away from it.
  const grains = Math.round((w + h) * 1.4);
  for (let i = 0; i < grains; i++) {
    const c = corners[Math.floor(rnd() * corners.length)]!;
    const r = c.reach * 1.1 * rnd() ** 1.8;
    const a = rnd() * Math.PI * 0.5;
    const gx = c.x + c.ix * Math.cos(a) * r, gy = c.y + c.iy * Math.sin(a) * r;
    fx.fillStyle = ICE((0.12 + rnd() * 0.4) * (1 - r / (c.reach * 1.1)));
    const s = 0.4 + rnd() * 0.9;
    fx.fillRect(gx, gy, s, s);
  }

  // The ferns also freeze the glass: blurred into the mask (twice, so the frozen streaks are
  // solid in the middle and soft at the edges), and as fine lines on top, softened a little.
  const ms = mask.getTransform().a || 1;
  mask.save();
  mask.setTransform(1, 0, 0, 1, 0, 0);
  mask.filter = `blur(${(2.5 * ms).toFixed(1)}px)`;
  mask.drawImage(layer, 0, 0, mask.canvas.width, mask.canvas.height);
  mask.drawImage(layer, 0, 0, mask.canvas.width, mask.canvas.height);
  mask.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${(0.6 * sc).toFixed(1)}px)`;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();

  // Not too many glints, and spread out.
  const picked: FrostPlan["glints"] = [];
  for (const g of glints.sort(() => rnd() - 0.5)) {
    if (picked.length >= 4) break;
    if (picked.every((p) => Math.hypot(p.x - g.x, p.y - g.y) > 40)) picked.push(g);
  }
  return { glints: picked };
}

export const FROST_STYLE = `
#sai-festive-frost{position:fixed;inset:0;pointer-events:none;z-index:2147482996;transition:opacity .6s}
#sai-festive-frost>div{position:absolute;overflow:hidden}
#sai-festive-frost canvas,#sai-festive-frost b{position:absolute;left:0;top:0;width:100%;height:100%}
#sai-festive-frost b{-webkit-backdrop-filter:blur(9px) brightness(1.3) saturate(.6);backdrop-filter:blur(9px) brightness(1.3) saturate(.6);background:#e4eeff30;-webkit-mask:var(--ice) 0 0/100% 100% no-repeat;mask:var(--ice) 0 0/100% 100% no-repeat}
#sai-festive-frost canvas{opacity:.38}
#sai-festive-frost i{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;opacity:0;animation:sai-glint var(--t,7s) ease-in-out infinite;animation-delay:var(--d,0s)}
#sai-festive-frost i::before,#sai-festive-frost i::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:1px;margin:-.5px 0 0 -6px;background:linear-gradient(90deg,transparent,#fff,transparent);border-radius:1px}
#sai-festive-frost i::after{transform:rotate(90deg)}
#sai-festive-frost i{background:radial-gradient(circle,#fff 0,#e6f2ff99 18%,transparent 45%)}
@keyframes sai-glint{0%,82%,100%{opacity:0;transform:scale(.4) rotate(0deg)}89%{opacity:.75;transform:scale(1) rotate(45deg)}}
html[data-sai-immersive] #sai-festive-frost{opacity:0!important}
@media (prefers-reduced-motion: reduce){#sai-festive-frost i{animation:none}}
`;

const PANELS = [".Root__nav-bar", ".Root__main-view", ".Root__right-sidebar"];

/** Puts frost on the glass panels and keeps it on them as they move and change size. */
export function frost(): () => void {
  const root = document.createElement("div");
  root.id = "sai-festive-frost";
  const scale = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
  const panes = PANELS.map((_, i) => {
    const box = root.appendChild(document.createElement("div"));
    // The frozen glass (a blur of what is behind it, through the mask), then the crystal lines.
    const ice = box.appendChild(document.createElement("b"));
    const canvas = box.appendChild(document.createElement("canvas"));
    return { box, ice, canvas, w: 0, h: 0, seed: i + 1, pending: 0, url: "" };
  });
  const redraw = (p: (typeof panes)[number]) => {
    p.canvas.width = Math.ceil(p.w * scale);
    p.canvas.height = Math.ceil(p.h * scale);
    const ctx = p.canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    // The mask is soft anyway: half the resolution is plenty.
    const m = document.createElement("canvas");
    m.width = Math.ceil(p.w / 2);
    m.height = Math.ceil(p.h / 2);
    const mctx = m.getContext("2d")!;
    mctx.scale(0.5, 0.5);
    const plan = drawFrost(ctx, mctx, p.w, p.h, p.seed);
    m.toBlob((blob) => {
      if (!blob) return;
      if (p.url) URL.revokeObjectURL(p.url);
      p.url = URL.createObjectURL(blob);
      p.ice.style.setProperty("--ice", `url("${p.url}")`);
    });
    p.box.querySelectorAll("i").forEach((el) => el.remove());
    plan.glints.forEach((g, i) => {
      const el = document.createElement("i");
      const t = 6 + ((i * 2.7) % 5);
      el.style.cssText = `left:${g.x.toFixed(1)}px;top:${g.y.toFixed(1)}px;--t:${t.toFixed(1)}s;--d:${-((i * 3.3) % t).toFixed(2)}s`;
      p.box.appendChild(el);
    });
  };
  const fit = () => {
    PANELS.forEach((sel, i) => {
      const p = panes[i]!;
      const el = document.querySelector(sel);
      const r = el?.getBoundingClientRect();
      if (!el || !r || r.width < 80 || r.height < 80) { p.box.style.display = "none"; return; }
      Object.assign(p.box.style, { display: "", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: getComputedStyle(el).borderRadius });
      // A new size: draw the ice again, once the panel has stopped changing (dragging the library edge).
      if (Math.abs(r.width - p.w) > 6 || Math.abs(r.height - p.h) > 6) {
        clearTimeout(p.pending);
        const first = !p.w;
        p.w = r.width;
        p.h = r.height;
        if (first) redraw(p);
        else p.pending = window.setTimeout(() => redraw(p), 350);
      }
    });
  };
  document.body.appendChild(root);
  fit();
  const timer = setInterval(fit, 800);
  addEventListener("resize", fit, { passive: true });
  return () => {
    clearInterval(timer);
    removeEventListener("resize", fit);
    for (const p of panes) { clearTimeout(p.pending); if (p.url) URL.revokeObjectURL(p.url); }
    root.remove();
  };
}
