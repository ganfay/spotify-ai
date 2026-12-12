// Live test, run inside the Spotify client (see build.mjs --test). READ-ONLY:
// the agent prepares a filter-by-language proposal for a real playlist; nothing is applied.
//   node build.mjs --test live-language && node ../scripts/dev/cdp-eval.mjs dist/live-language.test.js

import { Agent } from "../src/agent/loop";
import type { SpotifyPort } from "../src/agent/proposals";
import { loadSettings } from "../src/settings";
import * as spotify from "../src/spotify/adapter";
import { getTrackData } from "../src/spotify/facts";

const port: SpotifyPort = { ...spotify, getTrackData, getRecommendations: (uri) => spotify.getRecommendations(uri), searchTracks: (q) => spotify.searchTracks(q) };

export async function run(): Promise<unknown> {
  const target = (await spotify.listPlaylists()).filter((p) => p.trackCount >= 200).sort((a, b) => b.trackCount - a.trackCount)[1];
  if (!target) return { error: "no playlist of 200+ tracks" };
  const prompts = [`Візьми «${target.name}» і зроби новий плейлист без нічого російського`, `Почисть «${target.name}» від англійської і української`];
  const out: unknown[] = [{ playlist: target.name, tracks: target.trackCount }];
  for (const prompt of prompts) {
    const tools: string[] = [];
    const started = Date.now();
    try {
      const result = await new Agent(loadSettings(), port).run(prompt, (e) => { if (e.type === "tool") tools.push(`${e.name} ${JSON.stringify(e.args).slice(0, 120)}`); });
      out.push({
        prompt, seconds: Math.round((Date.now() - started) / 1000), tools, text: result.text.slice(0, 300),
        proposals: result.proposals.map((p) => p.kind === "new_playlist"
          ? { name: p.name, ticked: p.tracks.filter((x) => x.selected).length, unsure: p.tracks.filter((x) => !x.selected).length, firstReasons: p.tracks.filter((x) => !x.selected).slice(0, 3).map((x) => `${x.track.name}: ${x.reason}`) }
          : { kind: p.kind }),
      });
    } catch (e) {
      out.push({ prompt, error: String((e as Error).message).slice(0, 200), tools });
    }
  }
  return out;
}
