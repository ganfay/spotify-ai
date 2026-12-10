// New Year mode: the countdown maths and the top-bar text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chipText, untilNewYear } from "../src/core/festive";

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

test("top-bar text", () => {
  const at = (d: Date, lang: string) => chipText(untilNewYear(d), lang);
  assert.equal(at(new Date(2026, 11, 11, 12), "en"), "🎄 20 days until New Year");
  assert.equal(at(new Date(2026, 11, 30, 12), "en"), "🎄 1 day until New Year");
  assert.equal(at(new Date(2026, 11, 11, 12), "uk"), "🎄 20 днів до Нового року");
  assert.equal(at(new Date(2026, 11, 9, 12), "uk"), "🎄 22 дні до Нового року");
  assert.equal(at(new Date(2026, 11, 10, 12), "ru"), "🎄 21 день до Нового года");
  assert.equal(at(new Date(2026, 11, 31, 22, 0, 0), "de"), "🎄 02:00:00");
  assert.equal(at(new Date(2027, 0, 2), "uk"), "🎆 З Новим роком!");
  assert.equal(at(new Date(2026, 11, 11), "xx"), "🎄 21 days until New Year");
});
