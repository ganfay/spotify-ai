// The window's own buttons on Windows (minimise, maximise, close) in a glass capsule, like the
// other pills of the top bar, in place of the system ones: Windows paints those on a dark box
// that no style can reach. Part of the startup extension, in every look (decision 46; until
// v0.4.2 only in New Year mode, decision 36). Elsewhere it does nothing.
// No imports from the app: this file ends up in the code that runs at every start.

const spicetify = () => (window as unknown as { Spicetify?: any }).Spicetify;

/**
 * How wide the window's own buttons (minimise, maximise, close) are in the top-right corner.
 * Only Windows draws them over the page; Spotify keeps 135 system pixels free for them,
 * which its zoom (--zoom-level, in per cent) turns into fewer or more CSS pixels. 0 elsewhere.
 */
export function captionWidth(): number {
  const windows = document.querySelector(".spotify__os--is-windows") ?? (/Windows/.test(navigator.userAgent) ? document.body : null);
  if (!windows) return 0;
  const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--zoom-level")) || 100;
  return Math.round(135 / (zoom / 100));
}

/**
 * The window's own buttons, through Spotify's desktop services: hiding the system ones (Windows
 * paints a dark box behind them that no style can reach) and minimising, maximising and closing
 * the window. The requests are tiny protobuf messages, all { state: int32 = 1 }:
 * spotify.desktop.window_state_esperanto.proto.DesktopWindowState (Spotify 1.3.13). Null when
 * this Spotify has none of it; then the system buttons stay.
 */
interface WindowApi { show: (on: boolean) => Promise<unknown>; hold: (on: boolean) => void; state: () => Promise<number>; set: (state: number) => Promise<unknown>; close: () => Promise<unknown> }
const WINDOW_SERVICE = "spotify.desktop.window_state_esperanto.proto.DesktopWindowState";
export const WINDOW_STATE = { normal: 1, maximized: 2, minimized: 3 } as const;
function windowApi(): WindowApi | null {
  const native = spicetify()?.Platform?.NativeAPI;
  const transport = native?._updateUiClient?.transport;
  if (typeof native?.setWindowButtonsVisibility !== "function" || typeof transport?.callSingle !== "function") return null;
  const call = (method: string, payload: number[] = []) => transport.callSingle({ service: WINDOW_SERVICE, method, payload: new Uint8Array(payload) }) as Promise<Uint8Array>;
  // Spotify shows its buttons again itself when its lyrics / now-playing view closes
  // (setWindowButtonsVisibility(true), xpui 1.3.13). While ours are on, that call is held back.
  const original = native.setWindowButtonsVisibility;
  const own = original.bind(native);
  return {
    show: (on) => own(on),
    hold: (on) => {
      if (on) native.setWindowButtonsVisibility = (_wanted: boolean) => own(false);
      else if (native.setWindowButtonsVisibility !== original) native.setWindowButtonsVisibility = original;
    },
    state: async () => { const r = await call("GetWindowState"); return r?.[0] === 8 ? (r[1] ?? 0) : 0; },
    set: (state) => call("SetWindowState", [8, state]),
    close: () => call("CloseWindow"),
  };
}

const CAPTION_ICONS = {
  min: '<svg viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor" stroke-width="1"/></svg>',
  max: '<svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1.2" fill="none" stroke="currentColor" stroke-width="1"/></svg>',
  restore: '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><rect x=".5" y="2.5" width="7" height="7" rx="1.1"/><path d="M2.5 2.5V1.6C2.5 1 3 .5 3.6 .5h4.8C9 .5 9.5 1 9.5 1.6v4.8c0 .6-.5 1.1-1.1 1.1H7.5"/></svg>',
  close: '<svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" stroke-width="1.05"/></svg>',
};

/**
 * Our own minimise / maximise / close in the glass capsule, in place of the system buttons.
 * They appear only once Spotify has answered for the window; if anything fails later, the
 * system buttons come back. Returns how to undo it.
 */
function ownCaption(capsule: HTMLElement): () => void {
  let api: WindowApi | null = null, alive = true, hidden = false;
  const giveBack = () => {
    api?.hold(false);
    if (hidden) void api?.show(true).catch(() => {});
    hidden = false;
    document.documentElement.removeAttribute("data-sai-own-caption");
    capsule.classList.remove("own");
    capsule.replaceChildren();
  };
  const button = (kind: keyof typeof CAPTION_ICONS, label: string, act: () => Promise<unknown>) => {
    const b = document.createElement("button");
    b.className = `sai-caption-btn ${kind}`;
    b.setAttribute("aria-label", label);
    b.innerHTML = CAPTION_ICONS[kind];
    b.addEventListener("click", () => { act().catch((e) => { console.warn("[spotify-ai] window button:", e); giveBack(); }); });
    return b;
  };
  let maxBtn: HTMLButtonElement | null = null;
  const sync = async () => {
    if (!api || !maxBtn) return;
    const max = (await api.state().catch(() => 0)) === WINDOW_STATE.maximized;
    maxBtn.innerHTML = CAPTION_ICONS[max ? "restore" : "max"];
    maxBtn.setAttribute("aria-label", max ? "Restore" : "Maximize");
  };
  // Spicetify fills Platform a moment after start: wait for it (up to a minute).
  let tries = 0;
  const look = setInterval(async () => {
    if (++tries > 120 || !alive) { clearInterval(look); return; }
    const found = windowApi();
    if (!found) return;
    clearInterval(look);
    try {
      await found.state(); // Spotify answers for this window: the buttons will work
      if (!alive) return;
      api = found;
      api.hold(true);
      await api.show(false);
      hidden = true;
      maxBtn = button("max", "Maximize", async () => api!.set((await api!.state()) === WINDOW_STATE.maximized ? WINDOW_STATE.normal : WINDOW_STATE.maximized));
      capsule.replaceChildren(
        button("min", "Minimize", () => api!.set(WINDOW_STATE.minimized)),
        maxBtn,
        button("close", "Close", () => api!.close()),
      );
      capsule.classList.add("own");
      // Hiding the system buttons also hides Spotify's "…" menu, which Windows draws over the
      // top-left corner (Spotify does the same in its lyrics view); the theme then closes the gap
      // the top bar keeps for it. Spotify has no call that opens that menu.
      document.documentElement.setAttribute("data-sai-own-caption", "");
      void sync();
    } catch (e) {
      console.warn("[spotify-ai] own window buttons not available:", e);
      giveBack();
    }
  }, 500);
  // In case Spotify shows its buttons some other way: hidden again when the window changes
  // or Spotify's lyrics / now-playing view opens or closes.
  const rehide = () => { if (hidden) void api?.show(false).catch(() => {}); };
  const onResize = () => { void sync(); rehide(); };
  addEventListener("resize", onResize, { passive: true });
  let cinema = false;
  const watchCinema = setInterval(() => {
    const now = !!document.querySelector(".Root__cinema-view");
    if (now !== cinema) { cinema = now; setTimeout(rehide, 400); }
  }, 1000);
  addEventListener("beforeunload", giveBack);
  return () => {
    alive = false;
    clearInterval(look);
    clearInterval(watchCinema);
    removeEventListener("resize", onResize);
    removeEventListener("beforeunload", giveBack);
    giveBack();
  };
}

const STYLE = `
.sai-caption{position:fixed;z-index:2147483002;pointer-events:none;transition:opacity .6s;right:4px;height:36px;border-radius:18px;background:linear-gradient(180deg,#ffffff1f,#ffffff0a 60%,#ffffff06);border:1px solid #ffffff22;box-shadow:inset 0 1px 0 #ffffff30,inset 0 -1px 0 #00000026,0 4px 14px #00000038;box-sizing:border-box}
.sai-caption.own{display:flex;pointer-events:auto;-webkit-app-region:no-drag;overflow:hidden}
html[data-sai-stage-idle] .sai-caption{opacity:0;pointer-events:none}
html:has(body:fullscreen) .sai-caption{display:none}
.sai-caption-btn{flex:1;display:grid;place-items:center;height:100%;padding:0;border:0;background:transparent;color:#f4f1ff;cursor:default;transition:background .15s,color .15s;-webkit-app-region:no-drag}
.sai-caption-btn svg{width:10px;height:10px;overflow:visible}
.sai-caption-btn:hover{background:#ffffff1c}
.sai-caption-btn:active{background:#ffffff10}
.sai-caption-btn.close:hover{background:#c42b1c;color:#fff}
`;

/**
 * Puts the capsule in the top-right corner (Windows only) and keeps it the width of the window's
 * buttons and in the middle of the top bar: Spotify's zoom (Ctrl +/-) changes both, so it is
 * checked now and then. The capsule lives on its own: when Spotify's lyrics or stage mode hide
 * the rest, the window still needs its buttons. Stage mode's idle and full screen hide it
 * (styles above). Returns how to undo it.
 */
export function windowCaption(): () => void {
  if (!captionWidth() || document.querySelector(".sai-caption")) return () => {};
  const style = document.createElement("style");
  style.id = "sai-caption-style";
  style.textContent = STYLE;
  document.head.append(style);
  const capsule = document.createElement("div");
  capsule.className = "sai-caption";
  const own = ownCaption(capsule);
  let shown = "";
  const place = () => {
    const buttons = captionWidth();
    const nav = document.querySelector(".Root__globalNav")?.getBoundingClientRect().height || 64;
    const key = `${buttons}:${nav}`;
    if (key !== shown) {
      shown = key;
      Object.assign(capsule.style, { width: `${buttons + 8}px`, top: `${Math.max(0, (Math.min(nav, 64) - 36) / 2).toFixed(1)}px` });
    }
    if (!capsule.isConnected) document.body.append(capsule);
  };
  place();
  addEventListener("resize", place, { passive: true });
  const timer = setInterval(place, 1000);
  return () => {
    clearInterval(timer);
    removeEventListener("resize", place);
    own();
    capsule.remove();
    style.remove();
  };
}
