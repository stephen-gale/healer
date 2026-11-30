// The run in progress, saved in this browser so a phone unloading the tab (or the app being closed) doesn't lose it.
// Saved when the game is hidden or closed, at the start of each room and when pausing; cleared when the run ends.
// On the next launch the game comes back paused, exactly where it was.
import type { RunState } from '../engine/run';
import type { CombatState } from '../engine/types';

export interface RunSave { v: number; run: RunState; combat: CombatState | null; target: number }

const KEY = 'healer-run';
/** Bump when the shape of RunState or CombatState changes, so old saves are dropped instead of breaking the game. */
export const SAVE_VERSION = 12;

/** Reads a save, returning null for anything missing, old or malformed. */
export function parseRunSave(raw: string | null): RunSave | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as RunSave;
    if (v?.v !== SAVE_VERSION || !v.run || typeof v.run.room !== 'number' || v.run.ended) return null;
    if (v.combat && (!Array.isArray(v.combat.party) || v.combat.party.length !== 5 || v.combat.outcome)) return null;
    return { v: SAVE_VERSION, run: v.run, combat: v.combat ?? null, target: Number.isInteger(v.target) ? v.target : 0 };
  } catch { return null; }
}

export function loadRunSave(): RunSave | null {
  try { return parseRunSave(localStorage.getItem(KEY)); } catch { return null; }
}

export function saveRun(run: RunState, combat: CombatState | null, target: number) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: SAVE_VERSION, run, combat, target } satisfies RunSave)); } catch { /* storage unavailable */ }
}

export function clearRunSave() {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
