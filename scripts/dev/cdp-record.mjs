#!/usr/bin/env node
// DEVELOPMENT ONLY. Record a silent MP4 of the running Spotify client (started with
// --remote-debugging-port, see cdp-eval.mjs) through the DevTools screencast.
//   node scripts/dev/cdp-record.mjs out.mp4 [seconds=20]
// Needs Node 22+ and ffmpeg.
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const [out, secs = "20"] = process.argv.slice(2);
if (!out) { console.error("usage: cdp-record.mjs out.mp4 [seconds]"); process.exit(2); }
const port = process.env.SPOTIFY_DEBUG_PORT ?? "9222";

let target;
for (const host of ["[::1]", "127.0.0.1"]) {
  try {
    const pages = await (await fetch(`http://${host}:${port}/json`)).json();
    target = pages.find((p) => p.type === "page" && p.url.includes("xpui.app.spotify.com"))?.webSocketDebuggerUrl;
    if (target) break;
  } catch { /* next host */ }
}
if (!target) throw new Error("Spotify page not found");

const dir = await mkdtemp(join(tmpdir(), "cdp-rec-"));
const frames = []; // { file, t }
const ws = new WebSocket(target);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));

ws.onmessage = async (e) => {
  const msg = JSON.parse(e.data);
  if (msg.method !== "Page.screencastFrame") return;
  const { data, metadata, sessionId } = msg.params;
  send("Page.screencastFrameAck", { sessionId });
  const file = join(dir, `f${String(frames.length).padStart(5, "0")}.jpg`);
  frames.push({ file, t: metadata.timestamp });
  await writeFile(file, Buffer.from(data, "base64"));
};

send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
await new Promise((r) => setTimeout(r, Number(secs) * 1000));
send("Page.stopScreencast");
await new Promise((r) => setTimeout(r, 500));
ws.close();

if (frames.length < 2) throw new Error("no frames captured (is the window visible?)");
// Frames arrive only when the page changes: keep each one for its real duration.
frames.sort((a, b) => a.t - b.t);
const list = frames.map((f, i) => {
  const next = frames[i + 1]?.t ?? f.t + 1 / 30;
  return `file '${f.file}'\nduration ${Math.max(next - f.t, 0.001).toFixed(4)}`;
});
list.push(`file '${frames.at(-1).file}'`);
await writeFile(join(dir, "list.txt"), list.join("\n"));
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
  "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", out]);
console.log(`${frames.length} frames -> ${out}`);
