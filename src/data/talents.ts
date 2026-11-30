// Talents: one point per level from level 10 (21 at the cap of 30), as in Classic WoW. Tiers open every 5 points
// spent. Inspired by the Classic Priest's Discipline and Holy trees, with our own names. Respec is free.
import type { Mods, SpellId } from '../engine/types';
import { spellsForLevel } from './content';
import { gearMods, type Equipped } from './items';

export type TalentId = 'focus' | 'blessed' | 'plea' | 'swift' | 'lasting' | 'wards' | 'quiet' | 'clarity' | 'calm' | 'radiant' | 'retreat';
export interface TalentDef {
  id: TalentId; name: string; max: number; tier: number; text: (rank: number) => string;
  /** Column in the tree (0–2) and its icon. */
  col: number; icon: string;
  /** Needs this talent maxed first (an arrow in the tree, as in WoW). */
  req?: TalentId;
  /** Teaches this spell (Classic's Desperate Prayer and Inner Focus). */
  grants?: SpellId;
}

/** Points spent before a tier opens. */
export const TIER_POINTS = [0, 5, 10, 15];
export const FIRST_TALENT_LEVEL = 10;

export const TALENTS: TalentDef[] = [
  { id: 'focus', name: 'Focused Mind', max: 5, tier: 0, col: 0, icon: 'book', text: r => `Spells cost ${2 * r}% less` },
  { id: 'blessed', name: 'Blessed Hands', max: 5, tier: 0, col: 2, icon: 'star', text: r => `+${r}% crit chance` },
  { id: 'plea', name: 'Desperate Plea', max: 1, tier: 0, col: 1, icon: 'plea', grants: 'plea', text: () => 'Learn Desperate Plea: instantly heal yourself (2 min)' },
  { id: 'swift', name: 'Swift Prayers', max: 5, tier: 1, col: 0, icon: 'rapid', text: r => `Lesser Mend and Mend cast ${(0.1 * r).toFixed(1)}s faster` },
  { id: 'lasting', name: 'Lasting Light', max: 3, tier: 1, col: 1, icon: 'renewal', text: r => `Renewal heals ${5 * r}% more` },
  { id: 'wards', name: 'Sturdy Wards', max: 3, tier: 1, col: 2, icon: 'warding', text: r => `Word of Warding absorbs ${5 * r}% more` },
  { id: 'quiet', name: 'Quiet Grace', max: 5, tier: 2, col: 0, icon: 'recede', text: r => `Your healing makes ${4 * r}% less threat` },
  { id: 'clarity', name: 'Inner Clarity', max: 1, tier: 2, col: 1, icon: 'clarity', grants: 'clarity', text: () => 'Learn Inner Clarity: next spell free and 25% likelier to crit (3 min)' },
  { id: 'calm', name: 'Calm Mind', max: 3, tier: 2, col: 2, icon: 'cleanse', text: r => `Keep ${10 * r}% of fast mana regen while casting` },
  { id: 'retreat', name: 'Swift Retreat', max: 2, tier: 3, col: 0, icon: 'door', req: 'quiet', text: r => `Recede's cooldown ${5 * r}s shorter` },
  { id: 'radiant', name: 'Radiant Healing', max: 5, tier: 3, col: 2, icon: 'mend', text: r => `Heals and wards ${2 * r}% stronger` },
];
export const talentById = (id: string) => TALENTS.find(t => t.id === id);

export type Talents = Partial<Record<TalentId, number>>;

export const talentPoints = (level: number) => Math.max(0, level - FIRST_TALENT_LEVEL + 1);
export const spent = (t: Talents) => Object.values(t).reduce((a, b) => a + (b ?? 0), 0);
/** Points spent in tiers below this one. */
const spentBelow = (t: Talents, tier: number) => TALENTS.filter(d => d.tier < tier).reduce((a, d) => a + (t[d.id] ?? 0), 0);

/** Can you add a rank to this talent now? */
export function canLearn(t: Talents, id: TalentId, level: number): boolean {
  const d = talentById(id);
  if (!d) return false;
  const reqMet = !d.req || (t[d.req] ?? 0) >= talentById(d.req)!.max;
  return spent(t) < talentPoints(level) && (t[id] ?? 0) < d.max && spentBelow(t, d.tier) >= TIER_POINTS[d.tier] && reqMet;
}

/** Why you can't add a rank now (empty if you can). */
export function whyNot(t: Talents, id: TalentId, level: number): string {
  const d = talentById(id)!;
  if ((t[id] ?? 0) >= d.max) return 'Maxed';
  if (spentBelow(t, d.tier) < TIER_POINTS[d.tier]) return `Needs ${TIER_POINTS[d.tier]} points in the tiers above`;
  if (d.req && (t[d.req] ?? 0) < talentById(d.req)!.max) return `Needs ${talentById(d.req)!.name} maxed`;
  if (spent(t) >= talentPoints(level)) return level < FIRST_TALENT_LEVEL ? `First point at level ${FIRST_TALENT_LEVEL}` : 'No points left';
  return '';
}
export const learn = (t: Talents, id: TalentId, level: number): Talents => (canLearn(t, id, level) ? { ...t, [id]: (t[id] ?? 0) + 1 } : t);
export const tierOpen = (t: Talents, tier: number) => spentBelow(t, tier) >= TIER_POINTS[tier];

/** Read saved talents; anything invalid (unknown, over the max, too many points, tiers skipped) resets them all. */
export function parseTalents(v: unknown, level: number): Talents {
  if (!v || typeof v !== 'object') return {};
  let out: Talents = {};
  // Re-learn in tier order so the tier rules are checked.
  const raw = v as Record<string, unknown>;
  for (const d of [...TALENTS].sort((a, b) => a.tier - b.tier)) {
    const n = raw[d.id];
    if (n === undefined) continue;
    if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > d.max) return {};
    for (let k = 0; k < (n as number); k++) {
      const next = learn(out, d.id, level);
      if (next === out) return {};
      out = next;
    }
  }
  return out;
}

/** What your talents change in a fight. */
export function talentMods(t: Talents): Partial<Mods> & { healMult: number; critAdd: number } {
  const r = (id: TalentId) => t[id] ?? 0;
  return {
    cost: 1 - 0.02 * r('focus'),
    critAdd: 0.01 * r('blessed'),
    castCut: 0.1 * r('swift'),
    hotMult: 1 + 0.05 * r('lasting'),
    absorbMult: 1 + 0.05 * r('wards'),
    threat: 1 - 0.04 * r('quiet'),
    castRegen: 0.1 * r('calm'),
    healMult: 1 + 0.02 * r('radiant'),
    fadeCd: 5 * r('retreat'),
  };
}

/** Everything that shapes a fight for you: gear (with set bonuses) and talents. */
export function combatMods(equipped: Equipped, talents: Talents, level: number): Mods {
  const g = gearMods(equipped, level);
  const { healMult, critAdd, ...rest } = talentMods(talents);
  return { ...g, ...rest, heal: g.heal * healMult, crit: g.crit + critAdd };
}

/** Spells your talents teach. */
export const talentSpells = (t: Talents): SpellId[] => TALENTS.filter(d => d.grants && (t[d.id] ?? 0) > 0).map(d => d.grants!);
/** Every spell you know: from levelling and from talents. */
export const knownSpells = (level: number, t: Talents): SpellId[] => [...spellsForLevel(level), ...talentSpells(t)];
