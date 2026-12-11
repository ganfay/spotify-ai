// The only code of this project that runs every time Spotify starts (besides the
// ad blocker). It must cost nothing when no look is saved: one read of local
// storage for the look, one for New Year mode and two for the first-start hint, then it is done. Decision 30.

import { applyAppearance, loadAppearance } from "./appearance";
import { applyFestive, loadFestive, previewGift, previewSleigh } from "./festive";
import { firstStartHint } from "./hint";

(() => {
  const look = loadAppearance();
  if (look) applyAppearance(look);
  // The Appearance page uses this for a live preview.
  (window as unknown as { __spotifyAiAppearance?: typeof applyAppearance }).__spotifyAiAppearance = applyAppearance;
  (window as unknown as { __spotifyAiFestive?: unknown }).__spotifyAiFestive = { apply: applyFestive, sleigh: previewSleigh, gift: previewGift };
  // New Year mode: off unless switched on in the app (one more storage read).
  // Never lets a failure there stop the first-start hint below.
  const festive = loadFestive();
  const festiveOn = () => { try { applyFestive(festive); } catch (e) { console.warn("[spotify-ai] New Year mode:", e); } };
  if (festive) {
    if (document.body) festiveOn();
    else addEventListener("DOMContentLoaded", festiveOn, { once: true });
  }
  // On the first start only: point at the AI Playlists button.
  firstStartHint();
})();
