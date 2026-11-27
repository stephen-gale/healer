// What's kept between runs, saved in this browser. First release: XP only.
// XP is banked as soon as each room ends (clear or wipe), so closing the game mid-run loses at most the room in progress.

export interface Profile { xp: number; runs: number; wins: number }

const KEY = 'healer-profile';
const empty = (): Profile => ({ xp: 0, runs: 0, wins: 0 });

/** Reads a saved profile, ignoring anything missing or malformed. */
export function parseProfile(raw: string | null): Profile {
  const p = empty();
  if (!raw) return p;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof Profile, unknown>>;
    for (const k of Object.keys(p) as (keyof Profile)[]) {
      const n = v[k];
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
export const recordRun = (p: Profile, won: boolean): Profile => ({ ...p, runs: p.runs + 1, wins: p.wins + (won ? 1 : 0) });
