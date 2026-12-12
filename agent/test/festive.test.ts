// New Year mode: the countdown maths and the top-bar text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { warmLights } from "../src/core/festive-art";
import { hatPath, restChain, stepChain } from "../src/core/festive-hat";
import { beatsOf, chipParts, chipText, chipTitle, FESTIVE_DEFAULT, giftFall, nextBeat, sleighAllowed, swingStep, untilNewYear } from "../src/core/festive";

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

test("top-bar chip in parts: picture, value, word", () => {
  const parts = (d: Date, lang: string) => chipParts(untilNewYear(d), lang);
  assert.deepEqual(parts(new Date(2026, 11, 12, 12), "uk"), { icon: "flake", value: "19", unit: "днів" });
  assert.deepEqual(parts(new Date(2026, 11, 30, 12), "en"), { icon: "flake", value: "1", unit: "day" });
  assert.deepEqual(parts(new Date(2026, 11, 31, 22, 0, 0), "en"), { icon: "flake", value: "02:00:00", unit: "" });
  assert.deepEqual(parts(new Date(2027, 0, 2), "de"), { icon: "star", value: "2027", unit: "" });
});

test("New Year mode moves fully unless asked to be calm", () => {
  assert.equal(FESTIVE_DEFAULT.calm, false);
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

test("lights: a fir garland on a wire, bulbs close and uneven, the same for the same width", () => {
  const plan = warmLights(1280);
  assert.ok(plan.bulbs.length >= 1280 / 26 && plan.bulbs.length <= 1280 / 10, `${plan.bulbs.length} bulbs`);
  assert.ok(plan.bulbs.every((b) => b.y > 0 && b.y < 22 && b.gy > b.y));
  assert.match(plan.svg, /stroke="#1c3523"/); // needles
  const gaps = plan.bulbs.slice(1).map((b, i) => Math.round(b.x - plan.bulbs[i]!.x)).filter((g) => g > 0);
  assert.ok(Math.max(...gaps) <= 40, "no big holes");
  assert.ok(new Set(gaps).size > 8, "the gaps differ");
  assert.equal(warmLights(1280).svg, plan.svg);
  // Tied up before the window's buttons (Windows): no bulb under them, a bow at the end.
  const tied = warmLights(1280, 1124);
  assert.ok(tied.bulbs.length > 10);
  assert.ok(tied.bulbs.every((b) => b.x < 1124 - 10));
  assert.ok(tied.svg.includes("#c9303a"));
  assert.ok(!plan.svg.includes("#c9303a"));
});

test("lights: a kicked bulb swings past rest, back, and settles", () => {
  const b = [{ angle: 0, speed: 40 }];
  let max = 0, min = 0;
  for (let i = 0; i < 60; i++) { swingStep(b, 1 / 60); max = Math.max(max, b[0]!.angle); min = Math.min(min, b[0]!.angle); }
  assert.ok(max > 3 && min < -0.5, `swings ${min}…${max}`);
  for (let i = 0; i < 600; i++) swingStep(b, 1 / 60);
  assert.ok(Math.abs(b[0]!.angle) < 0.05 && swingStep(b, 1 / 60) < 0.05);
});

test("hat physics: still at rest, swings after a jolt and settles", () => {
  const pts = restChain();
  assert.ok(stepChain(pts, { x: 0, y: 0 }) < 1e-9);
  const tip = () => pts[pts.length - 1]!;
  const rest = { ...tip() };
  stepChain(pts, { x: 10, y: 0 }); // the hat moved right: the tip lags behind
  assert.ok(tip().x < rest.x);
  let swung = false;
  for (let i = 0; i < 40; i++) { stepChain(pts, { x: 0, y: 0 }); if (tip().x > rest.x + 0.5) swung = true; }
  assert.ok(swung, "it overshoots");
  for (let i = 0; i < 600; i++) stepChain(pts, { x: 0, y: 0 });
  assert.ok(Math.abs(tip().x - rest.x) < 0.5 && Math.abs(tip().y - rest.y) < 0.5, "and settles");
  // Links keep their length, so the hat never stretches.
  for (let i = 0; i < 30; i++) stepChain(pts, { x: 14, y: -14 });
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    assert.ok(d > 10 && d < 40, `link ${i} is ${d}`);
  }
  assert.match(hatPath(restChain()), /^M[-\d.]+ [-\d.]+(C[-\d. ]+)+Z$/);
});

test("gift fall: smooth, ends on the floor hanging straight", () => {
  const frames = giftFall(500, 700, 10, 0.3);
  const parse = (k: Keyframe) => (k.transform as string).match(/-?[\d.]+/g)!.map(Number);
  const last = parse(frames[frames.length - 1]!);
  assert.equal(last[1], 700);
  assert.ok(Math.abs(last[2]!) < 0.01, "upright when it lands");
  assert.equal(frames[frames.length - 1]!.offset, 1);
  // No jumps between neighbouring frames (that was the jerk).
  for (let i = 1; i < frames.length; i++) {
    const a = parse(frames[i - 1]!), b = parse(frames[i]!);
    assert.ok(Math.abs(b[0]! - a[0]!) < 3 && Math.abs(b[2]! - a[2]!) < 4, `frame ${i}`);
  }
  const angles = frames.map((k) => parse(k)[2]!);
  assert.ok(Math.max(...angles) > 2 && Math.min(...angles) < -2, "it swings both ways on the way down");
});
