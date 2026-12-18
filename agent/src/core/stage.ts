// Stage mode: a full-window lyrics view of our own, opened by a button in the top bar.
// Left: the cover, title, artists (each opens its page), a seek bar with times, previous /
// play-pause / next, the volume and "add to playlist". Right: the synced lyrics, the current line bright, its words lighting up
// one by one, far lines blurred. No lyrics: the left part stands in the middle. It never slides:
// the lyrics of the next songs are asked for ahead, so a new song comes up in its place at once.
// Spotify's player bar is covered; the top bar and the cursor leave after a few seconds
// without the mouse, like Spotify's own lyrics view.
//
// Startup cost: one button in the top bar and its small stylesheet. Everything else (the
// view, the lyrics request, the frame loop) exists only while the mode is open.

declare const Spicetify: any;

export const STAGE_TEXT: Record<string, Record<string, string>> = {
  en: { full: "Full screen", unfull: "Exit full screen", open: "Stage mode", close: "Close (Esc)", none: "No lyrics for this song", unsynced: "These lyrics are not synced", add: "Add to playlist", liked: "Liked Songs", added: "Added to {name}", failed: "Could not add the song", prev: "Previous", next: "Next", play: "Play", pause: "Pause", empty: "No playlists you can add to", mute: "Mute", unmute: "Unmute", volume: "Volume" },
  uk: { full: "На весь екран", unfull: "Вийти з повного екрана", open: "Режим сцени", close: "Закрити (Esc)", none: "Для цієї пісні немає тексту", unsynced: "Цей текст не синхронізований", add: "Додати в плейлист", liked: "Улюблені треки", added: "Додано в «{name}»", failed: "Не вдалося додати пісню", prev: "Попередній", next: "Наступний", play: "Грати", pause: "Пауза", empty: "Немає плейлистів, у які можна додати", mute: "Вимкнути звук", unmute: "Увімкнути звук", volume: "Гучність" },
  ru: { full: "На весь экран", unfull: "Выйти из полноэкранного режима", open: "Режим сцены", close: "Закрыть (Esc)", none: "Для этой песни нет текста", unsynced: "Этот текст не синхронизирован", add: "Добавить в плейлист", liked: "Любимые треки", added: "Добавлено в «{name}»", failed: "Не удалось добавить песню", prev: "Предыдущий", next: "Следующий", play: "Играть", pause: "Пауза", empty: "Нет плейлистов, в которые можно добавить", mute: "Выключить звук", unmute: "Включить звук", volume: "Громкость" },
  de: { full: "Vollbild", unfull: "Vollbild beenden", open: "Bühnenmodus", close: "Schließen (Esc)", none: "Für diesen Song gibt es keinen Text", unsynced: "Dieser Text ist nicht synchronisiert", add: "Zur Playlist hinzufügen", liked: "Lieblingssongs", added: "Zu „{name}“ hinzugefügt", failed: "Song konnte nicht hinzugefügt werden", prev: "Zurück", next: "Weiter", play: "Abspielen", pause: "Pause", empty: "Keine Playlists zum Hinzufügen", mute: "Stummschalten", unmute: "Stummschaltung aufheben", volume: "Lautstärke" },
};

function language(): string {
  let chosen = "auto";
  try { chosen = JSON.parse(localStorage.getItem("spotify-ai:settings") || "{}").language || "auto"; } catch { /* default */ }
  const s = (window as unknown as { Spicetify?: any }).Spicetify;
  const raw = chosen !== "auto" ? chosen : String(s?.Locale?.getLocale?.() ?? navigator.language ?? "en");
  const code = raw.slice(0, 2).toLowerCase();
  return code in STAGE_TEXT ? code : "en";
}
const tr = (key: string, name = "") => (STAGE_TEXT[language()]![key] ?? STAGE_TEXT.en![key] ?? key).replace("{name}", name);

const IDLE_MS = 3000;
const NAV = '.main-globalNav-navLink[aria-label="AI Playlists"]';

const ICON = {
  stage: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="7" height="7" rx="1.6"/><path d="M14 6.5h7M14 10.5h5M3 16h18M3 19.5h12"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M6 5h2v14H6zM20 5.6v12.8a.6.6 0 0 1-.92.5L9.5 12.5a.6.6 0 0 1 0-1l9.58-6.4a.6.6 0 0 1 .92.5z"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M16 5h2v14h-2zM4 5.6v12.8a.6.6 0 0 0 .92.5l9.58-6.4a.6.6 0 0 0 0-1L4.92 5.1a.6.6 0 0 0-.92.5z"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M8 5.14v13.72a.8.8 0 0 0 1.2.69l11.1-6.86a.8.8 0 0 0 0-1.38L9.2 4.45A.8.8 0 0 0 8 5.14z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>',
  add: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  full: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  loud: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>',
  quiet: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/></svg>',
  muted: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

const STYLE = `
#sai-stage-btn{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;margin:0 4px;border:0;border-radius:50%;
  background:rgba(var(--spice-rgb-text,255,255,255),.08);color:var(--spice-text,#fff);cursor:pointer;flex:none;transition:background .2s,transform .2s;
  -webkit-app-region:no-drag}
#sai-stage-btn:hover{background:rgba(var(--spice-rgb-text,255,255,255),.16);transform:scale(1.06)}
html[data-sai-stage] #sai-stage-btn{background:var(--spice-button,#1ed760);color:#000}
html[data-sai-stage] .Root__globalNav,html[data-sai-stage] .Root__top-bar,html[data-sai-stage] #global-nav-bar{position:relative;z-index:1001;transition:transform .6s cubic-bezier(.4,0,.2,1),opacity .6s}
html[data-sai-stage-idle] .Root__globalNav,html[data-sai-stage-idle] .Root__top-bar,html[data-sai-stage-idle] #global-nav-bar{transform:translateY(-120%);opacity:0;pointer-events:none}
html[data-sai-stage-idle],html[data-sai-stage-idle] *{cursor:none!important}
html[data-sai-stage] .sai-hat-box{display:none!important}
#sai-stage{position:fixed;inset:0;z-index:1000;overflow:hidden;color:#fff;background:#0b0b10;
  font-family:var(--encore-title-font-stack,var(--encore-body-font-stack,system-ui,sans-serif));animation:sai-st-in .45s ease-out;user-select:none}
#sai-stage.leaving{animation:sai-st-out .3s ease-in forwards}
@keyframes sai-st-in{from{opacity:0;transform:scale(1.02)}}
@keyframes sai-st-out{to{opacity:0;transform:scale(1.02)}}
#sai-stage .bg{position:absolute;inset:-25%;background-size:cover;background-position:center;will-change:transform;backface-visibility:hidden;
  transform:scale(1.15);animation:sai-st-drift 40s ease-in-out infinite alternate}
#sai-stage .bg.raw{filter:blur(70px) saturate(1.5) brightness(.6)}
#sai-stage .bg.b{animation-delay:-20s;animation-direction:alternate-reverse;opacity:.45}
@keyframes sai-st-drift{0%{transform:scale(1.15) rotate(0deg) translate(0,0)}50%{transform:scale(1.3) rotate(8deg) translate(3%,-2%)}100%{transform:scale(1.2) rotate(-6deg) translate(-3%,2%)}}
#sai-stage .shade{position:absolute;inset:0;background:radial-gradient(120% 90% at 30% 50%,transparent 0,rgba(0,0,0,.35) 70%,rgba(0,0,0,.6) 100%)}
#sai-stage .fs{right:80px!important}
#sai-stage :is(.x,.fs){position:absolute;top:84px;right:28px;z-index:3;width:40px;height:40px;border-radius:50%;border:0;display:grid;place-items:center;
  background:rgba(255,255,255,.1);color:#fff;cursor:pointer;backdrop-filter:blur(10px);transition:opacity .6s,background .2s}
#sai-stage :is(.x,.fs):hover{background:rgba(255,255,255,.22)}
html[data-sai-stage-idle] #sai-stage :is(.x,.fs){opacity:0}
/* In the middle, but in a low window never under the top bar (64px), and never so wide (the cover
   is a square) that the controls leave the window. Under the cover there are 266px. */
#sai-stage .side{--room:max(180px,calc(100vh - 358px));--w:min(34vw,430px,var(--room));position:absolute;top:max(50%,calc(205px + var(--w) / 2));left:25%;width:var(--w);transform:translate(-50%,-50%);z-index:2;
  display:flex;flex-direction:column;align-items:stretch}
#sai-stage.wait .side{opacity:0}
#sai-stage.solo .side{--w:min(44vw,500px,var(--room));left:50%}
#sai-stage .cover{width:100%;aspect-ratio:1;border-radius:14px;background:#222 center/cover;box-shadow:0 30px 70px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.06);
  transition:transform .5s cubic-bezier(.3,1.4,.5,1),box-shadow .5s}
#sai-stage.paused .cover{transform:scale(.94);box-shadow:0 16px 40px rgba(0,0,0,.45)}
#sai-stage .meta{margin-top:26px;min-width:0;display:flex;align-items:flex-end;gap:12px}
#sai-stage .meta div{flex:1;min-width:0}
#sai-stage .title{font-size:clamp(20px,2.1vw,30px);font-weight:800;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#sai-stage .artist{margin-top:4px;font-size:clamp(14px,1.3vw,18px);opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#sai-stage .artist button{all:unset;cursor:pointer}
#sai-stage .artist button:is(:hover,:focus-visible){text-decoration:underline}
#sai-stage .add{flex:none;border:0;background:none;color:#fff;opacity:.75;cursor:pointer;padding:4px;border-radius:50%;transition:opacity .2s,transform .2s}
#sai-stage .add:hover{opacity:1;transform:scale(1.1)}
#sai-stage .seek{margin-top:20px;height:16px;display:flex;align-items:center;cursor:pointer}
#sai-stage .seek i{position:relative;display:block;width:100%;height:5px;border-radius:3px;background:rgba(255,255,255,.22);transition:height .15s}
#sai-stage .seek:hover i{height:7px}
#sai-stage .seek b{position:absolute;inset:0;border-radius:3px;background:#fff;transform-origin:0 50%;transform:scaleX(0);will-change:transform}
#sai-stage .seek u{position:absolute;inset:0;will-change:transform;pointer-events:none}
#sai-stage .seek u::after{content:"";position:absolute;left:-6px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:#fff;
  box-shadow:0 2px 6px rgba(0,0,0,.4);opacity:0;transition:opacity .15s}
#sai-stage .seek:hover u::after{opacity:1}
#sai-stage .time{margin-top:6px;display:flex;justify-content:space-between;font-size:12.5px;opacity:.65;font-variant-numeric:tabular-nums}
#sai-stage .ctl{margin-top:14px;display:flex;justify-content:center;align-items:center;gap:30px}
#sai-stage .ctl button{border:0;background:none;color:#fff;cursor:pointer;display:grid;place-items:center;opacity:.85;transition:transform .15s,opacity .2s}
#sai-stage .ctl button:hover{opacity:1;transform:scale(1.08)}
#sai-stage .ctl button:active{transform:scale(.94)}
#sai-stage .vol{margin:16px auto 0;width:62%;display:flex;align-items:center;gap:10px}
#sai-stage .vol button{flex:none;display:grid;place-items:center;padding:4px;border:0;border-radius:50%;background:none;color:#fff;opacity:.75;cursor:pointer;transition:opacity .2s}
#sai-stage .vol button:hover{opacity:1}
#sai-stage .vol .seek{flex:1;margin:0}
#sai-stage .vol .seek:focus-visible{outline:2px solid #fff;outline-offset:4px;border-radius:4px}
#sai-stage .ctl .pp{width:64px;height:64px;border-radius:50%;background:#fff;color:#000;opacity:1;box-shadow:0 8px 24px rgba(0,0,0,.35)}
/* --glow: room on the left for the light around the words; without it the edge cuts it off. */
#sai-stage .lyr{--glow:min(40px,3vw);position:absolute;top:0;bottom:0;left:calc(46% - var(--glow));right:4%;z-index:2;overflow:hidden;will-change:transform;
  /* Nothing under the top bar (64px): its glass is see-through. */
  -webkit-mask-image:linear-gradient(transparent 70px,#000 22%,#000 78%,transparent 100%);mask-image:linear-gradient(transparent 70px,#000 22%,#000 78%,transparent 100%)}
#sai-stage.solo .lyr{display:none}
#sai-stage .lines{position:absolute;left:0;right:0;top:0;padding:0 4% 0 var(--glow);will-change:transform;transition:transform .75s cubic-bezier(.25,.8,.25,1)}
/* Far lines are blurred with a text shadow on transparent text, not with filter: blur, which
   gave every line a layer of its own and cost about 30 frames a second. */
#sai-stage .l{--c:rgba(255,255,255,.34);padding:14px 0;font-size:clamp(26px,2.9vw,46px);font-weight:800;line-height:1.18;letter-spacing:-.015em;cursor:pointer;
  color:var(--c);transform-origin:0 50%;transform:scale(.93);transition:color .5s,text-shadow .6s,transform .6s cubic-bezier(.3,1.3,.5,1),opacity .6s}
#sai-stage .l:dir(rtl){transform-origin:100% 50%}
#sai-stage .l:hover{--c:rgba(255,255,255,.6)}
#sai-stage .l.on{--c:rgba(255,255,255,.5);transform:scale(1)}
#sai-stage .l.past{--c:rgba(255,255,255,.42)}
#sai-stage .l.d2{color:transparent;text-shadow:0 0 1.5px var(--c)}
#sai-stage .l.d3{color:transparent;text-shadow:0 0 4px var(--c);opacity:.8}
#sai-stage .l.far{color:transparent;text-shadow:0 0 6px var(--c);opacity:.55}
#sai-stage .l .w{display:inline-block}
/* Only near the current line: a word that fades by itself inside a line that fades too starts
   its fade again on every frame (all the words of a new song at once: 40 ms a frame). */
#sai-stage .l:not(.d2,.d3,.far) .w{transition:color .35s,transform .35s cubic-bezier(.3,1.6,.5,1)}
#sai-stage .l.on .w.lit{color:#fff;transform:translateY(-2px);text-shadow:0 0 22px rgba(255,255,255,.45)}
#sai-stage .l.gap{font-size:0;padding:18px 0}
#sai-stage .l.gap span{display:inline-block;width:12px;height:12px;margin-right:10px;border-radius:50%;background:rgba(255,255,255,.35);transform:scale(.7);transition:background .4s,transform .4s}
#sai-stage .l.gap.on span{background:#fff;animation:sai-st-dot 1.2s ease-in-out infinite}
#sai-stage .l.gap.on span:nth-child(2){animation-delay:.2s}
#sai-stage .l.gap.on span:nth-child(3){animation-delay:.4s}
@keyframes sai-st-dot{50%{transform:scale(1.1)}}
#sai-stage.unsynced .lyr{overflow:auto;scrollbar-width:none}
#sai-stage.unsynced .lines{position:relative;transform:none!important;padding:22vh 4% 22vh var(--glow)}
#sai-stage.unsynced .l{--c:rgba(255,255,255,.78);color:var(--c);text-shadow:none;transform:none;opacity:1;cursor:default}
#sai-stage .note{position:absolute;z-index:3;left:46%;top:13%;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.5;pointer-events:none}
#sai-stage.solo .note{display:none}
#sai-stage .pop{position:absolute;z-index:5;width:300px;max-height:min(420px,60vh);overflow:auto;padding:6px;border-radius:14px;
  background:rgba(28,28,34,.92);backdrop-filter:blur(20px);box-shadow:0 20px 50px rgba(0,0,0,.5);animation:sai-st-pop .18s ease-out}
@keyframes sai-st-pop{from{opacity:0;transform:translateY(6px) scale(.98)}}
#sai-stage .pop button{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:none;color:#fff;
  font:14px/1.3 var(--encore-body-font-stack,system-ui);text-align:left;cursor:pointer}
#sai-stage .pop button:hover{background:rgba(255,255,255,.1)}
#sai-stage .pop img,#sai-stage .pop .ph{width:36px;height:36px;border-radius:5px;object-fit:cover;flex:none;background:linear-gradient(135deg,#4c2a85,#2a6bd1)}
#sai-stage .pop span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#sai-stage .toast{position:absolute;left:50%;bottom:6%;z-index:6;transform:translateX(-50%);padding:10px 18px;border-radius:20px;background:#fff;color:#000;
  font:600 14px var(--encore-body-font-stack,system-ui);animation:sai-st-pop .2s ease-out}
`;

interface Line { t: number; text: string; words: string[] }
interface Lyrics { synced: boolean; lines: Line[] }

const cache = new Map<string, Lyrics | null>();
/** Remembers a song's lyrics or background; the oldest one goes, so a long session does not grow. */
function remember<T>(map: Map<string, T>, key: string, value: T): void {
  map.set(key, value);
  if (map.size > 100) map.delete(map.keys().next().value!);
}
/** Requests on their way, so that asking ahead and then playing the song is one request. */
const asking = new Map<string, Promise<Lyrics | null | undefined>>();

/**
 * Spotify's own lyrics for a track: the lyrics, null when Spotify says it has none, or
 * undefined when the request failed (not remembered: the caller tries again).
 */
function loadLyrics(uri: string): Promise<Lyrics | null | undefined> {
  if (!uri.startsWith("spotify:track:")) return Promise.resolve(null); // podcasts, local files
  if (cache.has(uri)) return Promise.resolve(cache.get(uri)!);
  let job = asking.get(uri);
  if (!job) {
    job = askLyrics(uri).finally(() => asking.delete(uri));
    asking.set(uri, job);
  }
  return job;
}

async function askLyrics(uri: string): Promise<Lyrics | null | undefined> {
  const id = uri.split(":")[2];
  let out: Lyrics | null = null;
  try {
    const res = await Spicetify.CosmosAsync.get(
      `https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`, null, { "app-platform": "WebPlayer" });
    // CosmosAsync does not throw on HTTP errors; it returns { code, error }. Only 404 means "no lyrics".
    if (res && typeof res === "object" && "code" in res && "error" in res && res.code !== 404) return undefined;
    const ly = res?.lyrics;
    if (ly && Array.isArray(ly.lines) && ly.lines.length) {
      const synced = ly.syncType === "LINE_SYNCED";
      out = {
        synced,
        lines: ly.lines.map((l: any) => {
          const text = String(l.words ?? "").trim();
          return { t: Number(l.startTimeMs) || 0, text: text === "♪" ? "" : text, words: text === "♪" ? [] : text.split(/(\s+)/).filter(Boolean) };
        }),
      };
    }
  } catch {
    return undefined;
  }
  remember(cache, uri, out);
  return out;
}

const pictures = new Map<string, Promise<string | null>>();

/**
 * The cover, shrunk to a tiny picture that is already blurred and darkened: stretched over
 * the window it looks like a heavy blur, but nothing is blurred again on any frame (a CSS
 * blur on a moving full-window layer cost about 100 frames a second). null: the cover
 * could not be read, the caller falls back to a CSS blur.
 */
function backdrop(url: string): Promise<string | null> {
  if (!url) return Promise.resolve(null);
  let job = pictures.get(url);
  if (!job) {
    job = (async () => {
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = url;
        await img.decode();
        const size = 48;
        const c = document.createElement("canvas");
        c.width = c.height = size;
        const g = c.getContext("2d")!;
        g.filter = "blur(4px) saturate(150%) brightness(60%)";
        // Drawn a little larger than the canvas so the blur has no dark edges.
        g.drawImage(img, -8, -8, size + 16, size + 16);
        return c.toDataURL("image/jpeg", 0.9);
      } catch {
        pictures.delete(url); // asked again next time
        return null;
      }
    })();
    remember(pictures, url, job);
  }
  return job;
}

const time = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", html = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

/** The address of a track's cover. */
function coverUrl(item: any): string {
  const m = item?.metadata ?? {};
  const img = m.image_xlarge_url || m.image_large_url || m.image_url || "";
  return img.startsWith("spotify:image:") ? `https://i.scdn.co/image/${img.split(":")[2]}` : img;
}

/** The artists of a track, each with its page when it has one (local files do not). */
export function artistsOf(item: any): { name: string; path: string }[] {
  const list: any[] = item?.artists?.length ? item.artists : [{ name: item?.metadata?.artist_name, uri: item?.metadata?.artist_uri }];
  return list.filter((a) => a?.name).map((a) => {
    const id = /^spotify:artist:(\w+)$/.exec(a.uri ?? "")?.[1];
    return { name: String(a.name), path: id ? `/artist/${id}` : "" };
  });
}

/** A bar with a knob (0..1). Both move by transform only: no layout on every frame. */
function slider(onMove: (f: number) => void, onDone: (f: number) => void) {
  const box = el("div", "seek", "<i><b></b><u></u></i>");
  const bar = box.querySelector("b")!;
  const knob = box.querySelector("u")!;
  let shown = -1;
  const me = {
    box,
    dragging: false,
    show(f: number) {
      if (Math.abs(f - shown) < 0.0004) return;
      shown = f;
      bar.style.transform = `scaleX(${f})`;
      knob.style.transform = `translateX(${(f * 100).toFixed(2)}%)`;
    },
  };
  const at = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    me.show(f);
    return f;
  };
  box.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    me.dragging = true;
    box.setPointerCapture(e.pointerId);
    onMove(at(e));
  });
  box.addEventListener("pointermove", (e) => { if (me.dragging) onMove(at(e)); });
  box.addEventListener("pointerup", (e) => {
    if (!me.dragging) return;
    me.dragging = false;
    onDone(at(e));
  });
  box.addEventListener("pointercancel", () => { me.dragging = false; });
  return me;
}

let close: (() => void) | null = null;

function openStage(): void {
  if (close) return;
  const P = Spicetify.Player;
  const root = el("div");
  root.id = "sai-stage";
  const bgA = el("div", "bg");
  const bgB = el("div", "bg b");
  const xBtn = el("button", "x", ICON.close);
  xBtn.title = tr("close");
  // Real full screen (like F11): the whole window, no system bars.
  const fsBtn = el("button", "x fs");
  let weMadeFull = false;
  const showFull = () => {
    const on = !!document.fullscreenElement;
    fsBtn.innerHTML = on ? ICON.unfull : ICON.full;
    fsBtn.title = tr(on ? "unfull" : "full");
  };
  showFull();
  fsBtn.onclick = async () => {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); weMadeFull = false; }
      else { await document.body.requestFullscreen(); weMadeFull = true; } // Spotify allows <body> only
    } catch { /* Spotify refused: nothing to do */ }
  };
  addEventListener("fullscreenchange", showFull);
  const side = el("div", "side");
  const cover = el("div", "cover");
  const meta = el("div", "meta");
  const metaText = el("div");
  const title = el("div", "title");
  const artist = el("div", "artist");
  const add = el("button", "add", ICON.add);
  add.title = tr("add");
  metaText.append(title, artist);
  meta.append(metaText, add);
  const length = () => P.getDuration?.() || 0;
  const seek = slider((f) => { tNow.data = time(f * length()); }, (f) => { P.seek(f * length()); active = -2; });
  const times = el("div", "time", "<span></span><span></span>");
  // The text itself is changed, never its element's content: new nodes make the browser check the
  // styles of the whole page again (its :has() rules), 14 ms every second.
  const [tNow, tAll] = Array.from(times.children, (span) => span.appendChild(new Text())) as [Text, Text];
  const ctl = el("div", "ctl");
  const prev = el("button", "", ICON.prev);
  const pp = el("button", "pp");
  const next = el("button", "", ICON.next);
  prev.title = tr("prev");
  next.title = tr("next");
  ctl.append(prev, pp, next);
  // Volume. Spotify's own value is read on every frame, so a change made anywhere shows here.
  // After our own change it is trusted again once it has caught up (another device answers late).
  const vol = el("div", "vol");
  const speaker = el("button");
  let wanted = -1;
  let wantedAt = 0;
  let sending = 0;
  let loud = 0.5; // what "unmute" goes back to
  const setVolume = (v: number) => {
    wanted = Math.min(1, Math.max(0, v));
    wantedAt = performance.now();
    // Dragging and the wheel fire all the time: one request in 80 ms, always with the newest value.
    sending ||= window.setTimeout(() => { sending = 0; P.setVolume(wanted); }, 80);
  };
  const volume = slider(setVolume, setVolume);
  const volBox = volume.box;
  volBox.tabIndex = 0;
  volBox.setAttribute("role", "slider");
  volBox.setAttribute("aria-label", tr("volume"));
  volBox.setAttribute("aria-valuemin", "0");
  volBox.setAttribute("aria-valuemax", "100");
  const showVolume = () => {
    const real = Number(P.getVolume?.() ?? 0);
    if (wanted >= 0 && !volume.dragging && !sending && (Math.abs(real - wanted) < 0.01 || performance.now() - wantedAt > 2000)) wanted = -1;
    const v = wanted >= 0 ? wanted : real;
    if (v > 0 && !volume.dragging) loud = v;
    if (!volume.dragging) volume.show(v);
    const want = v <= 0 ? "muted" : v < 0.5 ? "quiet" : "loud";
    if (speaker.dataset.icon !== want) {
      speaker.dataset.icon = want;
      speaker.innerHTML = ICON[want];
      speaker.title = tr(v <= 0 ? "unmute" : "mute");
    }
    const percent = String(Math.round(v * 100));
    if (volBox.getAttribute("aria-valuenow") !== percent) volBox.setAttribute("aria-valuenow", percent);
    return v;
  };
  // Not Spicetify's toggleMute: it presses a button that Spotify no longer has.
  speaker.onclick = () => setVolume(showVolume() > 0 ? 0 : loud);
  volBox.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[e.key];
    if (!step || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return; // Ctrl + arrow is Spotify's
    e.preventDefault();
    e.stopPropagation();
    setVolume(showVolume() + step);
  });
  vol.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (e.deltaY) setVolume(showVolume() - Math.sign(e.deltaY) * 0.05);
  }, { passive: false });
  vol.append(speaker, volBox);
  side.append(cover, meta, seek.box, times, ctl, vol);
  const lyr = el("div", "lyr");
  const list = el("div", "lines");
  const note = el("div", "note");
  lyr.append(list);
  root.append(bgA, bgB, el("div", "shade"), xBtn, fsBtn, side, lyr, note);
  // Inside Spotify's own top container: #main is a layer of its own (isolation), so the top bar
  // can only rise above the view when both live in it.
  (document.querySelector(".Root__top-container") ?? document.body).append(root);
  document.documentElement.setAttribute("data-sai-stage", "");

  let alive = true;
  let uri = "";
  let lyrics: Lyrics | null = null;
  let rows: HTMLElement[] = [];
  /** Per line: its word elements and the moment each lights up (worked out once). */
  let words: { els: HTMLElement[]; at: number[] }[] = [];
  let lit = 0;
  let active = -2;
  let fresh = false;

  // --- idle: the top bar, the close button and the cursor leave after a few quiet seconds
  let idleTimer = 0;
  const wake = () => {
    document.documentElement.removeAttribute("data-sai-stage-idle");
    clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => { if (!root.querySelector(".pop")) document.documentElement.setAttribute("data-sai-stage-idle", ""); }, IDLE_MS);
  };
  const onKey = (e: KeyboardEvent) => {
    // Esc closes one thing at a time: the menu, then full screen, then stage mode.
    if (e.key === "Escape") {
      e.stopPropagation();
      if (root.querySelector(".pop")) root.querySelector(".pop")!.remove();
      else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else stop();
      return;
    }
    wake();
  };
  addEventListener("mousemove", wake, true);
  addEventListener("keydown", onKey, true);
  wake();

  // --- track
  // The two places of the left part: beside the lyrics, or in the middle without them. It is put
  // there at once and fades in; while songs are skipped quickly it waits for the last one.
  let changedAt = 0;
  let placed = false;
  let turn = 0;
  root.classList.add("wait"); // the place is not known yet: do not show the left part in the wrong one
  setTimeout(() => root.classList.remove("wait"), 1000);
  const place = (solo: boolean) => {
    const moved = root.classList.contains("solo") !== solo || root.classList.contains("wait");
    root.classList.remove("wait");
    root.classList.toggle("solo", solo);
    if (moved) side.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    if (placed && !solo) lyr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    placed = true;
  };
  /** The next two songs and the one before: lyrics and background ready before they play. */
  const prepare = () => {
    const near = [...(P.data?.nextItems ?? []).slice(0, 2), ...(P.data?.previousItems ?? []).slice(-1)];
    for (const item of near) {
      if (!item?.uri?.startsWith("spotify:track:")) continue;
      void loadLyrics(item.uri);
      void backdrop(coverUrl(item));
    }
  };
  const showTrack = async () => {
    const item = P.data?.item;
    const now = item?.uri ?? "";
    if (!now || now === uri) return;
    uri = now;
    const mine = ++turn; // not the uri: skipping there and back would show the song twice
    const t = performance.now();
    const fast = t - changedAt < 700;
    changedAt = t;
    const m = item.metadata ?? {};
    const url = coverUrl(item);
    cover.style.backgroundImage = url ? `url("${url}")` : "";
    void backdrop(url).then((pic) => {
      if (!alive || !url || uri !== now) return;
      for (const bg of [bgA, bgB]) {
        bg.style.backgroundImage = `url("${pic ?? url}")`;
        bg.classList.toggle("raw", !pic);
      }
    });
    title.textContent = m.title ?? item.name ?? "";
    artist.replaceChildren(...artistsOf(item).flatMap(({ name, path }, k) => {
      const one = el(path ? "button" : "span");
      one.textContent = name;
      if (path) one.onclick = () => { stop(); Spicetify.Platform.History.push(path); };
      return k ? [", ", one] : [one];
    }));
    root.querySelector(".pop")?.remove();
    list.replaceChildren();
    list.style.transform = "";
    if (root.classList.contains("unsynced")) lyr.scrollTop = 0; // only then: it costs a layout
    rows = [];
    words = [];
    active = -2;
    note.textContent = "";
    lyrics = null;
    if (fast) {
      await new Promise((r) => setTimeout(r, 400));
      if (!alive || mine !== turn) return;
    }
    let got = await loadLyrics(uri);
    // A failed request (often right after a quick track change) is tried again a few times.
    for (let tries = 0; got === undefined && tries < 4; tries++) {
      await new Promise((r) => setTimeout(r, 1500 * (tries + 1)));
      if (!alive || mine !== turn) return;
      got = await loadLyrics(uri);
    }
    if (!alive || mine !== turn) return;
    got ??= null;
    lyrics = got;
    place(!got);
    prepare();
    root.classList.toggle("unsynced", !!got && !got.synced);
    if (!got) return;
    if (!got.synced) note.textContent = tr("unsynced");
    rows = got.lines.map((line, k) => {
      const row = el("div", "l");
      const els: HTMLElement[] = [];
      const at: number[] = [];
      if (!line.text) {
        row.classList.add("gap");
        row.innerHTML = "<span></span><span></span><span></span>";
      } else {
        // Spotify gives no word timing: the line's time is shared by the length of each
        // word, at most 450 ms a letter, so a long pause does not stretch the words.
        const end = got.lines[k + 1]?.t ?? line.t + 5000;
        const chars = line.text.length || 1;
        const span = Math.min(end - line.t, chars * 450) * 0.92;
        let acc = 0;
        row.dir = "auto";
        for (const w of line.words) {
          acc += w.length;
          if (!w.trim()) { row.append(" "); continue; }
          const node = el("span", "w");
          node.textContent = w;
          row.append(node);
          els.push(node);
          at.push(line.t + ((acc - w.length) / chars) * span);
        }
      }
      words.push({ els, at });
      if (got.synced) row.addEventListener("click", () => { P.seek(line.t); active = -2; });
      return row;
    });
    list.append(...rows);
    fresh = true;
    follow(P.getProgress?.() ?? 0);
  };

  // --- the current line and its words
  const follow = (pos: number) => {
    if (!lyrics?.synced || !rows.length) return;
    const lines = lyrics.lines;
    let i = -1;
    for (let lo = 0, hi = lines.length - 1; lo <= hi;) {
      const mid = (lo + hi) >> 1;
      if (lines[mid]!.t <= pos + 150) { i = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (i !== active) {
      const was = active;
      active = i;
      if (was >= 0) for (const w of words[was]?.els ?? []) w.classList.remove("lit");
      lit = 0;
      rows.forEach((row, k) => {
        const d = Math.abs(k - i);
        row.classList.toggle("on", k === i);
        row.classList.toggle("past", k < i);
        row.classList.toggle("d2", d === 2);
        row.classList.toggle("d3", d >= 3 && d <= 4);
        row.classList.toggle("far", d > 4);
      });
      const target = rows[Math.max(0, i)]!;
      const y = lyr.clientHeight * 0.38 - target.offsetTop - target.offsetHeight / 2;
      list.style.transition = fresh ? "none" : ""; // a new song stands in its place at once
      fresh = false;
      list.style.transform = `translateY(${y}px)`;
    }
    // Words light up one by one; only the next unlit ones are touched.
    const line = i >= 0 ? words[i] : undefined;
    if (line) {
      let n = 0;
      while (n < line.at.length && pos + 120 >= line.at[n]!) n++;
      if (n !== lit) {
        for (let k = Math.min(n, lit); k < Math.max(n, lit); k++) line.els[k]!.classList.toggle("lit", k < n);
        lit = n;
      }
    }
  };

  // --- the frame loop: seek bar, times, lyrics
  const frame = () => {
    if (!alive) return;
    const pos = P.getProgress?.() ?? 0;
    const dur = P.getDuration?.() || P.data?.item?.duration?.milliseconds || 0;
    // Only what changed is written: text once a second, classes on change.
    if (!seek.dragging) {
      seek.show(dur ? Math.min(1, pos / dur) : 0);
      const now = time(pos);
      if (tNow.data !== now) tNow.data = now;
    }
    const all = time(dur);
    if (tAll.data !== all) tAll.data = all;
    showVolume();
    const paused = !P.isPlaying?.();
    const want = paused ? "play" : "pause";
    if (pp.dataset.icon !== want) {
      root.classList.toggle("paused", paused);
      pp.dataset.icon = want;
      pp.innerHTML = ICON[want];
      pp.title = tr(want);
    }
    follow(pos);
    requestAnimationFrame(frame);
  };

  // --- controls
  pp.onclick = () => P.togglePlay();
  prev.onclick = () => P.back();
  next.onclick = () => P.next();
  add.onclick = (e) => { e.stopPropagation(); void addMenu(root, add, () => uri); };
  root.addEventListener("click", (e) => { if (!(e.target as HTMLElement).closest(".pop")) root.querySelector(".pop")?.remove(); });
  xBtn.onclick = () => stop();

  const onSong = () => void showTrack();
  P.addEventListener?.("songchange", onSong);
  const poll = setInterval(onSong, 1000); // in case the event is missed
  void showTrack();
  requestAnimationFrame(frame);

  const stop = () => {
    if (!alive) return;
    alive = false;
    close = null;
    clearTimeout(idleTimer);
    clearInterval(poll);
    P.removeEventListener?.("songchange", onSong);
    removeEventListener("mousemove", wake, true);
    removeEventListener("keydown", onKey, true);
    removeEventListener("fullscreenchange", showFull);
    // Leaving stage mode leaves the full screen it entered.
    if (weMadeFull && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    document.documentElement.removeAttribute("data-sai-stage-idle");
    document.documentElement.removeAttribute("data-sai-stage");
    root.classList.add("leaving");
    setTimeout(() => root.remove(), 300);
  };
  close = stop;
}

/** A small list of playlists the user can add to; Liked Songs first. */
async function addMenu(root: HTMLElement, anchor: HTMLElement, current: () => string): Promise<void> {
  root.querySelector(".pop")?.remove();
  const pop = el("div", "pop");
  const r = anchor.getBoundingClientRect();
  pop.style.left = `${Math.min(innerWidth - 316, r.left)}px`;
  pop.style.bottom = `${innerHeight - r.top + 8}px`;
  root.append(pop);
  const toast = (text: string) => {
    root.querySelector(".toast")?.remove();
    const t = el("div", "toast");
    t.textContent = text;
    root.append(t);
    setTimeout(() => t.remove(), 2200);
  };
  const item = (name: string, img: string, go: () => Promise<unknown>) => {
    const b = el("button");
    b.append(img ? Object.assign(el("img"), { src: img, alt: "" }) : el("i", "ph"), Object.assign(el("span"), { textContent: name }));
    b.onclick = async (e) => {
      e.stopPropagation();
      pop.remove();
      try { await go(); toast(tr("added", name)); } catch { toast(tr("failed")); }
    };
    pop.append(b);
  };
  const P = Spicetify.Platform;
  item(tr("liked"), "", () => P.LibraryAPI.add({ uris: [current()] }));
  try {
    const rootList = await P.RootlistAPI.getContents();
    const flat: any[] = [];
    const walk = (items: any[]) => items.forEach((i) => (i.type === "folder" ? walk(i.items ?? []) : flat.push(i)));
    walk(rootList.items ?? []);
    const mine = flat.filter((p) => p.type === "playlist" && (p.canAdd ?? p.isOwnedBySelf));
    for (const p of mine) {
      const img = p.images?.[0]?.url ?? "";
      const url = img.startsWith("spotify:image:") ? `https://i.scdn.co/image/${img.split(":")[2]}` : img;
      item(p.name ?? "", url, () => P.PlaylistAPI.add(p.uri, [current()], { after: "end" }));
    }
    if (!mine.length) pop.append(Object.assign(el("div"), { textContent: tr("empty"), style: "padding:10px;opacity:.6;font-size:13px" }));
  } catch {
    // only Liked Songs then
  }
}

/** The button in the top bar, next to AI Playlists. Returns a function that removes it. */
export function stageButton(): () => void {
  const style = document.createElement("style");
  style.id = "sai-stage-style";
  style.textContent = STYLE;
  document.head.append(style);
  const btn = document.createElement("button");
  btn.id = "sai-stage-btn";
  btn.innerHTML = ICON.stage;
  btn.title = tr("open");
  btn.setAttribute("aria-label", tr("open"));
  btn.onclick = () => (close ? close() : openStage());
  const put = () => {
    const link = document.querySelector(NAV);
    (link?.closest(".custom-navlinks-scrollable_container") ?? link)?.insertAdjacentElement("afterend", btn);
  };
  let tries = 0;
  const timer = setInterval(() => {
    if (document.querySelector(NAV)) { put(); clearInterval(timer); } else if (++tries > 120) clearInterval(timer);
  }, 500);
  // Spotify redraws its top bar now and then: put the button back.
  const keep = setInterval(() => { if (!btn.isConnected && document.querySelector(NAV)) put(); }, 3000);
  return () => { clearInterval(timer); clearInterval(keep); close?.(); btn.remove(); style.remove(); };
}
