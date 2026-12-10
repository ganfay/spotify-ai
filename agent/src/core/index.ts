// The only code of this project that runs every time Spotify starts (besides the
// ad blocker). It must cost nothing when no look is saved: one read of local
// storage for the look, one for New Year mode and two for the first-start hint, then it is done. Decision 30.

import { applyAppearance, loadAppearance } from "./appearance";
import { applyFestive, loadFestive, previewFireworks, previewGift, previewSleigh } from "./festive";
import { firstStartHint } from "./hint";

(() => {
  const look = loadAppearance();
  if (look) applyAppearance(look);
  // The Appearance page uses this for a live preview.
  (window as unknown as { __spotifyAiAppearance?: typeof applyAppearance }).__spotifyAiAppearance = applyAppearance;
  // New Year mode: off unless switched on in the app (one more storage read).
  const festive = loadFestive();
  if (festive) {
    if (document.body) applyFestive(festive);
    else addEventListener("DOMContentLoaded", () => applyFestive(festive), { once: true });
  }
  (window as unknown as { __spotifyAiFestive?: unknown }).__spotifyAiFestive = { apply: applyFestive, fireworks: previewFireworks, sleigh: previewSleigh, gift: previewGift };
  // On the first start only: point at the AI Playlists button.
  firstStartHint();
})();
