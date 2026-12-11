// Updates without the installer. The owner publishes a GitHub release; this asks GitHub now
// and then which release is the latest. When it is newer than the running code, the files of
// that release's commit (the startup extension, the app page, the theme stylesheet) are
// downloaded from the repository at that tag, checked against a manifest signed with the
// owner's Ed25519 key, and kept in this Spotify's IndexedDB. From the next start (or at once
// with "Restart now") the kept code runs instead of the installed copy. A release that also
// changes what only the installer can change (pinned Spotify / Spicetify versions, colours,
// the app's manifest) is not downloaded: it shows how to run the installer on each system.
// Decision 35.

declare const __VERSION__: string;
declare const __INSTALL_HASH__: string;

/** Version of the code that is running now. */
export const VERSION: string = typeof __VERSION__ === "string" ? __VERSION__ : "0.0.0";
const INSTALL_HASH: string = typeof __INSTALL_HASH__ === "string" ? __INSTALL_HASH__ : "";

const REPO = "ganfay/spotify-ai";
/** The owner's release key (Ed25519, raw 32 bytes). The private half never leaves his computer. */
export const PUBLIC_KEY = "EApA+by0yUV94FdX88Xr9SeUp95RBx2i3UREY4HACVQ=";

const FLAG = "spotify-ai:update";
const BAD = "spotify-ai:update-bad";
const CHECKED = "spotify-ai:update-checked";
const SHOWN = "spotify-ai:update-shown";
const FOUND = "spotify-ai:update-found";
const DB = "spotify-ai-update";

/** The signed list of a release's files: their SHA-256 (hex) and the hash of what only the installer changes. */
export interface Manifest { version: string; core: string; app: string; css: string; install: string }
interface Bundle { version: string; core: string; app: string; css: string; notes: string }
/** What the running page shares between the startup extension and the app page (the app's render() reads it). */
interface Shared { running: boolean; version: string; app?: () => unknown }

const w = window as unknown as { __saiUpd?: Shared; Spicetify?: any };

// ---- Pure helpers (tested) ----

/** Whether version a is newer than b ("v0.3.0", "0.2.1"; only numbers count). */
export function newer(a: string, b: string): boolean {
  const p = (v: string) => v.replace(/^v/, "").split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

export async function sha256(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const b64 = (s: string) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));

/** Checks the manifest's signature and shape; returns it, or null when anything is off. */
export async function verifyManifest(text: string, signature: string, key = PUBLIC_KEY): Promise<Manifest | null> {
  try {
    const k = await crypto.subtle.importKey("raw", b64(key), { name: "Ed25519" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("Ed25519", k, b64(signature), new TextEncoder().encode(text));
    if (!ok) return null;
    const m = JSON.parse(text) as Manifest;
    const hex = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
    return typeof m.version === "string" && hex(m.core) && hex(m.app) && hex(m.css) && hex(m.install) ? m : null;
  } catch {
    return null;
  }
}

// ---- Storage of the downloaded code ----

function db(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function store(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<any> {
  const d = await db();
  return new Promise((ok, fail) => {
    const req = fn(d.transaction("files", mode).objectStore("files"));
    req.onsuccess = () => { ok(req.result); d.close(); };
    req.onerror = () => { fail(req.error); d.close(); };
  });
}
const loadBundle = (): Promise<Bundle | undefined> => store("readonly", (s) => s.get("bundle"));
const saveBundle = (b: Bundle) => store("readwrite", (s) => s.put(b, "bundle"));
const dropBundle = () => store("readwrite", (s) => s.delete("bundle")).catch(() => {});

// ---- Start: run the downloaded code when there is a newer one ----

/**
 * Runs `main` (this code's own start), or, when a newer downloaded version is kept, that
 * version's code instead. Costs one storage read when there is nothing downloaded.
 * When the downloaded code fails to start, it is marked bad and this code starts after all.
 */
export function boot(main: () => void): void {
  // This is the downloaded code itself, started by an older copy: just start.
  if (w.__saiUpd?.running) { main(); return; }
  const want = localStorage.getItem(FLAG);
  if (!want || !newer(want, VERSION) || localStorage.getItem(BAD) === want) {
    // Spotify was reinstalled with this or a newer version: the kept copy is not needed.
    if (want) { localStorage.removeItem(FLAG); void dropBundle(); }
    main();
    return;
  }
  loadBundle()
    .then((b) => {
      if (!b || b.version !== want) throw new Error("the kept update is missing");
      let page: (() => unknown) | null = null;
      // The app page asks for this when it is opened; its code is read only then.
      const app = () => {
        page ??= (0, eval)(`(function(){${b.app}\n;return function(){return __aiPlaylists.render()}})()`) as () => unknown;
        return page!();
      };
      w.__saiUpd = { running: true, version: b.version, app };
      useStylesheet(b.css);
      (0, eval)(b.core);
    })
    .catch((e) => {
      console.warn("[spotify-ai] the downloaded update did not start, using the installed one:", e);
      localStorage.setItem(BAD, want);
      localStorage.removeItem(FLAG);
      delete w.__saiUpd;
      document.getElementById("sai-theme-update")?.remove();
      document.querySelectorAll<HTMLLinkElement>("link[href$='user.css']").forEach((l) => (l.disabled = false));
      main();
    });
}

/** The theme stylesheet of the downloaded version takes the place of the installed one. */
function useStylesheet(css: string) {
  const put = () => {
    const link = document.querySelector<HTMLLinkElement>("link[href$='user.css']");
    const style = document.createElement("style");
    style.id = "sai-theme-update";
    style.textContent = css;
    if (link) { link.after(style); link.disabled = true; }
    else document.head.appendChild(style);
  };
  if (document.head) put();
  else addEventListener("DOMContentLoaded", put, { once: true });
}

// ---- Looking for a new release ----

const raw = (tag: string, path: string) => `https://raw.githubusercontent.com/${REPO}/${encodeURIComponent(tag)}/agent/release/${path}`;

async function get(url: string): Promise<{ text: string; bytes: ArrayBuffer }> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const bytes = await r.arrayBuffer();
  return { text: new TextDecoder().decode(bytes), bytes };
}

type Found = { kind: "ready" | "installer"; version: string; notes: string; url: string };

/** Asks GitHub for the latest release and, when it is newer, gets it ready. Never throws. */
export async function check(): Promise<Found | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) return null;
    const rel = (await r.json()) as { tag_name?: string; body?: string; html_url?: string };
    const tag = rel.tag_name ?? "";
    if (!tag || !newer(tag, VERSION) || localStorage.getItem(BAD) === tag.replace(/^v/, "")) return null;
    const notes = String(rel.body ?? "").slice(0, 1200);
    const url = rel.html_url ?? `https://github.com/${REPO}/releases`;
    const [m, sig] = await Promise.all([get(raw(tag, "update.json")), get(raw(tag, "update.sig"))]);
    const manifest = await verifyManifest(m.text, sig.text);
    // Not signed by the owner, or not this release: ignore it completely.
    if (!manifest || manifest.version !== tag.replace(/^v/, "")) return null;
    if (INSTALL_HASH && manifest.install !== INSTALL_HASH) return { kind: "installer", version: manifest.version, notes, url };
    if (localStorage.getItem(FLAG) === manifest.version) return { kind: "ready", version: manifest.version, notes, url };
    const [core, app, css] = await Promise.all([get(raw(tag, "spotify-ai-core.js")), get(raw(tag, "ai-playlists/index.js")), get(raw(tag, "theme/user.css"))]);
    if ((await sha256(core.bytes)) !== manifest.core || (await sha256(app.bytes)) !== manifest.app || (await sha256(css.bytes)) !== manifest.css) return null;
    await saveBundle({ version: manifest.version, core: core.text, app: app.text, css: css.text, notes });
    localStorage.setItem(FLAG, manifest.version);
    return { kind: "ready", version: manifest.version, notes, url };
  } catch (e) {
    console.warn("[spotify-ai] update check:", e);
    return null;
  }
}

// ---- The chip in the top bar and its panel ----

const TEXT: Record<string, Record<string, string>> = {
  en: {
    ready: "Update ready", installer: "Update", title: "Version {v} is here", whatsNew: "What's new",
    readyText: "Downloaded and checked. Restart the window now, or it switches by itself the next time you open Spotify.",
    restart: "Restart now", later: "Later", all: "All changes on GitHub",
    installerText: "This version also changes Spotify's patching (Spicetify or the pinned versions), so it needs the installer once. Your settings stay.",
    copy: "Copy", copied: "Copied", done: "Spotify AI is updated to {v}",
    win: "Press Win+R, paste this and press Enter:", mac: "Open Terminal (Cmd+Space, type Terminal), paste this and press Enter:", linux: "Open a terminal, paste this and press Enter:",
  },
  uk: {
    ready: "Оновлення готове", installer: "Оновлення", title: "Вийшла версія {v}", whatsNew: "Що нового",
    readyText: "Завантажено й перевірено. Перезапусти вікно зараз або воно саме перейде на нову версію, коли наступного разу відкриєш Spotify.",
    restart: "Перезапустити", later: "Пізніше", all: "Усі зміни на GitHub",
    installerText: "Ця версія змінює й саму підготовку Spotify (Spicetify або закріплені версії), тому потрібен інсталятор один раз. Налаштування збережуться.",
    copy: "Копіювати", copied: "Скопійовано", done: "Spotify AI оновлено до {v}",
    win: "Натисни Win+R, встав це і натисни Enter:", mac: "Відкрий Термінал (Cmd+Пробіл, введи Terminal), встав це і натисни Enter:", linux: "Відкрий термінал, встав це і натисни Enter:",
  },
  ru: {
    ready: "Обновление готово", installer: "Обновление", title: "Вышла версия {v}", whatsNew: "Что нового",
    readyText: "Скачано и проверено. Перезапусти окно сейчас или оно само перейдёт на новую версию при следующем запуске Spotify.",
    restart: "Перезапустить", later: "Позже", all: "Все изменения на GitHub",
    installerText: "Эта версия меняет и саму подготовку Spotify (Spicetify или закреплённые версии), поэтому нужен установщик один раз. Настройки сохранятся.",
    copy: "Копировать", copied: "Скопировано", done: "Spotify AI обновлён до {v}",
    win: "Нажми Win+R, вставь это и нажми Enter:", mac: "Открой Терминал (Cmd+Пробел, введи Terminal), вставь это и нажми Enter:", linux: "Открой терминал, вставь это и нажми Enter:",
  },
  de: {
    ready: "Update bereit", installer: "Update", title: "Version {v} ist da", whatsNew: "Was ist neu",
    readyText: "Heruntergeladen und geprüft. Starte das Fenster jetzt neu, sonst wechselt es beim nächsten Öffnen von Spotify von selbst.",
    restart: "Jetzt neu starten", later: "Später", all: "Alle Änderungen auf GitHub",
    installerText: "Diese Version ändert auch die Vorbereitung von Spotify (Spicetify oder die festen Versionen), daher braucht es einmal den Installer. Deine Einstellungen bleiben.",
    copy: "Kopieren", copied: "Kopiert", done: "Spotify AI ist auf {v} aktualisiert",
    win: "Drücke Win+R, füge das ein und drücke Enter:", mac: "Öffne das Terminal (Cmd+Leertaste, Terminal eingeben), füge das ein und drücke Enter:", linux: "Öffne ein Terminal, füge das ein und drücke Enter:",
  },
};

function language(): string {
  let chosen = "auto";
  try { chosen = JSON.parse(localStorage.getItem("spotify-ai:settings") || "{}").language || "auto"; } catch { /* default */ }
  const s = w.Spicetify;
  const code = (chosen !== "auto" ? chosen : String(s?.Locale?.getLocale?.() ?? navigator.language ?? "en")).slice(0, 2).toLowerCase();
  return code in TEXT ? code : "en";
}
const tr = (key: string, v = "") => (TEXT[language()]![key] ?? TEXT.en![key] ?? key).replace("{v}", v);

const COMMANDS = {
  win: `powershell -NoExit -c "irm https://raw.githubusercontent.com/${REPO}/main/install.ps1 | iex"`,
  mac: `curl -fsSL https://raw.githubusercontent.com/${REPO}/main/install.sh | bash`,
  linux: `curl -fsSL https://raw.githubusercontent.com/${REPO}/main/install.sh | bash`,
};
function system(): keyof typeof COMMANDS {
  const os = String(w.Spicetify?.Platform?.operatingSystem ?? navigator.platform ?? "").toLowerCase();
  return os.includes("win") ? "win" : os.includes("mac") || os.includes("os x") || os.includes("darwin") ? "mac" : "linux";
}

export const UPDATE_STYLE = `
#sai-update-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;margin:0 8px;border-radius:14px;white-space:nowrap;font:700 12.5px/1 var(--encore-body-font-stack,system-ui,sans-serif);color:#0b0b0f;background:linear-gradient(135deg,#9ff0c4,#5fd39a);border:0;cursor:pointer;flex:none;box-shadow:0 0 0 0 #5fd39a88;animation:sai-update-ring 2.6s ease-out 3;-webkit-app-region:no-drag}
#sai-update-chip.installer{background:linear-gradient(135deg,#ffe3a6,#f4b860)}
#sai-update-chip:hover{filter:brightness(1.08)}
#sai-update-chip svg{width:14px;height:14px}
@keyframes sai-update-ring{0%{box-shadow:0 0 0 0 #5fd39a88}80%,100%{box-shadow:0 0 0 10px #5fd39a00}}
#sai-update-panel{position:fixed;z-index:2147483005;width:380px;max-width:calc(100vw - 24px);padding:18px;border-radius:16px;background:#16161dF2;color:#f3f3f7;border:1px solid #ffffff1f;box-shadow:0 20px 60px #000b;font:400 13.5px/1.5 var(--encore-body-font-stack,system-ui,sans-serif);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
#sai-update-panel h3{margin:0 0 6px;font-size:17px;font-weight:800}
#sai-update-panel p{margin:0 0 12px;color:#c9c9d4}
#sai-update-panel .notes{max-height:150px;overflow:auto;white-space:pre-wrap;margin:0 0 12px;padding:10px 12px;border-radius:10px;background:#ffffff0d;color:#dcdce4;font-size:12.5px}
#sai-update-panel .row+.label{margin-top:16px}
#sai-update-panel .label{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#9a9aa8;margin:0 0 6px}
#sai-update-panel .os{display:flex;gap:6px;margin:0 0 8px}
#sai-update-panel .os button{height:26px;padding:0 10px;border-radius:13px;border:1px solid #ffffff26;background:transparent;color:#e6e6ee;font:600 12px/1 inherit;cursor:pointer}
#sai-update-panel .os button.on{background:#fff;color:#111;border-color:#fff}
#sai-update-panel code{display:block;padding:10px 12px;border-radius:10px;background:#000a;color:#bdf5d6;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;word-break:break-all;user-select:all}
#sai-update-panel .row{display:flex;gap:8px;align-items:center;margin-top:14px}
#sai-update-panel .row .main{height:34px;padding:0 16px;border-radius:17px;border:0;background:#fff;color:#111;font:700 13px/1 inherit;cursor:pointer}
#sai-update-panel .row .ghost{height:34px;padding:0 14px;border-radius:17px;border:1px solid #ffffff33;background:transparent;color:#eee;font:600 13px/1 inherit;cursor:pointer}
#sai-update-panel .row a{margin-left:auto;color:#9a9aa8;font-size:12px}
`;

const ICON = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13h10"/></svg>`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

/** The panel under the chip: what is new, and how to switch (restart, or the installer for this system). */
function panel(found: Found, chip: HTMLElement): () => void {
  const box = el("div", { id: "sai-update-panel" });
  box.append(el("h3", {}, tr("title", found.version)));
  if (found.kind === "ready") {
    box.append(el("p", {}, tr("readyText")));
  } else {
    box.append(el("p", {}, tr("installerText")));
    const tabs = el("div", { className: "os" });
    const hint = el("p");
    hint.style.margin = "0 0 6px";
    const code = el("code");
    const copy = el("button", { className: "ghost" }, tr("copy"));
    let os = system();
    const show = () => {
      hint.textContent = tr(os);
      code.textContent = COMMANDS[os];
      tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.os === os));
    };
    for (const [key, name] of [["win", "Windows"], ["mac", "macOS"], ["linux", "Linux"]] as const) {
      const b = el("button", {}, name);
      b.dataset.os = key;
      b.onclick = () => { os = key; show(); };
      tabs.append(b);
    }
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(COMMANDS[os]); copy.textContent = tr("copied"); setTimeout(() => (copy.textContent = tr("copy")), 1500); } catch { /* select by hand */ }
    };
    show();
    box.append(tabs, hint, code);
    box.append(el("div", { className: "row" }, copy, el("a", { href: found.url, target: "_blank" }, tr("all"))));
  }
  if (found.notes.trim()) box.append(el("div", { className: "label" }, tr("whatsNew")), el("div", { className: "notes" }, found.notes.trim()));
  if (found.kind === "ready") {
    const restart = el("button", { className: "main" }, tr("restart"));
    restart.onclick = () => location.reload();
    const later = el("button", { className: "ghost" }, tr("later"));
    box.append(el("div", { className: "row" }, restart, later, el("a", { href: found.url, target: "_blank" }, tr("all"))));
    later.onclick = () => close();
  }
  document.body.append(box);
  const r = chip.getBoundingClientRect();
  box.style.top = `${r.bottom + 10}px`;
  box.style.left = `${Math.max(12, Math.min(innerWidth - box.offsetWidth - 12, r.right - box.offsetWidth))}px`;
  const outside = (e: MouseEvent) => { if (!box.contains(e.target as Node) && !chip.contains(e.target as Node)) close(); };
  const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  setTimeout(() => addEventListener("mousedown", outside), 0);
  addEventListener("keydown", esc);
  const close = () => { box.remove(); removeEventListener("mousedown", outside); removeEventListener("keydown", esc); };
  return close;
}

/** Puts the chip in the top bar, next to "What's New" (and keeps it there when Spotify redraws the bar). */
function chip(found: Found): void {
  document.getElementById("sai-update-chip")?.remove();
  const b = el("button", { id: "sai-update-chip", className: found.kind === "installer" ? "installer" : "" });
  b.innerHTML = ICON;
  b.append(`${tr(found.kind)} · v${found.version}`);
  let close: (() => void) | null = null;
  b.onclick = () => {
    if (close && document.getElementById("sai-update-panel")) { close(); close = null; return; }
    close = panel(found, b);
  };
  const place = () => {
    if (b.isConnected) return;
    const anchor = document.querySelector("button[aria-label=\"What's New\"]")?.parentElement ?? document.querySelector(".main-actionButtons");
    if (anchor) anchor.before(b);
  };
  place();
  setInterval(place, 2000);
}

/** Looks for updates: soon after the start (not at once: Spotify is busy then), then every six hours. */
export function startUpdater(): void {
  const style = el("style", { id: "sai-update-style" }, UPDATE_STYLE);
  document.head.append(style);
  // Just switched to a downloaded version: say so once.
  if (w.__saiUpd?.running && localStorage.getItem(SHOWN) !== VERSION) {
    localStorage.setItem(SHOWN, VERSION);
    setTimeout(() => w.Spicetify?.showNotification?.(tr("done", VERSION)), 4000);
  }
  const run = async () => {
    // At most once an hour, however often Spotify is restarted; in between, the last find is shown again.
    const last = Number(localStorage.getItem(CHECKED) || 0);
    let found: Found | null = null;
    if (Date.now() - last < 3600_000) {
      try { found = JSON.parse(localStorage.getItem(FOUND) || "null"); } catch { found = null; }
      if (found?.kind === "ready" && localStorage.getItem(FLAG) !== found.version) found = null;
    } else {
      localStorage.setItem(CHECKED, String(Date.now()));
      found = await check();
      if (found) localStorage.setItem(FOUND, JSON.stringify(found));
      else localStorage.removeItem(FOUND);
    }
    if (found && newer(found.version, VERSION)) chip(found);
  };
  setTimeout(run, 20_000);
  setInterval(run, 6 * 3600_000);
}
