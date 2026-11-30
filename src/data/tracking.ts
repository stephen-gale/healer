// Lifetime records for one character, kept for future stats screens, achievements and balance checks. Nothing here
// changes how the game plays. Built from the engine's events as each fight happens (tallyEvents), folded into the
// character's totals as each room ends (foldRoom), and summed up per run, with a short history (foldRun).
import type { CombatState, GameEvent } from '../engine/types';
import type { RunState } from '../engine/run';

/** Counts keyed by name (a spell and rank, an enemy kind, a party member…). */
export type Counts = Record<string, number>;

export interface DungeonRecord { runs: number; won: number; wiped: number; left: number; roomsCleared: number; bestClear: number | null }

export interface RunRecord {
  /** When the run ended (ISO date). */
  at: string;
  dungeon: string;
  level: number;
  outcome: 'won' | 'wiped' | 'left';
  roomsCleared: number;
  xp: number;
  /** Seconds of fighting. */
  time: number;
  healing: number;
  overhealing: number;
  deaths: number;
}

export interface Lifetime {
  runsWon: number;
  runsWiped: number;
  runsLeft: number;
  roomsCleared: number;
  roomsWiped: number;
  xpEarned: number;
  healing: number;
  overhealing: number;
  absorbed: number;
  manaSpent: number;
  timeInCombat: number;
  /** Your biggest single heal. */
  biggestHeal: number;
  /** Critical heals. */
  crits: number;
  /** Casts completed, by "spell:rank" (instant spells count when cast). */
  casts: Counts;
  /** Casts refused, by reason (oom, locked, busy…). */
  refused: Counts;
  /** Enemies killed, by kind. */
  kills: Counts;
  /** Bosses killed, by name. */
  bossKills: Counts;
  /** Party members who fell, by name (You included). */
  deaths: Counts;
  /** Damage each party member took, by name. */
  damageTaken: Counts;
  /** Healing each party member received, by name. */
  healingReceived: Counts;
  /** Where wipes happened, by "dungeon/room". */
  wipesAt: Counts;
  /** Items found, by rarity. */
  loot: Counts;
  dungeons: Record<string, DungeonRecord>;
  /** The most recent runs, newest first. */
  history: RunRecord[];
}

export const HISTORY_SIZE = 100;
const NUMBERS = ['runsWon', 'runsWiped', 'runsLeft', 'roomsCleared', 'roomsWiped', 'xpEarned', 'healing', 'overhealing', 'absorbed',
  'manaSpent', 'timeInCombat', 'biggestHeal', 'crits'] as const;
const COUNTS = ['casts', 'refused', 'kills', 'bossKills', 'deaths', 'damageTaken', 'healingReceived', 'wipesAt', 'loot'] as const;

export function emptyLifetime(): Lifetime {
  return {
    runsWon: 0, runsWiped: 0, runsLeft: 0, roomsCleared: 0, roomsWiped: 0, xpEarned: 0, healing: 0, overhealing: 0,
    absorbed: 0, manaSpent: 0, timeInCombat: 0, biggestHeal: 0, crits: 0,
    casts: {}, refused: {}, kills: {}, bossKills: {}, deaths: {}, damageTaken: {}, healingReceived: {}, wipesAt: {}, loot: {},
    dungeons: {}, history: [],
  };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const counts = (v: unknown): Counts => {
  const out: Counts = {};
  if (v && typeof v === 'object') for (const [k, n] of Object.entries(v)) if (num(n)) out[k] = num(n);
  return out;
};

/** Read saved records, keeping whatever is well formed. */
export function parseLifetime(raw: unknown): Lifetime {
  const lt = emptyLifetime();
  if (!raw || typeof raw !== 'object') return lt;
  const v = raw as Record<string, unknown>;
  for (const k of NUMBERS) lt[k] = num(v[k]);
  for (const k of COUNTS) lt[k] = counts(v[k]);
  if (v.dungeons && typeof v.dungeons === 'object') {
    for (const [id, d] of Object.entries(v.dungeons as Record<string, Record<string, unknown>>)) {
      lt.dungeons[id] = { runs: num(d?.runs), won: num(d?.won), wiped: num(d?.wiped), left: num(d?.left), roomsCleared: num(d?.roomsCleared),
        bestClear: typeof d?.bestClear === 'number' ? d.bestClear : null };
    }
  }
  if (Array.isArray(v.history)) lt.history = (v.history as RunRecord[]).filter(r => r && typeof r.at === 'string').slice(0, HISTORY_SIZE);
  return lt;
}

/** What happened in one fight so far, from its events. */
export interface Tally { casts: Counts; refused: Counts; kills: Counts; bossKills: Counts; deaths: Counts; damageTaken: Counts; healingReceived: Counts; loot: Counts; biggestHeal: number; crits: number }

export const emptyTally = (): Tally => ({ casts: {}, refused: {}, kills: {}, bossKills: {}, deaths: {}, damageTaken: {}, healingReceived: {}, loot: {}, biggestHeal: 0, crits: 0 });

const add = (c: Counts, k: string, n = 1) => { c[k] = (c[k] ?? 0) + n; };

/** Count a batch of events (mutates the tally you pass, which belongs to the UI). */
export function tallyEvents(t: Tally, events: GameEvent[], s: CombatState) {
  for (const e of events) {
    switch (e.type) {
      case 'castEnd': case 'instant': add(t.casts, `${e.spell}:${e.rank}`); break;
      case 'rejected': add(t.refused, e.reason); break;
      case 'loot': add(t.loot, e.item.rarity); break;
      case 'enemyDied': {
        const enemy = s.enemies[e.enemy];
        add(t.kills, enemy.def.kind);
        if (s.room.boss) add(t.bossKills, enemy.def.name);
        break;
      }
      case 'death': add(t.deaths, s.party[e.target].def.name); break;
      case 'damage': if (e.amount) add(t.damageTaken, s.party[e.target].def.name, e.amount); break;
      case 'heal':
        if (e.amount) add(t.healingReceived, s.party[e.target].def.name, e.amount);
        if (e.source !== 'renew') t.biggestHeal = Math.max(t.biggestHeal, e.amount + e.overheal);
        if (e.crit) t.crits++;
        break;
    }
  }
}

const merge = (a: Counts, b: Counts) => { const out = { ...a }; for (const [k, n] of Object.entries(b)) add(out, k, n); return out; };

/** Fold a finished room into the totals. */
export function foldRoom(lt: Lifetime, t: Tally, s: CombatState, dungeon: string): Lifetime {
  const cleared = s.outcome === 'clear';
  const d = lt.dungeons[dungeon] ?? { runs: 0, won: 0, wiped: 0, left: 0, roomsCleared: 0, bestClear: null };
  return {
    ...lt,
    roomsCleared: lt.roomsCleared + (cleared ? 1 : 0),
    roomsWiped: lt.roomsWiped + (cleared ? 0 : 1),
    xpEarned: lt.xpEarned + s.stats.xp,
    healing: lt.healing + s.stats.healing,
    overhealing: lt.overhealing + s.stats.overhealing,
    absorbed: lt.absorbed + s.stats.absorbed,
    manaSpent: lt.manaSpent + s.stats.manaSpent,
    timeInCombat: lt.timeInCombat + s.stats.time,
    biggestHeal: Math.max(lt.biggestHeal, t.biggestHeal),
    crits: lt.crits + t.crits,
    casts: merge(lt.casts, t.casts), refused: merge(lt.refused, t.refused), kills: merge(lt.kills, t.kills),
    bossKills: merge(lt.bossKills, t.bossKills), deaths: merge(lt.deaths, t.deaths), damageTaken: merge(lt.damageTaken, t.damageTaken),
    healingReceived: merge(lt.healingReceived, t.healingReceived), loot: merge(lt.loot, t.loot),
    wipesAt: cleared ? lt.wipesAt : merge(lt.wipesAt, { [`${dungeon}/${s.room.id}`]: 1 }),
    dungeons: { ...lt.dungeons, [dungeon]: { ...d, roomsCleared: d.roomsCleared + (cleared ? 1 : 0) } },
  };
}

/** Fold a finished run into the totals and the history. `deaths` = party members who fell during the run. */
export function foldRun(lt: Lifetime, run: RunState, deaths: number, at = new Date()): Lifetime {
  const outcome = run.ended ?? 'left';
  const d = lt.dungeons[run.dungeon] ?? { runs: 0, won: 0, wiped: 0, left: 0, roomsCleared: 0, bestClear: null };
  const record: RunRecord = {
    at: at.toISOString(), dungeon: run.dungeon, level: run.level, outcome,
    roomsCleared: run.room,
    xp: run.totals.xp, time: Math.round(run.totals.time), healing: Math.round(run.totals.healing),
    overhealing: Math.round(run.totals.overhealing), deaths,
  };
  const best = outcome === 'won' ? Math.min(d.bestClear ?? Infinity, run.totals.time) : d.bestClear;
  return {
    ...lt,
    runsWon: lt.runsWon + (outcome === 'won' ? 1 : 0),
    runsWiped: lt.runsWiped + (outcome === 'wiped' ? 1 : 0),
    runsLeft: lt.runsLeft + (outcome === 'left' ? 1 : 0),
    dungeons: {
      ...lt.dungeons,
      [run.dungeon]: { ...d, runs: d.runs + 1, [outcome]: d[outcome] + 1, bestClear: best === Infinity ? null : best },
    },
    history: [record, ...lt.history].slice(0, HISTORY_SIZE),
  };
}
