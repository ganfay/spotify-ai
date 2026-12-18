// The only code of this project that runs every time Spotify starts (besides the
// ad blocker). It must cost nothing when no look is saved: one read of local
// storage for the look, one for New Year mode, two for the first-start hint and one for a
// downloaded update; the release check waits 20 s and runs at most once an hour. Decisions 30, 35.
// On Windows the window's buttons get their glass capsule (decision 46).

import { applyAppearance, loadAppearance } from "./appearance";
import { windowCaption } from "./caption";
import { applyFestive, loadFestive, previewSleigh } from "./festive";
import { firstStartHint } from "./hint";
import { stageButton } from "./stage";
import { boot, startUpdater } from "./update";

// A newer version downloaded from a release runs instead of this one (src/core/update.ts).
boot(() => {
  const look = loadAppearance();
  if (look) applyAppearance(look);
  // The Appearance page uses this for a live preview.
  (window as unknown as { __spotifyAiAppearance?: typeof applyAppearance }).__spotifyAiAppearance = applyAppearance;
  (window as unknown as { __spotifyAiFestive?: unknown }).__spotifyAiFestive = { apply: applyFestive, sleigh: previewSleigh };
  // New Year mode: off unless switched on in the app (one more storage read).
  // Never lets a failure there stop the first-start hint below.
  const festive = loadFestive();
  const festiveOn = () => { try { applyFestive(festive); } catch (e) { console.warn("[spotify-ai] New Year mode:", e); } };
  if (festive) {
    if (document.body) festiveOn();
    else addEventListener("DOMContentLoaded", festiveOn, { once: true });
  }
  // Windows: the window's buttons in a glass capsule (nothing elsewhere: one class check).
  const caption = () => { try { windowCaption(); } catch (e) { console.warn("[spotify-ai] window buttons:", e); } };
  if (document.body) caption();
  else addEventListener("DOMContentLoaded", caption, { once: true });
  // Stage mode: a button in the top bar; the view itself is built only when opened.
  const stage = () => { try { stageButton(); } catch (e) { console.warn("[spotify-ai] stage mode:", e); } };
  if (document.head) stage();
  else addEventListener("DOMContentLoaded", stage, { once: true });
  // On the first start only: point at the AI Playlists button.
  firstStartHint();
  // Now and then: is there a new release?
  const updater = () => { try { startUpdater(); } catch (e) { console.warn("[spotify-ai] updater:", e); } };
  if (document.head) updater();
  else addEventListener("DOMContentLoaded", updater, { once: true });
});
