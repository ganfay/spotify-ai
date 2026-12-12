// Stage mode: every text in all four interface languages.
import assert from "node:assert/strict";
import { test } from "node:test";
import { STAGE_TEXT } from "../src/core/stage";

test("stage mode has every text in en, uk, ru and de", () => {
  const keys = Object.keys(STAGE_TEXT.en!).sort();
  for (const lang of ["uk", "ru", "de"]) {
    assert.deepEqual(Object.keys(STAGE_TEXT[lang]!).sort(), keys, lang);
    for (const key of keys) assert.equal(STAGE_TEXT[lang]![key]!.includes("{name}"), STAGE_TEXT.en![key]!.includes("{name}"), `${lang} ${key}`);
  }
});
