// One character, saved in this browser: XP, the Stats page's counts and the spell bar.
import { type Hotbar, applyLevelUp, defaultHotbar, parseHotbar } from './hotbar';
import { levelFromXp } from './levels';
import { DUNGEONS } from './content';
import { type Lifetime, emptyLifetime, parseLifetime } from './tracking';
// XP is banked as soon as each room ends (clear or wipe), so closing the game mid-run loses at most the room in progress.

export interface Profile {
  xp: number; runsStarted: number; bossesDefeated: number; hotbar: Hotbar; lifetime: Lifetime;
  /** The dungeon of your last run, for Run again (null before your first run). */
  lastDungeon: string | null;
}

type Count = 'xp' | 'runsStarted' | 'bossesDefeated';
const COUNTS: Count[] = ['xp', 'runsStarted', 'bossesDefeated'];

const KEY = 'healer-profile';
const empty = (): Profile => ({ xp: 0, runsStarted: 0, bossesDefeated: 0, hotbar: defaultHotbar(1), lifetime: emptyLifetime(), lastDungeon: null });
/** Earlier saves used other names for the counts. */
const OLD_NAMES: Partial<Record<Count, string>> = { runsStarted: 'runs', bossesDefeated: 'wins' };

/** Reads a saved profile, ignoring anything missing or malformed. */
export function parseProfile(raw: string | null): Profile {
  const p = empty();
  if (!raw) return p;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    for (const k of COUNTS) {
      const n = v[k] ?? (OLD_NAMES[k] ? v[OLD_NAMES[k]!] : undefined);
      if (typeof n === 'number' && Number.isFinite(n) && n >= 0) p[k] = Math.floor(n);
    }
    p.hotbar = parseHotbar(v.hotbar, levelFromXp(p.xp).level);
    p.lifetime = parseLifetime(v.lifetime);
    if (typeof v.lastDungeon === 'string' && DUNGEONS.some(d => d.id === v.lastDungeon)) p.lastDungeon = v.lastDungeon;
  } catch { /* corrupt save: start fresh */ }
  return p;
}

export function loadProfile(): Profile {
  try { return parseProfile(localStorage.getItem(KEY)); } catch { return empty(); }
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage unavailable: progress lasts this session */ }
}

/** Add XP; a level up also updates the spell bar (new spells placed, ranks upgraded). */
export function addXp(p: Profile, xp: number): Profile {
  const from = levelFromXp(p.xp).level, to = levelFromXp(p.xp + xp).level;
  return { ...p, xp: p.xp + xp, hotbar: to > from ? applyLevelUp(p.hotbar, from, to) : p.hotbar };
}

export const setHotbar = (p: Profile, hotbar: Hotbar): Profile => ({ ...p, hotbar });
export const setLifetime = (p: Profile, lifetime: Lifetime): Profile => ({ ...p, lifetime });
export const runStarted = (p: Profile, dungeon: string): Profile => ({ ...p, runsStarted: p.runsStarted + 1, lastDungeon: dungeon });
export const bossDefeated = (p: Profile): Profile => ({ ...p, bossesDefeated: p.bossesDefeated + 1 });
