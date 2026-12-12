// Filter by language with exact rules. Plain code, no AI: the model only turns
// the user's words into a list of language codes to leave out.
//
// Spotify's own "language of performance" code decides. It is wrong or missing
// for some tracks (measured on a real 1246-track playlist: about 30 Russian
// tracks were marked und, en, pt, pl or be), so two more signals are checked:
//  - the artist: most of this artist's other tracks in the playlist have an excluded code;
//  - the letters: the title or artist name is written in an excluded language's script
//    or uses letters only that language has (ы э ъ ё for Russian, ї є ґ for Ukrainian …).
// A track flagged only by those signals is never dropped silently: it becomes
// "unsure" and the user decides.

import type { Track } from "../spotify/types";

/** Spotify sometimes gives ISO 639-2 codes; everything is compared as ISO 639-1. */
const THREE_TO_TWO: Record<string, string> = {
  rus: "ru", ukr: "uk", bel: "be", eng: "en", deu: "de", ger: "de", fra: "fr", fre: "fr", spa: "es", ita: "it",
  por: "pt", pol: "pl", ces: "cs", cze: "cs", slk: "sk", slo: "sk", bul: "bg", srp: "sr", hrv: "hr", slv: "sl",
  nld: "nl", dut: "nl", swe: "sv", nor: "no", nob: "no", dan: "da", fin: "fi", est: "et", lav: "lv", lit: "lt",
  hun: "hu", ron: "ro", rum: "ro", ell: "el", gre: "el", tur: "tr", aze: "az", kaz: "kk", uzb: "uz", kat: "ka",
  geo: "ka", hye: "hy", arm: "hy", heb: "he", ara: "ar", fas: "fa", per: "fa", hin: "hi", jpn: "ja", kor: "ko",
  zho: "zh", chi: "zh", tha: "th", vie: "vi", ind: "id",
};

/** "" = Spotify does not know; "zxx" = no words. */
export function normalizeCode(code: string | undefined): string {
  const c = (code ?? "").trim().toLowerCase().split(/[-_,]/)[0] ?? "";
  if (!c || c === "und" || c === "mul" || c === "?") return "";
  return THREE_TO_TWO[c] ?? c;
}

const has = (re: RegExp) => (s: string) => re.test(s);
const CYRILLIC = /[Ѐ-ӿ]/;

/**
 * Languages the text is probably written in, judged only by letters.
 * "strong" = letters only that language uses; "weak" = a script shared by several
 * languages where this one is the usual guess (plain Cyrillic → Russian).
 */
export function letterHints(text: string): { strong: Set<string>; weak: Set<string> } {
  const strong = new Set<string>();
  const weak = new Set<string>();
  const t = text.toLowerCase();
  if (has(/[ыэъё]/)(t)) strong.add("ru");
  if (has(/[їєґ]/)(t)) strong.add("uk");
  if (has(/ў/)(t)) strong.add("be");
  // "і" alone is Ukrainian or Belarusian.
  if (has(/і/)(t) && !strong.has("be")) strong.add("uk");
  if (CYRILLIC.test(t) && strong.size === 0) weak.add("ru");
  if (has(/[぀-ヿ]/)(t)) strong.add("ja");
  else if (has(/[一-鿿]/)(t)) weak.add("zh");
  if (has(/[가-힯ᄀ-ᇿ]/)(t)) strong.add("ko");
  if (has(/[֐-׿]/)(t)) strong.add("he");
  if (has(/[؀-ۿ]/)(t)) weak.add("ar");
  if (has(/[Ͱ-Ͽ]/)(t)) strong.add("el");
  if (has(/[Ⴀ-ჿ]/)(t)) strong.add("ka");
  if (has(/[԰-֏]/)(t)) strong.add("hy");
  if (has(/[฀-๿]/)(t)) strong.add("th");
  if (has(/[ऀ-ॿ]/)(t)) weak.add("hi");
  return { strong, weak };
}

/** Languages by script, so a guess from letters is compared with Spotify's code fairly. */
const SCRIPT: Record<string, string> = {
  ru: "cyrl", uk: "cyrl", be: "cyrl", bg: "cyrl", sr: "cyrl", mk: "cyrl", kk: "cyrl", ky: "cyrl", tg: "cyrl", mn: "cyrl",
  zh: "han", ja: "han", ar: "arab", fa: "arab", ur: "arab", hi: "deva", mr: "deva", ne: "deva",
};
const scriptOf = (code: string) => SCRIPT[code] ?? (code && code !== "zxx" ? "latn" : "");

export type UnsureWhy =
  /** Spotify's code is not excluded, but most other tracks of the artist are in an excluded language. */
  | { kind: "artist"; artist: string; language: string; of: number; total: number }
  /** Spotify's code is not excluded, but the letters point to an excluded language. */
  | { kind: "letters"; language: string }
  /** Spotify's code is excluded, but the letters clearly point to another language. */
  | { kind: "contrary"; language: string };

export interface LanguageVerdict {
  track: Track;
  /** Normalized Spotify code ("" = unknown, "zxx" = no words). */
  code: string;
  decision: "keep" | "drop" | "unsure";
  why?: UnsureWhy;
}

/** Artists' known codes, counted per track (instrumental and unknown are not counted). */
function artistCodes(tracks: Track[], codes: string[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  tracks.forEach((track, i) => {
    const code = codes[i]!;
    if (!code || code === "zxx") return;
    for (const artist of new Set(track.artists)) {
      const counts = out.get(artist) ?? new Map<string, number>();
      counts.set(code, (counts.get(code) ?? 0) + 1);
      out.set(artist, counts);
    }
  });
  return out;
}

/**
 * Decides for every track of a playlist whether it stays without the `exclude`
 * languages. `languageOf` gives Spotify's raw code for a track URI.
 */
export function filterByLanguage(tracks: Track[], languageOf: (uri: string) => string | undefined, exclude: string[]): LanguageVerdict[] {
  const banned = new Set(exclude.map(normalizeCode).filter((c) => c && c !== "zxx"));
  const codes = tracks.map((t) => normalizeCode(languageOf(t.uri)));
  const byArtist = artistCodes(tracks, codes);

  return tracks.map((track, i): LanguageVerdict => {
    const code = codes[i]!;
    const hints = letterHints(`${track.name} ${track.artists.join(" ")}`);

    if (banned.has(code)) {
      // Letters only another (allowed) language has, and none of the excluded ones.
      const other = [...hints.strong].find((l) => !banned.has(l));
      const backed = [...hints.strong].some((l) => banned.has(l));
      if (other && !backed) return { track, code, decision: "unsure", why: { kind: "contrary", language: other } };
      return { track, code, decision: "drop" };
    }

    // The letters confirm Spotify's code (ї in a track marked uk): nothing to doubt.
    if (code && hints.strong.has(code)) return { track, code, decision: "keep" };

    // The artist's OTHER tracks: this one's own code does not vote for itself.
    for (const artist of track.artists) {
      const counts = new Map(byArtist.get(artist) ?? []);
      if (code && code !== "zxx") counts.set(code, (counts.get(code) ?? 0) - 1);
      const total = [...counts.values()].reduce((a, b) => a + b, 0);
      for (const [language, n] of counts) {
        // Half is enough when Spotify does not know; a known code is only doubted by a clear majority.
        const enough = code && code !== "zxx" ? n * 2 > total : n * 2 >= total;
        if (banned.has(language) && total > 0 && enough) {
          return { track, code, decision: "unsure", why: { kind: "artist", artist, language, of: n, total } };
        }
      }
    }

    // Letters: strong ones always count. A weak guess (plain Cyrillic → Russian) only when
    // Spotify's code is in another script: a Cyrillic title marked "en", "pt" or unknown —
    // not one marked "uk" or "bg", where plain Cyrillic is normal.
    const strong = [...hints.strong].find((l) => banned.has(l));
    if (strong) return { track, code, decision: "unsure", why: { kind: "letters", language: strong } };
    const weak = [...hints.weak].find((l) => banned.has(l));
    if (weak && hints.strong.size === 0 && scriptOf(code) !== scriptOf(weak)) return { track, code, decision: "unsure", why: { kind: "letters", language: weak } };

    return { track, code, decision: "keep" };
  });
}
