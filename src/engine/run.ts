// A run through the dungeon: which room you're in, the spells you know and the totals so far.
// Pure, like the combat engine. Milestone 1 keeps the prototype's fixed three rooms;
// the run map, loot and the progress kept on defeat build on this.
import { ROOMS } from '../data/content';
import { next } from './rng';
import { createCombat } from './combat';
import type { CombatState, CombatStats, SpellId } from './types';

export interface RunState {
  seed: number;
  room: number;
  known: SpellId[];
  /** Attempts at the current room (each gets its own seed). */
  attempt: number;
  totals: CombatStats;
}

export const emptyStats = (): CombatStats => ({ healing: 0, overhealing: 0, manaSpent: 0, absorbed: 0, time: 0 });

export function newRun(seed: number): RunState {
  return { seed: seed >>> 0, room: 0, known: ['mend'], attempt: 0, totals: emptyStats() };
}

/** The spells known on entering the current room (learning its unlock). */
export function knownFor(run: RunState): SpellId[] {
  const unlock = ROOMS[run.room].unlock;
  return unlock && !run.known.includes(unlock) ? [...run.known, unlock] : run.known;
}

/** Set up the current room's fight with a seed derived from the run, room and attempt. */
export function enterRoom(run: RunState): { run: RunState; combat: CombatState } {
  const known = knownFor(run);
  let seed = run.seed ^ Math.imul(run.room + 1, 0x9e3779b1) ^ Math.imul(run.attempt + 1, 0x85ebca6b);
  seed = next(seed)[1];
  return { run: { ...run, known }, combat: createCombat(ROOMS[run.room], known, seed) };
}

/** Record a finished fight. A clear moves on; a wipe retries the same room. */
export function finishRoom(run: RunState, combat: CombatState): RunState {
  const t = run.totals, c = combat.stats;
  const totals = {
    healing: t.healing + c.healing, overhealing: t.overhealing + c.overhealing,
    manaSpent: t.manaSpent + c.manaSpent, absorbed: t.absorbed + c.absorbed, time: t.time + c.time,
  };
  if (combat.outcome === 'clear') return { ...run, room: run.room + 1, attempt: 0, totals };
  return { ...run, attempt: run.attempt + 1, totals };
}

export const isComplete = (run: RunState) => run.room >= ROOMS.length;
