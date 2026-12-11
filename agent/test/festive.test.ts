// New Year mode: the countdown maths and the top-bar text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { frostSvg, warmLights } from "../src/core/festive-art";
import { beatsOf, chipText, chipTitle, nextBeat, sleighAllowed, untilNewYear } from "../src/core/festive";

test("time until New Year", () => {
  const left = untilNewYear(new Date(2026, 11, 11, 20, 30, 15));
  assert.equal(left.year, 2027);
  assert.equal(left.days, 20);
  assert.equal(left.clock, "03:29:45");
  assert.equal(left.holidays, false);

  const last = untilNewYear(new Date(2026, 11, 31, 23, 59, 50));
  assert.equal(last.days, 0);
  assert.equal(last.clock, "00:00:10");
  assert.equal(Math.ceil(last.ms / 1000), 10);

  // Just after midnight the target jumps a year ahead (that jump starts the fireworks).
  const after = untilNewYear(new Date(2027, 0, 1, 0, 0, 1));
  assert.equal(after.year, 2028);
  assert.ok(after.ms > last.ms);
  assert.equal(after.holidays, true);
  assert.equal(untilNewYear(new Date(2027, 0, 14, 12)).holidays, true);
  assert.equal(untilNewYear(new Date(2027, 0, 15, 12)).holidays, false);
});

test("top-bar chip and its tooltip", () => {
  const chip = (d: Date) => chipText(untilNewYear(d));
  const title = (d: Date, lang: string) => chipTitle(untilNewYear(d), lang);
  assert.equal(chip(new Date(2026, 11, 11, 12)), "❄ 20");
  assert.equal(chip(new Date(2026, 11, 31, 22, 0, 0)), "❄ 02:00:00");
  assert.equal(chip(new Date(2027, 0, 2)), "🎆 2027");
  assert.equal(title(new Date(2026, 11, 11, 12), "en"), "20 days until New Year");
  assert.equal(title(new Date(2026, 11, 30, 12), "en"), "1 day until New Year");
  assert.equal(title(new Date(2026, 11, 11, 12), "uk"), "20 днів до Нового року");
  assert.equal(title(new Date(2026, 11, 9, 12), "uk"), "22 дні до Нового року");
  assert.equal(title(new Date(2026, 11, 10, 12), "ru"), "21 день до Нового года");
  assert.equal(title(new Date(2027, 0, 2), "uk"), "З Новим роком!");
  assert.equal(title(new Date(2026, 11, 11), "xx"), "21 days until New Year");
});

test("beats: parsing and finding the next one", () => {
  const beats = beatsOf({ beats: [{ start: 0.5, confidence: 0.9 }, { start: 1, confidence: 0.05 }, { start: 1.5, confidence: 2 }, { start: "x" }] });
  assert.deepEqual(beats, [{ at: 500, strength: 0.9 }, { at: 1500, strength: 1 }]);
  assert.deepEqual(beatsOf(null), []);
  assert.deepEqual(beatsOf({ beats: "no" }), []);
  assert.equal(nextBeat(beats, 0), 0);
  assert.equal(nextBeat(beats, 500), 1); // the beat at 500 has just fired: never twice
  assert.equal(nextBeat(beats, 1499), 1);
  assert.equal(nextBeat(beats, 2000), 2); // past the last one
  assert.equal(nextBeat([], 0), 0);
});

test("the sleigh flies at most twice a day", () => {
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  const day = new Date(2026, 11, 20, 18);
  assert.equal(sleighAllowed(day, store), true);
  assert.equal(sleighAllowed(day, store), true);
  assert.equal(sleighAllowed(day, store), false);
  assert.equal(sleighAllowed(new Date(2026, 11, 21, 9), store), true);
  data.set("spotify-ai:festive:sleigh", "{broken");
  assert.equal(sleighAllowed(day, store), true);
});

test("lights and frost pictures", () => {
  const plan = warmLights(1280);
  assert.ok(plan.bulbs.length >= 1280 / 40);
  assert.ok(plan.bulbs.every((b) => b.y > 0 && b.y < 24));
  assert.match(plan.svg, /^<svg[^>]+width="\d+" height="24"/);
  assert.equal(warmLights(1280).svg, plan.svg); // the same width draws the same picture
  const frost = frostSvg(240);
  assert.match(frost, /^<svg[^>]+width="240"/);
  assert.ok(frost.length < 120_000, `frost is ${frost.length} characters`);
});
