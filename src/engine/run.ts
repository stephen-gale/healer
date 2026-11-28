// A run through one dungeon: which room you're in, the spells you know and the totals so far.
// Pure, like the combat engine. Two rooms of mobs then the boss; a wipe ends the run.
// XP earned is kept whether the run is won or lost (see src/data/profile.ts).
import { DUNGEONS, dungeonById } from '../data/content';
import { next } from './rng';
import { createCombat } from './combat';
import type { CombatState, CombatStats, DungeonDef, SpellId } from './types';

export type RunEnd = 'won' | 'wiped';

export interface RunState {
  seed: number;
  dungeon: string;
  /** Your level when the run started (it scales the party for the whole run). */
  level: number;
  room: number;
  known: SpellId[];
  totals: CombatStats;
  ended: RunEnd | null;
}

export const emptyStats = (): CombatStats => ({ healing: 0, overhealing: 0, manaSpent: 0, absorbed: 0, time: 0, xp: 0 });

export function newRun(seed: number, dungeon: DungeonDef = DUNGEONS[0], level = 1): RunState {
  return { seed: seed >>> 0, dungeon: dungeon.id, level, room: 0, known: ['heal'], totals: emptyStats(), ended: null };
}

export const runDungeon = (run: RunState) => dungeonById(run.dungeon);

/** The spells known on entering the current room (learning its unlock). */
export function knownFor(run: RunState): SpellId[] {
  const unlock = runDungeon(run).rooms[run.room].unlock;
  return unlock && !run.known.includes(unlock) ? [...run.known, unlock] : run.known;
}

/** Set up the current room's fight with a seed derived from the run's seed and the room. */
export function enterRoom(run: RunState): { run: RunState; combat: CombatState } {
  const d = runDungeon(run);
  const known = knownFor(run);
  const seed = next(run.seed ^ Math.imul(run.room + 1, 0x9e3779b1))[1];
  return { run: { ...run, known }, combat: createCombat(d.rooms[run.room], known, seed, { party: run.level, room: d.level }) };
}

/** Record a finished fight. A clear moves on (or wins the run after the boss); a wipe ends the run. */
export function finishRoom(run: RunState, combat: CombatState): RunState {
  const t = run.totals, c = combat.stats;
  const totals: CombatStats = {
    healing: t.healing + c.healing, overhealing: t.overhealing + c.overhealing, manaSpent: t.manaSpent + c.manaSpent,
    absorbed: t.absorbed + c.absorbed, time: t.time + c.time, xp: t.xp + c.xp,
  };
  if (combat.outcome !== 'clear') return { ...run, totals, ended: 'wiped' };
  const room = run.room + 1;
  return { ...run, room, totals, ended: room >= runDungeon(run).rooms.length ? 'won' : null };
}

/** XP for clearing every room of a dungeon: the most one run there can earn. */
export const maxRunXp = (d: DungeonDef = DUNGEONS[0]) =>
  d.rooms.reduce((t, r) => t + r.enemies.reduce((u, e) => u + e.xp, 0), 0);
