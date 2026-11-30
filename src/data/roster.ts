// Characters. The one you're playing lives in the usual browser keys (healer-profile, healer-run); the others wait in
// the roster (healer-roster) with their profile and any run in progress. Switching, starting or deleting a character
// swaps them over, and the caller reloads the game. Account totals (healer-account) are shared by every character.
import { parseProfile } from './profile';
import { levelFromXp } from './levels';
import { achievementPoints } from './achievements';

export const ROSTER_KEY = 'healer-roster';
const PROFILE = 'healer-profile', RUN = 'healer-run';

export interface StoredChar { profile: string | null; run: string | null; created: number }
export interface Roster { active: string; chars: Record<string, StoredChar> }

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

export function parseRoster(raw: string | null): Roster {
  try {
    const r = JSON.parse(raw ?? '') as Roster;
    if (r && typeof r.active === 'string' && r.chars && typeof r.chars === 'object') return r;
  } catch { /* fall through */ }
  return { active: 'c1', chars: { c1: { profile: null, run: null, created: 0 } } };
}
export const loadRoster = () => parseRoster(read(ROSTER_KEY));

/** The roster with the playing character's current save tucked into it. */
function withActive(r: Roster): Roster {
  const me = r.chars[r.active] ?? { created: 0, profile: null, run: null };
  return { ...r, chars: { ...r.chars, [r.active]: { ...me, profile: read(PROFILE), run: read(RUN) } } };
}

/** Make a character the one being played (its save goes into the usual keys). */
function activate(r: Roster, id: string) {
  write(PROFILE, r.chars[id]?.profile ?? null);
  write(RUN, r.chars[id]?.run ?? null);
  write(ROSTER_KEY, JSON.stringify({ ...r, active: id }));
}

/** Every character, oldest first, with level and achievement points for the list. */
export function characters(): { id: string; n: number; level: number; points: number; active: boolean }[] {
  const r = withActive(loadRoster());
  return Object.entries(r.chars).sort(([, a], [, b]) => a.created - b.created).map(([id, c], k) => {
    const p = parseProfile(c.profile);
    return { id, n: k + 1, level: levelFromXp(p.xp).level, points: achievementPoints(p), active: id === r.active };
  });
}

export function switchCharacter(id: string) {
  const r = withActive(loadRoster());
  if (r.chars[id]) activate(r, id);
}

/** Start a brand new character at level 1 (the current one is kept). */
export function newCharacter(now = Date.now()) {
  const r = withActive(loadRoster());
  const id = `c${now.toString(36)}`;
  activate({ ...r, chars: { ...r.chars, [id]: { profile: null, run: null, created: now } } }, id);
}

/** Delete the character being played; play the next one (or a fresh one if it was the last). */
export function deleteCharacter(now = Date.now()) {
  const r = withActive(loadRoster());
  const chars = { ...r.chars };
  delete chars[r.active];
  const next = Object.entries(chars).sort(([, a], [, b]) => a.created - b.created)[0]?.[0];
  if (next) activate({ ...r, chars }, next);
  else { const id = `c${now.toString(36)}`; activate({ active: id, chars: { [id]: { profile: null, run: null, created: now } } }, id); }
}
