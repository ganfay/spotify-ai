// Filter by language: Spotify's code decides, the artist and the letters only raise doubts.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SpotifyPort } from "../src/agent/proposals";
import { Toolbox } from "../src/agent/tools";
import { setLanguage } from "../src/app/i18n";
import { filterByLanguage, letterHints, normalizeCode } from "../src/features/language";
import type { Playlist, Track } from "../src/spotify/types";

let n = 0;
const track = (name: string, ...artists: string[]): Track => {
  n++;
  return {
    uri: `spotify:track:${n}`, uid: `uid${n}`, name, artists, album: "", durationMs: 1, addedAt: "",
    explicit: false, playable: true, local: false, imageUrl: "",
  };
};

const run = (rows: [Track, string][], exclude: string[]) => {
  const codes = new Map(rows.map(([t, c]) => [t.uri, c]));
  const verdicts = filterByLanguage(rows.map(([t]) => t), (uri) => codes.get(uri), exclude);
  return Object.fromEntries(verdicts.map((v) => [v.track.name, v.decision]));
};

test("codes: three-letter and unknown codes are normalized", () => {
  assert.equal(normalizeCode("rus"), "ru");
  assert.equal(normalizeCode("ukr"), "uk");
  assert.equal(normalizeCode("und"), "");
  assert.equal(normalizeCode(""), "");
  assert.equal(normalizeCode(undefined), "");
  assert.equal(normalizeCode("EN"), "en");
  assert.equal(normalizeCode("zxx"), "zxx");
});

test("letters: Russian and Ukrainian are told apart, plain Cyrillic is only a weak guess", () => {
  assert.ok(letterHints("Воины света").strong.has("ru"));
  assert.ok(letterHints("Буревіями").strong.has("uk"));
  assert.ok(letterHints("Кукушка").weak.has("ru"));
  assert.equal(letterHints("Кукушка").strong.size, 0);
  assert.ok(letterHints("夜に駆ける").strong.has("ja"));
  assert.equal(letterHints("Stay").strong.size + letterHints("Stay").weak.size, 0);
});

test("Spotify's code decides; everything not excluded stays, instrumental too", () => {
  const r = run([[track("Кукла колдуна", "Король и Шут"), "ru"], [track("Obiymy", "Okean Elzy"), "uk"], [track("Stay", "Rihanna"), "en"], [track("Theme", "Orchestra"), "zxx"], [track("Я кинул", "99utkin"), "rus"]], ["ru"]);
  assert.deepEqual(r, { "Кукла колдуна": "drop", Obiymy: "keep", Stay: "keep", Theme: "keep", "Я кинул": "drop" });
});

test("a wrong or missing code is doubted by the artist's other tracks", () => {
  const rows: [Track, string][] = [
    [track("new era", "zxcursed"), "en"],
    [track("a", "zxcursed"), "ru"], [track("b", "zxcursed"), "ru"], [track("c", "zxcursed"), "ru"],
    [track("Лето", "Kino"), "und"], [track("d", "Kino"), "ru"],
  ];
  const r = run(rows, ["ru"]);
  assert.equal(r["new era"], "unsure");
  assert.equal(r["Лето"], "unsure");
});

test("a known code is doubted only by a clear majority of the artist", () => {
  const r = run([[track("Psycho Dreams 2", "Kill Eva"), "ru"], [track("x", "Kill Eva"), "en"], [track("y", "Kill Eva"), "ru"]], ["en"]);
  assert.equal(r["Psycho Dreams 2"], "keep");
});

test("letters raise doubts only where the code is in another script", () => {
  const r = run([
    [track("Капитал", "Lyapis Trubetskoy"), "und"], // plain Cyrillic, unknown code
    [track("Воины света", "Lyapis"), "be"], // Russian-only letters
    [track("Павук", "DZIDZIO"), "uk"], // plain Cyrillic is normal for Ukrainian
    [track("Benz Truck (гелик)", "Lil Peep"), "en"], // Cyrillic in an English track
  ], ["ru"]);
  assert.deepEqual(r, { Капитал: "unsure", "Воины света": "unsure", Павук: "keep", "Benz Truck (гелик)": "unsure" });
});

test("an excluded code against letters of another language becomes a question, not a silent drop", () => {
  const r = run([[track("Я тобі брехала", "Klavdia Petrivna"), "ru"], [track("Секс", "Lida"), "ru"]], ["ru"]);
  assert.deepEqual(r, { "Я тобі брехала": "unsure", Секс: "drop" });
});

test("several languages at once; letters that confirm the code are trusted", () => {
  const r = run([
    [track("Stay", "Rihanna"), "en"], [track("Тримай", "Khrystyna Soloviy"), "uk"], [track("Du hast", "Rammstein"), "de"],
    [track("Сам собі країна", "Скрябін"), "und"], [track("Кукушка", "Kino"), "ru"],
  ], ["en", "uk"]);
  assert.deepEqual(r, { Stay: "drop", Тримай: "drop", "Du hast": "keep", "Сам собі країна": "unsure", Кукушка: "keep" });
});

test("tool: one call builds the proposal, doubtful tracks come first and unticked with a reason", async () => {
  setLanguage("en");
  const tracks = [track("Кукла колдуна", "Король и Шут"), track("Stay", "Rihanna"), track("Лето", "Kino"), track("Кукушка", "Kino"), track("Theme", "Orchestra")];
  const codes: Record<string, string> = { [tracks[0]!.uri]: "ru", [tracks[1]!.uri]: "en", [tracks[2]!.uri]: "und", [tracks[3]!.uri]: "ru", [tracks[4]!.uri]: "zxx" };
  const playlist: Playlist = { uri: "spotify:playlist:a", name: "Mix", description: "", ownerName: "", editable: true, trackCount: tracks.length, imageUrl: "" };
  const port = {
    listPlaylists: async () => [playlist],
    getTracks: async () => tracks,
    getTrackData: async (uris: string[]) => new Map(uris.map((u) => [u, { language: codes[u] }])),
  } as unknown as SpotifyPort;
  const box = new Toolbox(port);
  assert.ok("error" in (await box.call("filter_by_language", { playlist_id: "p1", exclude_languages: [], name: "x", summary: "" })));
  const wrong = await box.call("filter_by_language", { playlist_id: "p1", playlist_name: "legend", exclude_languages: ["ru"], name: "x", summary: "" });
  assert.match(String(wrong.error), /"Mix", not "legend"/);
  assert.equal(box.proposals.length, 0);
  const res = await box.call("filter_by_language", { playlist_id: "p1", playlist_name: "mix", exclude_languages: ["rus"], name: "Mix without Russian", summary: "s" });
  assert.equal(res.ok, true);
  assert.deepEqual([res.tracks_in_playlist, res.left_out, res.unsure_for_user], [2, 2, 1]);
  const p = box.proposals[0]!;
  assert.equal(p.kind, "new_playlist");
  if (p.kind !== "new_playlist") return;
  assert.equal(p.tracks[0]!.track.name, "Лето");
  assert.equal(p.tracks[0]!.selected, false);
  assert.match(p.tracks[0]!.reason, /Kino/);
  assert.match(p.tracks[0]!.reason, /Russian/);
  assert.deepEqual(p.tracks.slice(1).map((x) => [x.track.name, x.selected]), [["Stay", true], ["Theme", true]]);
});
