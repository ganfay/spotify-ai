// Pictures for New Year mode, drawn as SVG so they look the same on every system
// (emoji differ between Windows, macOS and Linux). No imports, no state.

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


// ---- Warm lights: a fir garland on a dark wire, hung in uneven swags, with small glass bulbs ----

/** Pseudo-random numbers that repeat for the same seed, so the pictures do not change on every resize. */
function random(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface Bulb {
  /** Where the bulb hangs from the garland (the pivot it swings around). */
  x: number;
  y: number;
  /** Its resting tilt in degrees, its size and which warm glass it has (index into BULB_GLASS). */
  tilt: number;
  scale: number;
  glass: number;
  /** Length of its lead below the garland, px. */
  lead: number;
  /** Middle of the glass at rest, for the halo and the twinkle. */
  gx: number;
  gy: number;
}

export interface LightsPlan {
  /** The wire with the fir garland around it (the bulbs are separate, so they can swing). */
  svg: string;
  /** Soft halos around the bulbs and their warm reflection on the top bar (one picture, so it can pulse as a whole). */
  glow: string;
  bulbs: Bulb[];
}

/** Glass colours, all warm: [the hot middle, the edge of the glass]. From warm white to amber. */
const BULB_GLASS: [string, string][] = [
  ["#fff3d8", "#ffc066"],
  ["#ffeac0", "#ffad45"],
  ["#ffe3ab", "#f7992f"],
  ["#fff0cf", "#ffbb5c"],
  ["#ffe7b5", "#ffa63d"],
];
export const BULB_KINDS = BULB_GLASS.length;

/** One bulb hanging from (11, 0) in a 22 × 24 box: a lead, a socket, a pointed glass, a reflection. */
export function bulbSvg(glass: number, lead: number): string {
  const [hot, edge] = BULB_GLASS[glass % BULB_GLASS.length]!;
  const l = lead.toFixed(1);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="${(24 + lead).toFixed(1)}" viewBox="-11 0 22 ${(24 + lead).toFixed(1)}">` +
    `<defs><radialGradient id="b" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fffcf0"/><stop offset=".35" stop-color="${hot}"/><stop offset="1" stop-color="${edge}"/></radialGradient></defs>` +
    `<path d="M0 0V${l}" stroke="#1d2418" stroke-width="1"/>` +
    `<g transform="translate(0 ${l})">` +
    `<rect x="-2.2" y="0" width="4.4" height="4.6" rx="1" fill="#24301f"/><rect x="-2.2" y="1.6" width="4.4" height=".8" fill="#3c4a33"/>` +
    `<path d="M-2.6 4.4C-4.4 7.2-4.3 10.6-2.4 12.8-1.4 14 -.6 14.8 0 15.4.6 14.8 1.4 14 2.4 12.8 4.3 10.6 4.4 7.2 2.6 4.4Z" fill="url(#b)"/>` +
    `<path d="M-1.9 6.2C-2.7 7.8-2.6 9.6-1.9 10.8" stroke="#fff" stroke-width=".8" stroke-linecap="round" fill="none" opacity=".45"/>` +
    `</g></svg>`
  );
}

/** Fir greens, dark to light; the light ones are rare tips. */
const NEEDLES = ["#14281b", "#1c3523", "#24432c", "#2e5236", "#3d6644"];

/**
 * A fir garland along the top: a dark wire in swags of uneven length and depth, wrapped in
 * fir needles (short strokes in five greens, the lighter ones on top where the light falls),
 * dusted with a little snow on its upper side. Bulbs hang below it at uneven gaps, each its
 * own size, lead and tilt.
 *
 * `end` (less than the width) ends the garland there on a small red bow, tied up at the top:
 * on Windows the window's own buttons sit in the corner, and nothing should hang under them.
 */
export function warmLights(width: number, end = width): LightsPlan {
  const rnd = random(width);
  const tied = end < width;
  const f = (v: number) => v.toFixed(1);
  const bulbs: Bulb[] = [];
  const paths = NEEDLES.map(() => "");
  let wire = "", snow = "", halos = "", glints = "";

  let x0 = -30 - rnd() * 40;
  while (x0 < (tied ? end - 1 : width + 20)) {
    let span = 200 + rnd() * 230;
    let sag = 4 + rnd() * 7;
    let top = -1 + rnd() * 2;
    // The last swag reaches the bow exactly (a short leftover joins it rather than dangling).
    if (tied && end - (x0 + span) < 140) {
      span = end - x0;
      sag = Math.min(sag, span / 30);
      top = 0;
    }
    const x1 = x0 + span;
    const at = (t: number): [number, number] => [x0 + span * t, top + 4 * sag * t * (1 - t)];
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) pts.push(at(i / 40));
    wire += `<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}"/>`;

    // Needles: every ~1.4 px along the swag a few short strokes, leaning back along the rope.
    const n = Math.round(span / 1.4);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const [x, y] = at(t);
      const slope = Math.atan((4 * sag * (1 - 2 * t)) / span);
      for (let k = 0; k < 3; k++) {
        // A needle sticks out above or below the rope, to the left or right, then follows the rope's slope.
        const up = rnd() < 0.5, dir = rnd() < 0.5 ? 1 : -1;
        const a = 0.45 + rnd() * 0.9, len = 3.5 + rnd() * 4.5;
        const lx = Math.cos(a) * len * dir, ly = Math.sin(a) * len * (up ? -1 : 1);
        const vx = lx * Math.cos(slope) - ly * Math.sin(slope), vy = lx * Math.sin(slope) + ly * Math.cos(slope);
        const sx = x + (rnd() - 0.5) * 2, sy = y + (rnd() - 0.5) * 2.5;
        // Lighter needles mostly on top, darker underneath.
        const shade = Math.min(NEEDLES.length - 1, Math.max(0, Math.floor(rnd() * 3.2 + (up ? 1.4 : 0))));
        paths[shade] += `M${f(sx)} ${f(sy)}l${f(vx)} ${f(vy)}`;
      }
      // A little snow lying on top.
      if (rnd() < 0.09) snow += `<circle cx="${f(x + (rnd() - 0.5) * 3)}" cy="${f(y - 2.5 - rnd() * 1.5)}" r="${f(0.7 + rnd() * 1.1)}"/>`;
    }

    // Bulbs: uneven gaps along the swag, now and then two close together.
    let t = (8 + rnd() * 10) / span;
    while (t < 1 - 6 / span) {
      const [x, y] = at(t);
      if (x > -8 && x < (tied ? end - 14 : width + 8)) {
        const slope = Math.atan((4 * sag * (1 - 2 * t)) / span) * 57.3;
        const tilt = -slope * 0.5 + (rnd() - 0.5) * 26;
        const scale = 0.82 + rnd() * 0.36;
        const lead = 1.5 + rnd() * 3.5;
        const a = (tilt * Math.PI) / 180, d = (lead + 9.5) * scale;
        const gx = x - Math.sin(a) * d, gy = y + 2 + Math.cos(a) * d;
        bulbs.push({ x, y: y + 2, tilt, scale, glass: Math.floor(rnd() * BULB_KINDS), lead, gx, gy });
        const bright = 0.75 + rnd() * 0.25;
        halos += `<circle cx="${f(gx)}" cy="${f(gy)}" r="${f(15 + 8 * bright)}" fill="url(#h)" opacity="${bright.toFixed(2)}"/>`;
        glints += `<ellipse cx="${f(gx)}" cy="${f(gy + 16 + rnd() * 4)}" rx="${f(22 + rnd() * 10)}" ry="${f(9 + rnd() * 4)}" fill="url(#r)"/>`;
      }
      t += (rnd() < 0.15 ? 9 + rnd() * 4 : 14 + rnd() * 12) / span;
    }
    x0 = x1;
  }

  // Tied up before the window's buttons: the warm light still runs on to the window's edge,
  // as if the last bulbs shone that far, so the corner under the buttons is not left dark.
  if (tied && bulbs.length) {
    const tail = bulbs.slice(-6);
    const gy = tail.reduce((a, b) => a + b.gy, 0) / tail.length;
    for (let x = end - 4; x < width + 30; x += 18 + rnd() * 8) {
      const bright = 0.75 + rnd() * 0.25;
      const y = gy + (rnd() - 0.5) * 6;
      halos += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(15 + 8 * bright)}" fill="url(#h)" opacity="${(bright * 0.8).toFixed(2)}"/>`;
      glints += `<ellipse cx="${f(x)}" cy="${f(y + 16 + rnd() * 4)}" rx="${f(22 + rnd() * 10)}" ry="${f(9 + rnd() * 4)}" fill="url(#r)"/>`;
    }
  }

  const total = Math.ceil(width + 40);
  const head = (h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${h}" viewBox="0 0 ${total} ${h}">`;
  const svg =
    head(40) +
    `<defs><filter id="d" x="-5%" y="-50%" width="110%" height="200%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-color="#000" flood-opacity=".55"/></filter></defs>` +
    `<g filter="url(#d)">` +
    `<g fill="none" stroke="#1d2418" stroke-width="1.4" stroke-linecap="round">${wire}</g>` +
    paths.map((d, i) => `<path d="${d}" stroke="${NEEDLES[i]}" stroke-width="${i < 2 ? 1.25 : 1}" stroke-linecap="round" fill="none"/>`).join("") +
    `<g fill="#f4f8ff" opacity=".85">${snow}</g>` +
    (tied ? bow(end) : "") +
    `</g></svg>`;
  const glow =
    head(72) +
    `<defs><radialGradient id="h"><stop offset="0" stop-color="#ffd590" stop-opacity=".9"/><stop offset=".3" stop-color="#ffb35c" stop-opacity=".32"/><stop offset="1" stop-color="#ffaa55" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="r"><stop offset="0" stop-color="#ffc47e" stop-opacity=".13"/><stop offset="1" stop-color="#ffc47e" stop-opacity="0"/></radialGradient></defs>` +
    glints + halos + `</svg>`;
  return { svg, glow, bulbs };
}

/** A small red velvet bow where the garland is tied up, with two short tails. */
function bow(x: number): string {
  const f = (v: number) => (x + v).toFixed(1);
  return (
    `<g stroke-linejoin="round">` +
    `<path d="M${f(-1)} 6L${f(-5)} 17L${f(-2)} 15.5L${f(-1)} 18.5L${f(1)} 7Z" fill="#9e1f2a"/>` +
    `<path d="M${f(1)} 6L${f(5)} 16L${f(2)} 14.8L${f(1.5)} 17.8L${f(-0.5)} 7Z" fill="#b8262f"/>` +
    `<path d="M${f(0)} 5.5C${f(-4)} 1 ${f(-10)} 1.5 ${f(-10)} 5.5S${f(-4)} 9.5 ${f(0)} 5.5Z" fill="#c9303a"/>` +
    `<path d="M${f(0)} 5.5C${f(4)} 1 ${f(10)} 1.5 ${f(10)} 5.5S${f(4)} 9.5 ${f(0)} 5.5Z" fill="#b8262f"/>` +
    `<path d="M${f(-8)} 4.2C${f(-6)} 3 ${f(-3.5)} 3.4 ${f(-1.5)} 5" stroke="#ff8a8f" stroke-width=".7" fill="none" opacity=".6"/>` +
    `<ellipse cx="${f(0)}" cy="5.6" rx="2.3" ry="2.1" fill="#8f1a24"/>` +
    `</g>`
  );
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
