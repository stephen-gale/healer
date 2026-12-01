// One character, saved in this browser: XP, the Stats page's counts and the spell bar.
import { type Talents, parseTalents } from './talents';
import { REAGENT_IDS, type ReagentId } from './enchants';
import { type Hotbar, applyLevelUp, defaultHotbar, parseHotbar } from './hotbar';
import { levelFromXp } from './levels';
import { DUNGEONS, availableDungeons } from './content';
import { type Equipped, SLOTS, emptyEquipped, readItem, startingGear } from './items';
import type { DungeonDef, Item } from '../engine/types';
import { type Lifetime, emptyLifetime, parseLifetime } from './tracking';
// XP is banked as soon as each room ends (clear or wipe), so closing the game mid-run loses at most the room in progress.

export interface Profile {
  xp: number; runsStarted: number; bossesDefeated: number; hotbar: Hotbar; lifetime: Lifetime;
  /** The dungeon of your last run, for Run again (null before your first run). */
  lastDungeon: string | null;
  /** Gear you're wearing, and everything else you've picked up. */
  equipped: Equipped;
  bag: Item[];
  /** Items stored away from the bag (set pieces and the like). */
  bank: Item[];
  /** Talent ranks (one point per level from 10). */
  talents: Talents;
  /** Achievements earned: id → when (ms since 1970). */
  achievements: Record<string, number>;
  /** Every set piece you've ever had ("set:slot"), kept if you discard it, for set achievements. */
  collected: string[];
  /** Enemy kinds you've met (the Guide only shows these). */
  seen: string[];
  /** Enchanting skill, 1 to 50. */
  enchanting: number;
  /** Items disenchanted and enchants applied, ever (for achievements). */
  disenchanted: number;
  enchanted: number;
  /** Dust and Essence from disenchanting. */
  reagents: Partial<Record<ReagentId, number>>;
  /** What's new since you last looked, for the red dots on Home: items not yet viewed, and how many achievements,
   * spell ranks and Guide enemies you'd seen when you last opened those pages. */
  /** What's been seen, for the red dots. `reagents`: what you had when you last opened Enchanting. */
  marks: { items: string[]; ach: number; book: number; guide: number; ench: number; reagents: Partial<Record<ReagentId, number>> };
}

type Count = 'xp' | 'runsStarted' | 'bossesDefeated';
const COUNTS: Count[] = ['xp', 'runsStarted', 'bossesDefeated'];

const KEY = 'healer-profile';
const empty = (): Profile => ({ xp: 0, runsStarted: 0, bossesDefeated: 0, hotbar: defaultHotbar(1), lifetime: emptyLifetime(), lastDungeon: null, equipped: startingGear(), bag: [], bank: [], talents: {}, achievements: {}, collected: [], seen: [], enchanting: 1, disenchanted: 0, enchanted: 0, reagents: {}, marks: { items: [], ach: -1, book: -1, guide: -1, ench: -1, reagents: {} } });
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
    if (v.equipped && typeof v.equipped === 'object') {
      const e = v.equipped as Record<string, unknown>;
      p.equipped = emptyEquipped();
      for (const s of SLOTS) { const it = readItem(e[s]); if (it && it.slot === s) p.equipped[s] = it; }
    }
    if (Array.isArray(v.bag)) p.bag = v.bag.map(readItem).filter((i): i is Item => !!i);
    if (Array.isArray(v.bank)) p.bank = v.bank.map(readItem).filter((i): i is Item => !!i);
    p.talents = parseTalents(v.talents, levelFromXp(p.xp).level);
    if (v.achievements && typeof v.achievements === 'object')
      p.achievements = Object.fromEntries(Object.entries(v.achievements as Record<string, unknown>).filter(([, t]) => typeof t === 'number')) as Record<string, number>;
    if (Array.isArray(v.collected)) p.collected = v.collected.filter((x): x is string => typeof x === 'string');
    if (Array.isArray(v.seen)) p.seen = v.seen.filter((x): x is string => typeof x === 'string');
    if (Number.isInteger(v.enchanting)) p.enchanting = Math.max(1, Math.min(50, v.enchanting as number));
    if (Number.isInteger(v.disenchanted)) p.disenchanted = Math.max(0, v.disenchanted as number);
    if (Number.isInteger(v.enchanted)) p.enchanted = Math.max(0, v.enchanted as number);
    if (v.reagents && typeof v.reagents === 'object')
      p.reagents = Object.fromEntries(REAGENT_IDS.map(id => [id, Math.max(0, Math.floor(Number((v.reagents as Record<string, unknown>)[id]) || 0))]).filter(([, n]) => n));
    const m = v.marks as Partial<Profile['marks']> | undefined;
    // Saved before the red dots: -1 means "take what's there now as already seen" (see catchUpMarks).
    if (!m || typeof m !== 'object') p.marks = { items: [], ach: -1, book: -1, guide: -1, ench: -1, reagents: {} };
    else p.marks = {
      items: Array.isArray(m.items) ? m.items.filter((x): x is string => typeof x === 'string') : [],
      ach: Number(m.ach) || 0, book: Number(m.book) || 0, guide: Number(m.guide) || 0, ench: m.ench === undefined ? -1 : Number(m.ench) || 0,
      reagents: m.reagents && typeof m.reagents === 'object' ? Object.fromEntries(REAGENT_IDS.map(id => [id, Math.max(0, Number((m.reagents as Record<string, unknown>)[id]) || 0)]).filter(([, n]) => n)) : {},
    };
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

export const setTalents = (p: Profile, talents: Talents): Profile => ({ ...p, talents });

/** Put loot in the bag (newest first). */
export const addLoot = (p: Profile, items: Item[]): Profile => ({
  ...p, bag: [...[...items].reverse(), ...p.bag],
  collected: [...new Set([...p.collected, ...items.filter(i => i.set).map(i => `${i.set}:${i.slot}`)])],
  marks: { ...p.marks, items: [...p.marks.items, ...items.map(i => i.id)] },
});

/** Note enemy kinds met (when a room starts). */
export const sawEnemies = (p: Profile, kinds: string[]): Profile =>
  kinds.every(k => p.seen.includes(k)) ? p : { ...p, seen: [...new Set([...p.seen, ...kinds])] };

/** Wear an item from the bag; whatever was in that slot goes back in the bag. */
/** Wear an item from the bag or the bank; what it replaces goes in the bag. */
export function equip(p: Profile, id: string): Profile {
  const item = p.bag.find(i => i.id === id) ?? p.bank.find(i => i.id === id);
  if (!item) return p;
  const old = p.equipped[item.slot];
  return {
    ...p, equipped: { ...p.equipped, [item.slot]: item },
    bag: [...(old ? [old] : []), ...p.bag.filter(i => i.id !== id)], bank: p.bank.filter(i => i.id !== id),
  };
}

/** Move an item from the bag to the bank. */
export function toBank(p: Profile, id: string): Profile {
  const item = p.bag.find(i => i.id === id);
  return item ? { ...p, bag: p.bag.filter(i => i.id !== id), bank: [item, ...p.bank] } : p;
}

/** Move an item from the bank back to the bag. */
export function fromBank(p: Profile, id: string): Profile {
  const item = p.bank.find(i => i.id === id);
  return item ? { ...p, bank: p.bank.filter(i => i.id !== id), bag: [item, ...p.bag] } : p;
}

/** Take off what's in a slot, into the bag. */
export function unequip(p: Profile, slot: Item['slot']): Profile {
  const old = p.equipped[slot];
  return old ? { ...p, equipped: { ...p.equipped, [slot]: null }, bag: [old, ...p.bag] } : p;
}

/** Throw an item away (from the bag or the bank). */
export const discard = (p: Profile, id: string): Profile => ({ ...p, bag: p.bag.filter(i => i.id !== id), bank: p.bank.filter(i => i.id !== id) });
/** Whether you've cleared a dungeon (beaten its boss), on any run. Older saves count boss kills too. */
export function hasCleared(p: Profile, d: DungeonDef): boolean {
  if ((p.lifetime.dungeons[d.id]?.won ?? 0) > 0) return true;
  return d.rooms.some(r => r.boss && !r.sub && r.enemies.some(e => (p.lifetime.bossKills[e.name] ?? 0) > 0));
}
export const openDungeons = (p: Profile) => availableDungeons(d => hasCleared(p, d));

export const runStarted = (p: Profile, dungeon: string): Profile => ({ ...p, runsStarted: p.runsStarted + 1, lastDungeon: dungeon });
export const bossDefeated = (p: Profile): Profile => ({ ...p, bossesDefeated: p.bossesDefeated + 1 });
