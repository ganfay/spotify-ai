// Undo points: saving them when storage is tight, and putting a playlist back.
import assert from "node:assert/strict";
import { test } from "node:test";

/** Local storage with a size limit, like the real one. */
function fakeStorage(limit: number) {
  const data = new Map<string, string>();
  const size = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const old = data.get(k);
      data.set(k, v);
      if (size() > limit) {
        if (old === undefined) data.delete(k); else data.set(k, old);
        throw new Error("QuotaExceededError");
      }
    },
    removeItem: (k: string) => void data.delete(k),
  };
}

/** One playlist inside a fake Spotify: entries with uids, and the PlaylistAPI calls the adapter uses. */
function fakeSpotify(uris: string[]) {
  let next = 0;
  const entry = (uri: string) => ({ uri, uid: `u${next++}`, name: uri });
  let items = uris.map(entry);
  const indexOf = (ref: any) => items.findIndex((i) => i.uid === ref.uid);
  const insertAt = (location: any): number => {
    if (location.before === "start") return 0;
    if (location.after === "end") return items.length;
    if (location.before) return indexOf(location.before);
    return indexOf(location.after) + 1;
  };
  (globalThis as any).Spicetify = {
    Platform: {
      PlaylistAPI: {
        getContents: async () => ({ items: items.map((i) => ({ ...i })) }),
        remove: async (_: string, refs: any[]) => { items = items.filter((i) => !refs.some((r) => r.uid === i.uid)); },
        add: async (_: string, add: string[], location: any) => { items.splice(insertAt(location), 0, ...add.map(entry)); },
        move: async (_: string, refs: any[], location: any) => {
          const moving = items.filter((i) => refs.some((r) => r.uid === i.uid));
          items = items.filter((i) => !moving.includes(i));
          items.splice(insertAt(location), 0, ...moving);
        },
      },
    },
  };
  return {
    uris: () => items.map((i) => i.uri),
    set: (order: string[]) => {
      // Keeps existing entries (with their uids) where the uri matches, new ones get new uids.
      const pool = [...items];
      items = order.map((uri) => {
        const at = pool.findIndex((i) => i.uri === uri);
        return at === -1 ? entry(uri) : pool.splice(at, 1)[0]!;
      });
    },
  };
}

test("undo puts back the exact order after removals, additions and moves", async () => {
  (globalThis as any).localStorage = fakeStorage(1_000_000);
  const { restoreSnapshot, takeSnapshot } = await import("../src/snapshots");
  const playlist = fakeSpotify(["a", "b", "c", "d", "e", "f", "g"]);
  const snapshot = await takeSnapshot("spotify:playlist:x", "X", "test");
  playlist.set(["g", "x", "c", "a", "y", "e"]); // b, d, f removed; x, y added; order shuffled
  const result = await restoreSnapshot(snapshot);
  assert.deepEqual(playlist.uris(), ["a", "b", "c", "d", "e", "f", "g"]);
  assert.equal(result.exact, true);
  assert.equal(result.removed, 2);
  assert.equal(result.reAdded, 3);
});

test("a full storage drops the oldest undo points instead of failing the change", async () => {
  const storage = fakeStorage(6000);
  (globalThis as any).localStorage = storage;
  const { listSnapshots, takeSnapshot } = await import("../src/snapshots");
  fakeSpotify(Array.from({ length: 30 }, (_, i) => `spotify:track:${i}`));
  for (let i = 0; i < 6; i++) await takeSnapshot("spotify:playlist:x", "X", `change ${i}`);
  const kept = listSnapshots();
  assert.ok(kept.length >= 1 && kept.length < 6, `kept ${kept.length}`);
  assert.equal(kept[0]!.reason, "change 5"); // the newest one is always kept

  // When even one undo point does not fit, the change must not go ahead.
  (globalThis as any).localStorage = fakeStorage(100);
  await assert.rejects(takeSnapshot("spotify:playlist:x", "X", "too big"));
});

test("undo from a result card also removes the used undo point from Recent changes", async () => {
  (globalThis as any).localStorage = fakeStorage(1_000_000);
  const { listSnapshots, safeRestore, takeSnapshot } = await import("../src/snapshots");
  const playlist = fakeSpotify(["a", "b", "c"]);
  const snapshot = await takeSnapshot("spotify:playlist:x", "X", "remove b");
  playlist.set(["a", "c"]);
  await safeRestore(snapshot, "before undo");
  assert.deepEqual(playlist.uris(), ["a", "b", "c"]);
  assert.deepEqual(listSnapshots().map((s) => s.reason), ["before undo"]);
});
