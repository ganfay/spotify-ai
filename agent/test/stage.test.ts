// Stage mode: every text in all four interface languages.
import assert from "node:assert/strict";
import { test } from "node:test";
import { artistsOf, STAGE_TEXT } from "../src/core/stage";

test("stage mode has every text in en, uk, ru and de", () => {
  const keys = Object.keys(STAGE_TEXT.en!).sort();
  for (const lang of ["uk", "ru", "de"]) {
    assert.deepEqual(Object.keys(STAGE_TEXT[lang]!).sort(), keys, lang);
    for (const key of keys) assert.equal(STAGE_TEXT[lang]![key]!.includes("{name}"), STAGE_TEXT.en![key]!.includes("{name}"), `${lang} ${key}`);
  }
});

test("artists: each with its page, plain text when there is none", () => {
  assert.deepEqual(artistsOf({ artists: [{ name: "A", uri: "spotify:artist:1aB" }, { name: "B", uri: "spotify:artist:2" }] }),
    [{ name: "A", path: "/artist/1aB" }, { name: "B", path: "/artist/2" }]);
  assert.deepEqual(artistsOf({ metadata: { artist_name: "C", artist_uri: "spotify:artist:3" } }), [{ name: "C", path: "/artist/3" }]);
  assert.deepEqual(artistsOf({ artists: [{ name: "Local", uri: "spotify:local:Local" }] }), [{ name: "Local", path: "" }]);
  assert.deepEqual(artistsOf({}), []);
});
