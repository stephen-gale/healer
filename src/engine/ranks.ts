// Spell ranks, as in WoW: levelling up teaches higher ranks of the spells you know. A higher rank heals (or shields)
// more and costs more mana, scaled to the level you learn it at (src/engine/scaling.ts). Your mana pool and regen grow
// with your level too, so a fight at your own level always allows about the same number of casts.
import { SPELLS } from '../data/content';
import { power } from './scaling';
import type { SpellId } from './types';

/** Your rank of a spell at a level (0 = not learned yet). */
export const rankAt = (spell: SpellId, level: number) => SPELLS[spell].ranks.filter(l => l <= level).length;

export interface SpellRank {
  rank: number;
  cost: number;
  /** Direct heal, total heal over time and absorb at this rank (0 where the spell doesn't do it). */
  heal: number;
  hot: number;
  absorb: number;
  /** Extra crit chance (Inner Clarity). */
  critBonus?: number;
}

/** What a given rank of a spell does. Rank n is scaled to the level it's learned at.
 * (Rank 0 only happens in tests that hand out spells early: base numbers.) */
export function spellRank(spell: SpellId, rank: number): SpellRank {
  const def = SPELLS[spell];
  const f = rank ? power(def.ranks[Math.min(rank, def.ranks.length) - 1]) : 1;
  const r = (n = 0) => Math.round(n * f);
  return { rank, cost: r(def.cost), heal: r(def.heal), hot: r(def.hot), absorb: r(def.absorb) };
}

/** What a spell does at your level (its highest rank you know). */
export const spellAt = (spell: SpellId, level: number): SpellRank => spellRank(spell, rankAt(spell, level));

/** New ranks (rank 1 = a new spell) learned on reaching a level after `from` and up to `to`, in level order. */
export function ranksLearned(from: number, to: number): { spell: SpellId; rank: number; level: number }[] {
  const out: { spell: SpellId; rank: number; level: number }[] = [];
  for (const spell of (Object.keys(SPELLS) as SpellId[]).filter(k => !SPELLS[k].talent)) {
    SPELLS[spell].ranks.forEach((lvl, i) => { if (lvl > from && lvl <= to) out.push({ spell, rank: i + 1, level: lvl }); });
  }
  return out.sort((a, b) => a.level - b.level);
}

/** The next rank or spell still to learn above a level, if any. */
export const nextRank = (level: number) => ranksLearned(level, Infinity)[0];

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
