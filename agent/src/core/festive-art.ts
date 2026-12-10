// Pictures for New Year mode, drawn as SVG so they look the same on every system
// (emoji differ between Windows, macOS and Linux). No imports, no state.

/** Santa hat with fur trim, pom-pom and a holly sprig. viewBox 100 × 90. */
export const HAT_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 90">` +
  `<defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4b4b"/><stop offset=".55" stop-color="#d81f26"/><stop offset="1" stop-color="#8e0f16"/></linearGradient>` +
  `<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd8e3"/></linearGradient>` +
  `<radialGradient id="p" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c9d3df"/></radialGradient></defs>` +
  // The hat: wide at the brim, the tip flops over to the right.
  `<path d="M12 68C15 42 33 13 60 10c17-2 29 8 30 26l-9 4c-2-9-7-14-15-13-14 2-21 20-22 41z" fill="url(#r)"/>` +
  `<path d="M44 68c1-21 8-39 22-41 8-1 13 4 15 13" fill="none" stroke="#7a0b12" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>` +
  `<path d="M24 52c6-18 18-32 32-36" fill="none" stroke="#ff8a8a" stroke-width="3" stroke-linecap="round" opacity=".45"/>` +
  // Fur trim with soft bumps.
  `<rect x="4" y="60" width="66" height="20" rx="10" fill="url(#w)"/>` +
  `<g fill="#fff">${[12, 22, 32, 42, 52, 62].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 61 : 62}" r="5"/>`).join("")}</g>` +
  `<g fill="#b9c4d1" opacity=".55">${[10, 26, 40, 56].map((x) => `<circle cx="${x}" cy="76" r="2"/>`).join("")}</g>` +
  // Pom-pom.
  `<circle cx="88" cy="42" r="11" fill="url(#p)"/><circle cx="85" cy="38" r="3" fill="#fff"/>` +
  // Holly: two leaves and three berries.
  `<path d="M14 62c-6-6-14-4-16 0 4 0 6 3 6 5 3-2 6-1 10-5z" fill="#1f8a3b"/>` +
  `<path d="M14 62c3-8 12-10 16-7-4 1-5 4-4 6-3-1-7-1-12 1z" fill="#2fa64d"/>` +
  `<path d="M14 62C10 59 3 59 0 62M14 62c4-3 10-5 15-6" stroke="#145c27" stroke-width="1" fill="none"/>` +
  `<circle cx="13" cy="64" r="3.4" fill="#e0182d"/><circle cx="18" cy="66" r="3" fill="#c3101f"/><circle cx="9" cy="66.5" r="2.8" fill="#c3101f"/>` +
  `<circle cx="12" cy="63" r="1" fill="#fff" opacity=".8"/>` +
  `</svg>`;

/** One reindeer facing right, galloping. Local box 84 × 66. */
function reindeer(x: number, y: number, delay: number, rudolph: boolean): string {
  const legs = (d: string, from: number, to: number) =>
    `<path d="${d}" stroke="#6f4627" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none">` +
    `<animateTransform attributeName="transform" type="rotate" values="${from} 36 42;${to} 36 42;${from} 36 42" dur=".5s" begin="${delay}s" repeatCount="indefinite"/></path>`;
  return (
    `<g transform="translate(${x} ${y})"><g>` +
    `<animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur=".5s" begin="${delay}s" repeatCount="indefinite"/>` +
    legs("M24 44L12 52L6 50M28 46L20 58", 6, -8) +
    legs("M52 44L62 54L69 52M48 46L57 58", -8, 6) +
    `<ellipse cx="36" cy="38" rx="23" ry="11.5" fill="#9b6a3c"/>` +
    `<ellipse cx="38" cy="44" rx="15" ry="4.5" fill="#d2a776"/>` +
    `<ellipse cx="13" cy="32" rx="4" ry="3" fill="#f4ead9"/>` +
    `<path d="M49 33L60 16L68 19L59 39z" fill="#9b6a3c"/>` +
    `<ellipse cx="67" cy="15" rx="8.5" ry="6.2" fill="#a8743f"/>` +
    `<ellipse cx="74" cy="18" rx="5.5" ry="4.2" fill="#b98550"/>` +
    `<path d="M61 10L55 5L60 13z" fill="#7d5130"/>` +
    `<circle cx="67" cy="12.5" r="1.4" fill="#1b120b"/>` +
    `<path d="M64 8L59 -1M61 3L55 1M68 8L70 -2M69 3L75 0M59 -1L57 -5M70 -2L73 -6" stroke="#5c3a1e" stroke-width="2" stroke-linecap="round" fill="none"/>` +
    (rudolph
      ? `<circle cx="79" cy="17" r="6" fill="#ff2a2a" opacity=".35"><animate attributeName="r" values="5;8;5" dur="1.2s" repeatCount="indefinite"/></circle><circle cx="79" cy="17" r="3.2" fill="#ff2525"/>`
      : `<circle cx="79" cy="17" r="2.4" fill="#2a1a10"/>`) +
    // A little bell on a red collar.
    `<path d="M55 32q5 4 10-1" stroke="#c81d25" stroke-width="3" fill="none"/><circle cx="60" cy="36" r="2.3" fill="#f2c14e"/>` +
    `</g></g>`
  );
}

/** Santa in his sleigh with a sack of gifts, pulled by three reindeer (Rudolph in front). viewBox 372 × 112. */
export const SLEIGH_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -10 378 122">` +
  `<defs><linearGradient id="sb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3262d"/><stop offset="1" stop-color="#8f0d15"/></linearGradient>` +
  `<linearGradient id="sg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8862b"/><stop offset=".5" stop-color="#ffd96b"/><stop offset="1" stop-color="#c8952f"/></linearGradient></defs>` +
  // Reins from the sleigh to the reindeer.
  `<path d="M112 58C150 50 190 48 205 44M150 52C230 44 260 44 286 42" stroke="#d9b46a" stroke-width="1.4" fill="none" opacity=".9"/>` +
  reindeer(126, 36, 0, false) +
  reindeer(204, 30, 0.17, false) +
  reindeer(282, 24, 0.34, true) +
  // The sack and the gifts sticking out of it.
  `<path d="M14 52c-8-20 4-40 22-40s26 18 20 40z" fill="#7b4a2a"/><path d="M22 20c6 4 16 4 24 0" stroke="#5a341c" stroke-width="2" fill="none"/>` +
  `<rect x="20" y="22" width="14" height="13" rx="1.5" fill="#2fa64d"/><rect x="26" y="22" width="2.5" height="13" fill="#f2c14e"/>` +
  `<rect x="36" y="16" width="12" height="16" rx="1.5" fill="#2d7fd8"/><rect x="36" y="22" width="12" height="2.5" fill="#fff"/>` +
  // Santa.
  `<ellipse cx="76" cy="44" rx="17" ry="15" fill="#d81f26"/><rect x="60" y="45" width="32" height="5" fill="#1c1c1c"/><rect x="73" y="44.5" width="7" height="6" rx="1" fill="#f2c14e"/>` +
  `<path d="M90 38l14-8 3 5-13 9z" fill="#d81f26"/><circle cx="106" cy="31" r="4" fill="#fff"/>` +
  `<circle cx="80" cy="24" r="9" fill="#f5c9a6"/>` +
  `<path d="M70 25c2 12 8 17 12 17s10-5 11-16c-3 4-8 5-11 5s-9-1-12-6z" fill="#fff"/>` +
  `<circle cx="83" cy="22" r="1.3" fill="#2a1a10"/><circle cx="88" cy="25" r="2.2" fill="#f19b8a"/>` +
  `<path d="M70 21c0-12 10-17 20-12 5 3 6 9 5 12z" fill="#d81f26"/><path d="M90 9c6 0 10 4 9 9" stroke="#d81f26" stroke-width="5" stroke-linecap="round" fill="none"/>` +
  `<circle cx="99" cy="19" r="3.6" fill="#fff"/><rect x="68" y="18" width="28" height="5.5" rx="2.7" fill="#fff"/>` +
  // The sleigh itself with a golden trim and curled runners.
  `<path d="M4 48h96c8 0 12 4 12 12v8c0 10-8 18-18 18H30C12 86 2 70 4 48z" fill="url(#sb)"/>` +
  `<path d="M4 48h96c8 0 12 4 12 12" stroke="url(#sg)" stroke-width="4" fill="none" stroke-linecap="round"/>` +
  `<path d="M28 62c10 10 40 10 56 0" stroke="url(#sg)" stroke-width="2.5" fill="none"/><circle cx="56" cy="70" r="4" fill="#ffd96b"/>` +
  `<path d="M2 98h106c12 0 16-8 14-16M30 86v12M86 86v12" stroke="url(#sg)" stroke-width="4" fill="none" stroke-linecap="round"/>` +
  `<path d="M2 98c-6 0-8-6-4-9" stroke="url(#sg)" stroke-width="4" fill="none" stroke-linecap="round"/>` +
  `</svg>`;

/** A decorated Christmas tree with blinking lights, a glowing star and gifts. viewBox 110 × 140. */
export function treeSvg(): string {
  const light = (x: number, y: number, c: string, d: number) =>
    `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}"><animate attributeName="opacity" values="1;.25;1" dur="1.6s" begin="${d}s" repeatCount="indefinite"/></circle>`;
  const lights = [
    [52, 34, "#ffd23b"], [62, 40, "#ff4b4b"], [44, 44, "#3bb8ff"], [40, 62, "#ffd23b"], [56, 66, "#3bff7a"], [70, 60, "#ff7af2"],
    [32, 84, "#ff4b4b"], [48, 90, "#ffd23b"], [64, 88, "#3bb8ff"], [78, 82, "#ffd23b"], [26, 102, "#3bff7a"], [86, 100, "#ff4b4b"],
  ] as const;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 140">` +
    `<defs><linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3aa857"/><stop offset="1" stop-color="#145c2b"/></linearGradient>` +
    `<radialGradient id="g"><stop offset="0" stop-color="#fff6c2"/><stop offset=".4" stop-color="#ffd23b" stop-opacity=".7"/><stop offset="1" stop-color="#ffd23b" stop-opacity="0"/></radialGradient></defs>` +
    `<rect x="48" y="110" width="14" height="16" fill="#6b4226"/>` +
    `<path d="M55 14L80 50H68L90 80H74L100 112H10L36 80H20L42 50H30z" fill="url(#t)"/>` +
    `<path d="M55 14L30 50h12L20 80h16L10 112h45z" fill="#ffffff" opacity=".07"/>` +
    // Tinsel.
    `<path d="M38 48q18 10 34 0M28 78q28 14 54 0M18 108q38 14 74 0" stroke="#f2c14e" stroke-width="2" fill="none" opacity=".9"/>` +
    // Baubles.
    `<circle cx="50" cy="56" r="4.5" fill="#e0182d"/><circle cx="68" cy="78" r="5" fill="#2d7fd8"/><circle cx="36" cy="96" r="5" fill="#f2c14e"/><circle cx="74" cy="104" r="4.5" fill="#e0182d"/>` +
    `<g fill="#fff" opacity=".7"><circle cx="48.5" cy="54.5" r="1.3"/><circle cx="66.5" cy="76.5" r="1.4"/><circle cx="34.5" cy="94.5" r="1.4"/><circle cx="72.5" cy="102.5" r="1.3"/></g>` +
    lights.map(([x, y, c], i) => light(x, y, c, (i * 0.27) % 1.6)).join("") +
    // The star with a glow that breathes.
    `<circle cx="55" cy="12" r="16" fill="url(#g)"><animate attributeName="r" values="12;18;12" dur="2.4s" repeatCount="indefinite"/></circle>` +
    `<path d="M55 2l3 7 7.5.6-5.7 5 1.8 7.4L55 18l-6.6 4 1.8-7.4-5.7-5L52 9z" fill="#ffd23b" stroke="#c8952f" stroke-width=".8"/>` +
    // Gifts under the tree.
    `<rect x="14" y="116" width="26" height="20" rx="2" fill="#d81f26"/><rect x="25" y="116" width="4" height="20" fill="#f2c14e"/><rect x="14" y="123" width="26" height="4" fill="#f2c14e"/>` +
    `<path d="M27 116c-6-8-12-4-8 0M27 116c6-8 12-4 8 0" stroke="#f2c14e" stroke-width="2" fill="none"/>` +
    `<rect x="66" y="120" width="30" height="16" rx="2" fill="#2d7fd8"/><rect x="79" y="120" width="4" height="16" fill="#fff"/>` +
    `<rect x="46" y="126" width="18" height="10" rx="1.5" fill="#2fa64d"/><rect x="54" y="126" width="3" height="10" fill="#ff4b4b"/>` +
    `</svg>`
  );
}

/** A snowman in a scarf and top hat, waving. viewBox 70 × 90. */
export const SNOWMAN_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 90">` +
  `<defs><radialGradient id="s" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c7d3e2"/></radialGradient></defs>` +
  `<path d="M14 52L2 40" stroke="#6b4226" stroke-width="2.5" stroke-linecap="round"/>` +
  `<g><animateTransform attributeName="transform" type="rotate" values="0 54 52;-28 54 52;0 54 52" dur="1.1s" repeatCount="indefinite"/>` +
  `<path d="M54 52L68 38M64 42l5 1M64 42l-1-5" stroke="#6b4226" stroke-width="2.5" stroke-linecap="round" fill="none"/></g>` +
  `<circle cx="35" cy="70" r="19" fill="url(#s)"/><circle cx="35" cy="44" r="14" fill="url(#s)"/><circle cx="35" cy="22" r="11" fill="url(#s)"/>` +
  `<g fill="#222"><circle cx="35" cy="40" r="1.6"/><circle cx="35" cy="47" r="1.6"/><circle cx="35" cy="64" r="1.8"/><circle cx="31" cy="19" r="1.5"/><circle cx="39" cy="19" r="1.5"/></g>` +
  `<path d="M35 23l10 3-10 1z" fill="#ff8a1e"/>` +
  `<path d="M30 28q5 3 10 0" stroke="#222" stroke-width="1.2" fill="none" stroke-linecap="round"/>` +
  `<path d="M23 32q12 6 24 0v5q-12 5-24 0z" fill="#d81f26"/><path d="M41 35l4 14-6 1-2-13z" fill="#b5141c"/>` +
  `<rect x="22" y="10" width="26" height="3.5" rx="1.5" fill="#1c1c1c"/><rect x="26" y="-2" width="18" height="13" rx="1.5" fill="#1c1c1c"/><rect x="26" y="7" width="18" height="2.5" fill="#d81f26"/>` +
  `<path d="M45 8l3-3 1 4z" fill="#2fa64d"/><circle cx="47" cy="9" r="1.2" fill="#e0182d"/>` +
  `</svg>`;

/** A gift box hanging from a parachute; the lid is its own group so it can fly off. viewBox 80 × 112. */
export function giftSvg(box: string, ribbon: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 112">` +
    `<g class="chute"><path d="M4 34C4 12 22 2 40 2s36 10 36 32c-6-5-12-5-18 0-6-5-12-5-18 0-6-5-12-5-18 0-6-5-12-5-18 0z" fill="#f4f4f4"/>` +
    `<path d="M22 34C22 16 30 4 40 2 50 4 58 16 58 34c-6-5-12-5-18 0-6-5-12-5-18 0z" fill="${box}" opacity=".85"/>` +
    `<path d="M5 34L26 70M40 34v36M75 34L54 70" stroke="#ddd" stroke-width="1"/></g>` +
    `<g class="lid"><rect x="22" y="66" width="36" height="9" rx="2" fill="${box}"/><rect x="37" y="66" width="6" height="9" fill="${ribbon}"/>` +
    `<path d="M40 66c-10-12-20-6-12 0M40 66c10-12 20-6 12 0" stroke="${ribbon}" stroke-width="3" fill="none"/></g>` +
    `<rect x="24" y="75" width="32" height="30" rx="2" fill="${box}"/><rect x="37" y="75" width="6" height="30" fill="${ribbon}"/>` +
    `<rect x="24" y="75" width="32" height="5" fill="#000" opacity=".15"/>` +
    `</svg>`
  );
}

// ---- The garland: fir branches along swags, with bulbs, baubles and bows ----

/** A point on the swag from (x0, y0) to (x1, y0) that sags by `sag` in the middle; t in 0…1. */
function swag(x0: number, x1: number, y0: number, sag: number, t: number): [number, number] {
  return [x0 + (x1 - x0) * t, y0 + 4 * sag * t * (1 - t)];
}

/** Pseudo-random numbers that repeat for the same width, so the garland does not change on every resize. */
function random(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface GarlandPlan {
  svg: string;
  /** Where the bulbs are, for the halos drawn over the picture. */
  bulbs: { x: number; y: number; color: string }[];
}

/** The whole garland for a window this wide. */
export function garland(width: number): GarlandPlan {
  const span = 170, sag = 11, top = 3;
  const n = Math.ceil(width / span) + 1;
  const rnd = random(width);
  const greens = ["#14472a", "#1d5e35", "#277a43", "#3a9554"];
  const needles: string[][] = greens.map(() => []);
  const extras: string[] = [];
  const bulbs: GarlandPlan["bulbs"] = [];
  const bulbColors = ["#ff3b3b", "#ffd23b", "#3bff7a", "#3bb8ff", "#ff7af2"];
  const baubles = ["#e0182d", "#f2c14e", "#2d7fd8", "#c8c8d8"];
  for (let i = 0; i < n; i++) {
    const x0 = i * span, x1 = x0 + span;
    // Needles: short strokes in every direction along the swag, darker ones first.
    for (let t = 0; t <= 1; t += 1 / 60) {
      const [x, y] = swag(x0, x1, top, sag, t);
      for (let k = 0; k < 5; k++) {
        const a = rnd() * Math.PI * 2, len = 5 + rnd() * 6;
        const g = Math.floor(rnd() * greens.length);
        needles[g]!.push(`M${(x + (rnd() - 0.5) * 4).toFixed(1)} ${(y + (rnd() - 0.5) * 4).toFixed(1)}l${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len * 0.75).toFixed(1)}`);
      }
    }
    // Bulbs hang just under the branches.
    for (let b = 1; b <= 4; b++) {
      const [x, y] = swag(x0, x1, top, sag, b / 5);
      const color = bulbColors[(i * 4 + b) % bulbColors.length]!;
      bulbs.push({ x, y: y + 8, color });
      extras.push(
        `<rect x="${(x - 2.5).toFixed(1)}" y="${(y + 2).toFixed(1)}" width="5" height="4" rx="1" fill="#2b2b2b"/>` +
          `<ellipse cx="${x.toFixed(1)}" cy="${(y + 10).toFixed(1)}" rx="4" ry="5.5" fill="${color}"/>` +
          `<ellipse cx="${(x - 1.3).toFixed(1)}" cy="${(y + 8.5).toFixed(1)}" rx="1.2" ry="2" fill="#fff" opacity=".7"/>`,
      );
    }
    // A small bauble at the lowest point of every other swag (more would hang over the search field).
    if (i % 2 === 0) {
      const [bx, by] = swag(x0, x1, top, sag, 0.5);
      const c = baubles[(i / 2) % baubles.length]!;
      extras.push(
        `<path d="M${bx} ${by}v5" stroke="#c8952f" stroke-width="1"/><rect x="${bx - 2}" y="${by + 4}" width="4" height="3" rx="1" fill="#c8952f"/>` +
          `<circle cx="${bx}" cy="${by + 13}" r="6.5" fill="${c}"/><circle cx="${bx}" cy="${by + 13}" r="6.5" fill="url(#sai-bshade)"/>` +
          `<ellipse cx="${bx - 2}" cy="${by + 10.5}" rx="1.8" ry="2.6" fill="#fff" opacity=".55"/>`,
      );
    }
    // A golden bow where two swags meet.
    extras.push(
      `<g transform="translate(${x0} ${top + 1})"><path d="M0 0c-9-8-15-2-11 3 3 3 8 1 11-3zM0 0c9-8 15-2 11 3-3 3-8 1-11-3z" fill="#e8b84a" stroke="#a67a22" stroke-width=".8"/>` +
        `<path d="M0 0l-5 14M0 0l5 14" stroke="#e8b84a" stroke-width="3" stroke-linecap="round"/><circle r="3" fill="#c8952f"/></g>`,
    );
  }
  const total = n * span;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="56" viewBox="0 0 ${total} 56">` +
    `<defs><radialGradient id="sai-bshade" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>` +
    `<g stroke-linecap="round" stroke-width="1.6" fill="none">${needles.map((d, g) => `<path d="${d.join("")}" stroke="${greens[g]}"/>`).join("")}</g>` +
    extras.join("") +
    `</svg>`;
  return { svg, bulbs };
}

// ---- Predictions inside the gifts ----

export const PREDICTIONS: Record<string, string[]> = {
  en: [
    "In the new year your playlists will finally have no duplicates.",
    "A song you skip today will become your favourite.",
    "You will find the perfect song for every mood.",
    "Your next Daily Mix will be suspiciously good.",
    "Someone will ask for your playlist. Say yes.",
    "Big things are coming. Turn the volume up.",
    "You will discover an artist before everyone else.",
    "Less lag, more bangers.",
  ],
  uk: [
    "У новому році в твоїх плейлистах нарешті не буде дублікатів.",
    "Пісня, яку ти сьогодні пропустиш, стане твоєю улюбленою.",
    "Ти знайдеш ідеальну пісню під кожен настрій.",
    "Твій наступний Daily Mix буде підозріло хорошим.",
    "Хтось попросить твій плейлист. Погоджуйся.",
    "Попереду великі справи. Зроби гучніше.",
    "Ти відкриєш виконавця раніше за всіх.",
    "Менше лагів, більше бенгерів.",
  ],
  ru: [
    "В новом году в твоих плейлистах наконец не будет дубликатов.",
    "Песня, которую ты сегодня пропустишь, станет твоей любимой.",
    "Ты найдёшь идеальную песню под любое настроение.",
    "Твой следующий Daily Mix будет подозрительно хорош.",
    "Кто-то попросит твой плейлист. Соглашайся.",
    "Впереди большие дела. Сделай погромче.",
    "Ты откроешь исполнителя раньше всех.",
    "Меньше лагов, больше бэнгеров.",
  ],
  de: [
    "Im neuen Jahr haben deine Playlists endlich keine Duplikate mehr.",
    "Ein Song, den du heute überspringst, wird dein Lieblingssong.",
    "Du findest den perfekten Song für jede Stimmung.",
    "Dein nächster Daily Mix wird verdächtig gut.",
    "Jemand wird nach deiner Playlist fragen. Sag ja.",
    "Große Dinge kommen. Dreh lauter.",
    "Du entdeckst einen Künstler vor allen anderen.",
    "Weniger Ruckeln, mehr Banger.",
  ],
};
