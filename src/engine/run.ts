// A run through one dungeon: which room you're in, the spells you know and the totals so far.
// Pure, like the combat engine. Three packs, a sub boss, three more packs, then the boss; a wipe ends the run. As in WoW,
// a healer has to make their mana last through the packs: mana and cooldowns carry from one pack to the next (no
// drinking between), while everyone's health is topped up. Bosses start with full mana and every cooldown ready, and so
// does the first pack after the sub boss.
// XP earned is kept whether the run is won or lost (see src/data/profile.ts).
import { DUNGEONS, dungeonById, spellsForLevel } from '../data/content';
import { next } from './rng';
import { createCombat } from './combat';
import type { CombatState, CombatStats, DungeonDef, Mods, SpellId } from './types';

/** How a run ended: the boss died, the party wiped, or you left between rooms with your XP. */
export type RunEnd = 'won' | 'wiped' | 'left';

export interface RunState {
  seed: number;
  dungeon: string;
  /** Your level, updated at the start of each room. */
  level: number;
  room: number;
  /** Spells known for this run: everything up to your level when it started. */
  known: SpellId[];
  totals: CombatStats;
  ended: RunEnd | null;
  /** What carries into the next mob room: your mana (share of your pool) and cooldowns. Cleared before the boss. */
  carry?: { mana: number; cooldowns: Partial<Record<SpellId, number>> };
}

export const emptyStats = (): CombatStats => ({ healing: 0, overhealing: 0, manaSpent: 0, absorbed: 0, time: 0, xp: 0 });

export function newRun(seed: number, dungeon: DungeonDef = DUNGEONS[0], level = 1): RunState {
  return { seed: seed >>> 0, dungeon: dungeon.id, level, room: 0, known: spellsForLevel(level), totals: emptyStats(), ended: null };
}

export const runDungeon = (run: RunState) => dungeonById(run.dungeon);

/** Bring the run up to your current level (done at the start of each room, so new spells and ranks arrive mid-run). */
export const atLevel = (run: RunState, level: number): RunState => ({ ...run, level, known: spellsForLevel(level) });

/** Item level of drops in a dungeon: your level, held within the dungeon's bracket. */
export const lootLevel = (run: RunState) => { const d = runDungeon(run); return Math.min(d.maxLevel, Math.max(d.minLevel, run.level)); };

/** Set up the current room's fight with a seed derived from the run's seed and the room. `mods` come from your attributes. */
export function enterRoom(run: RunState, mods: Partial<Mods> = {}): { run: RunState; combat: CombatState } {
  const d = runDungeon(run);
  const seed = next(run.seed ^ Math.imul(run.room + 1, 0x9e3779b1))[1];
  const room = d.rooms[run.room];
  const combat = createCombat(room, run.known, seed, { party: run.level, room: d.level, mods, lootLevel: lootLevel(run), lootSet: d.id });
  if (run.carry && !room.boss) {
    combat.mana = Math.min(combat.maxMana, Math.round(run.carry.mana * combat.maxMana));
    combat.cooldowns = { ...run.carry.cooldowns };
  }
  return { run, combat };
}

/** Record a finished fight. A clear moves on (or wins the run after the boss); a wipe ends the run. */
export function finishRoom(run: RunState, combat: CombatState): RunState {
  const t = run.totals, c = combat.stats;
  const totals: CombatStats = {
    healing: t.healing + c.healing, overhealing: t.overhealing + c.overhealing, manaSpent: t.manaSpent + c.manaSpent,
    absorbed: t.absorbed + c.absorbed, time: t.time + c.time, xp: t.xp + c.xp,
  };
  if (combat.outcome !== 'clear') return { ...run, totals, ended: 'wiped' };
  const room = run.room + 1, rooms = runDungeon(run).rooms;
  // From a pack into another pack, mana and cooldowns carry over; bosses, and the pack after a boss, start fresh.
  const carry = room < rooms.length && !rooms[room].boss && !combat.room.boss ? { mana: combat.mana / combat.maxMana, cooldowns: { ...combat.cooldowns } } : undefined;
  return { ...run, room, totals, carry, ended: room >= rooms.length ? 'won' : null };
}

/** Leave the dungeon between rooms: the run ends safely (XP is already banked as each room ends). */
export const leaveRun = (run: RunState): RunState => (run.ended ? run : { ...run, ended: 'left' });

/** XP for clearing every room of a dungeon: the most one run there can earn. */
export const maxRunXp = (d: DungeonDef = DUNGEONS[0]) =>
  d.rooms.reduce((t, r) => t + r.enemies.reduce((u, e) => u + e.xp, 0), 0);
