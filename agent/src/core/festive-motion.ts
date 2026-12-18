// Calm motion for New Year mode: no puffs, the bulbs and hats hang still (the snow level sets the amount).
// New Year mode is something the owner turns on on purpose, so it follows its own switch
// (Festive.calm), not the system's "reduce motion". Windows reports "reduce motion" whenever
// "Animation effects" is off in its settings, which many people switch off for speed or
// that a remote desktop switches off, and that made the Windows version look cut down
// next to Linux (decision 36). No imports: this file ends up in the startup extension.

let calm = false;

/** Set by applyFestive; html[data-sai-calm] lets the styles follow it too. */
export function setCalm(on: boolean): void {
  calm = on;
  document.documentElement.toggleAttribute("data-sai-calm", on);
}

export const reduced = (): boolean => calm;
