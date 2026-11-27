// What's kept between runs, saved in this browser: XP and the Stats page's counts.
// XP is banked as soon as each room ends (clear or wipe), so closing the game mid-run loses at most the room in progress.

export interface Profile { xp: number; runsStarted: number; bossesDefeated: number }

const KEY = 'healer-profile';
const empty = (): Profile => ({ xp: 0, runsStarted: 0, bossesDefeated: 0 });
/** Earlier saves used other names for the counts. */
const OLD_NAMES: Partial<Record<keyof Profile, string>> = { runsStarted: 'runs', bossesDefeated: 'wins' };

/** Reads a saved profile, ignoring anything missing or malformed. */
export function parseProfile(raw: string | null): Profile {
  const p = empty();
  if (!raw) return p;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    for (const k of Object.keys(p) as (keyof Profile)[]) {
      const n = v[k] ?? (OLD_NAMES[k] ? v[OLD_NAMES[k]!] : undefined);
      if (typeof n === 'number' && Number.isFinite(n) && n >= 0) p[k] = Math.floor(n);
    }
  } catch { /* corrupt save: start fresh */ }
  return p;
}

export function loadProfile(): Profile {
  try { return parseProfile(localStorage.getItem(KEY)); } catch { return empty(); }
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable: progress lasts this session */ }
}

export const addXp = (p: Profile, xp: number): Profile => ({ ...p, xp: p.xp + xp });
export const runStarted = (p: Profile): Profile => ({ ...p, runsStarted: p.runsStarted + 1 });
export const bossDefeated = (p: Profile): Profile => ({ ...p, bossesDefeated: p.bossesDefeated + 1 });
