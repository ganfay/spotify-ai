// Live test, run inside the Spotify client (see build.mjs --test). READ-ONLY, no AI:
// calls the filter_by_language tool directly on the biggest-but-one playlist.
//   node build.mjs --test live-language-tool && node ../scripts/dev/cdp-eval.mjs dist/live-language-tool.test.js

import type { SpotifyPort } from "../src/agent/proposals";
import { Toolbox } from "../src/agent/tools";
import { setLanguage } from "../src/app/i18n";
import * as spotify from "../src/spotify/adapter";
import { getTrackData } from "../src/spotify/facts";

const port: SpotifyPort = { ...spotify, getTrackData, getRecommendations: (uri) => spotify.getRecommendations(uri), searchTracks: (q) => spotify.searchTracks(q) };

export async function run(): Promise<unknown> {
  setLanguage("uk");
  const box = new Toolbox(port);
  const list = (await box.call("list_playlists", {})) as { playlists: { id: string; name: string; tracks: number }[] };
  const target = [...list.playlists].sort((a, b) => b.tracks - a.tracks)[1]!;
  const out: unknown[] = [{ playlist: target.name, tracks: target.tracks }];
  for (const exclude of [["ru"], ["en", "uk"]]) {
    const started = Date.now();
    const res = await box.call("filter_by_language", { playlist_id: target.id, exclude_languages: exclude, name: "test", summary: "" });
    const p = box.proposals.at(-1);
    out.push({ exclude, seconds: Math.round((Date.now() - started) / 1000), res, reasons: p?.kind === "new_playlist" ? p.tracks.filter((x) => !x.selected).slice(0, 4).map((x) => `${x.track.name} — ${x.reason}`) : [] });
  }
  return out;
}
