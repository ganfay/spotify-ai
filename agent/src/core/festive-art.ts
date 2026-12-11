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


// ---- Warm lights: a thin wire along the top of the window with small warm bulbs ----

/** A point on the swag from (x0, y0) to (x1, y0) that sags by `sag` in the middle; t in 0…1. */
function swag(x0: number, x1: number, y0: number, sag: number, t: number): [number, number] {
  return [x0 + (x1 - x0) * t, y0 + 4 * sag * t * (1 - t)];
}

/** Pseudo-random numbers that repeat for the same seed, so the pictures do not change on every resize. */
function random(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface LightsPlan {
  /** The wire and the bulbs. */
  svg: string;
  /** Soft halos around the bulbs and their warm reflection on the top bar (one picture, so it can pulse as a whole). */
  glow: string;
  /** Where the bulbs are. */
  bulbs: { x: number; y: number }[];
}

const WARM = ["#ffd9a0", "#ffc879", "#ffe6c4", "#ffb86b"];

/** The lights for a window this wide. */
export function warmLights(width: number): LightsPlan {
  const span = 240, sag = 9, top = 2, per = 6;
  const n = Math.ceil(width / span) + 1;
  const total = n * span;
  const rnd = random(width);
  let wire = "";
  const bulbs: LightsPlan["bulbs"] = [];
  let lamps = "", halos = "", glints = "";
  for (let i = 0; i < n; i++) {
    const x0 = i * span, x1 = x0 + span;
    const [mx, my] = swag(x0, x1, top, sag, 0.5);
    wire += `M${x0} ${top}Q${mx} ${(my * 2 - top).toFixed(1)} ${x1} ${top}`;
    for (let b = 0; b < per; b++) {
      const [x, y] = swag(x0, x1, top, sag, (b + 0.5) / per);
      const by = y + 4;
      const c = WARM[Math.floor(rnd() * WARM.length)]!;
      bulbs.push({ x, y: by });
      lamps += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}v2" stroke="#1d1a17" stroke-width="1.2"/>` +
        `<circle cx="${x.toFixed(1)}" cy="${by.toFixed(1)}" r="2" fill="${c}"/><circle cx="${(x - 0.6).toFixed(1)}" cy="${(by - 0.6).toFixed(1)}" r=".7" fill="#fff" opacity=".85"/>`;
      halos += `<circle cx="${x.toFixed(1)}" cy="${by.toFixed(1)}" r="11" fill="url(#h)"/>`;
      // The light falls on the top bar a little below the bulb.
      glints += `<ellipse cx="${x.toFixed(1)}" cy="${(by + 22).toFixed(1)}" rx="26" ry="12" fill="url(#r)"/>`;
    }
  }
  const head = (h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${h}" viewBox="0 0 ${total} ${h}">`;
  const svg = head(24) + `<path d="${wire}" stroke="#14110e" stroke-opacity=".85" stroke-width="1" fill="none"/>` + lamps + `</svg>`;
  const glow =
    head(64) +
    `<defs><radialGradient id="h"><stop offset="0" stop-color="#ffd59a" stop-opacity=".75"/><stop offset=".35" stop-color="#ffbf73" stop-opacity=".28"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="r"><stop offset="0" stop-color="#ffc47e" stop-opacity=".11"/><stop offset="1" stop-color="#ffc47e" stop-opacity="0"/></radialGradient></defs>` +
    glints + halos + `</svg>`;
  return { svg, glow, bulbs };
}

// ---- Frost: ice crystals growing from a corner of the window ----

/** Frost for the top-left corner (the others are mirrored copies). size × size. */
export function frostSvg(size: number): string {
  const rnd = random(size * 7 + 3);
  let d = "";
  // A fern of ice: a stem with side branches at 60°, and smaller branches on those.
  const fern = (x: number, y: number, a: number, len: number, depth: number) => {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    d += `M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
    if (depth <= 0 || len < 5) return;
    const steps = 3 + Math.floor(rnd() * 3);
    for (let k = 1; k <= steps; k++) {
      const t = k / (steps + 1);
      const px = x + (x2 - x) * t, py = y + (y2 - y) * t;
      const side = len * (0.42 - t * 0.25);
      fern(px, py, a - 1.05 + (rnd() - 0.5) * 0.2, side, depth - 1);
      fern(px, py, a + 1.05 + (rnd() - 0.5) * 0.2, side, depth - 1);
    }
  };
  // Ferns grow inwards from the two edges and from the corner itself.
  for (let i = 0; i < 9; i++) {
    const along = rnd() * size * 0.75;
    const len = size * (0.12 + rnd() * 0.18) * (1 - along / size);
    if (i % 3 === 0) fern(0, 0, Math.PI / 4 + (rnd() - 0.5) * 0.9, size * (0.18 + rnd() * 0.16), 2);
    else if (i % 3 === 1) fern(along, 0, Math.PI / 2 + (rnd() - 0.5) * 0.7, len, 2);
    else fern(0, along, (rnd() - 0.5) * 0.7, len, 2);
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<defs><radialGradient id="f" cx="0" cy="0" r="1"><stop offset="0" stop-color="#eaf4ff" stop-opacity=".34"/><stop offset=".45" stop-color="#dbeaff" stop-opacity=".1"/><stop offset="1" stop-color="#dbeaff" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="m" cx="0" cy="0" r="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<mask id="k"><rect width="${size}" height="${size}" fill="url(#m)"/></mask></defs>` +
    `<rect width="${size}" height="${size}" fill="url(#f)"/>` +
    `<path d="${d}" mask="url(#k)" stroke="#f2f8ff" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round" fill="none"/>` +
    `</svg>`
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
