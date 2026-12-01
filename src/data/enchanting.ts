// Enchanting: disenchant gear into reagents, then spend them on enchants. Disenchanting or enchanting raises your
// skill (1 to 50); a new set of enchants unlocks every 5 levels. The higher an item's rarity, the better what it
// gives: greys, whites and greens mostly Dust, greens and blues Essence, epics and legendaries Prismatic Essence.
import { next } from '../engine/rng';
import type { Item, Rarity } from '../engine/types';
import { ENCHANTS, REAGENTS, REAGENT_IDS, type EnchantDef, type ReagentId } from './enchants';
import type { Profile } from './profile';
import { SLOTS } from './items';

export const MAX_ENCHANTING = 50;
export type Reagents = Partial<Record<ReagentId, number>>;

/** What disenchanting an item of a rarity can give: [chance, reagent, min, max] rows; one row is rolled, plus the
 * `always` extras (epics and legendaries always give Prismatic Essence). */
type Row = [number, ReagentId, number, number];
export const DISENCHANT: Record<Rarity, { rows: Row[]; always?: Row[] }> = {
  poor: { rows: [[0.85, 'faintDust', 1, 1], [0.15, 'shimmerDust', 1, 1]] },
  common: { rows: [[0.75, 'faintDust', 1, 2], [0.2, 'shimmerDust', 1, 1], [0.05, 'lesserEssence', 1, 1]] },
  uncommon: { rows: [[0.25, 'faintDust', 1, 3], [0.25, 'shimmerDust', 1, 2], [0.3, 'lesserEssence', 1, 1], [0.2, 'greaterEssence', 1, 1]] },
  rare: { rows: [[0.15, 'shimmerDust', 1, 2], [0.15, 'radiantDust', 1, 2], [0.7, 'greaterEssence', 1, 2]] },
  epic: { rows: [[0.5, 'radiantDust', 1, 2], [0.5, 'greaterEssence', 1, 1]], always: [[1, 'prismaticEssence', 1, 1]] },
  legendary: { rows: [[1, 'radiantDust', 2, 3]], always: [[1, 'prismaticEssence', 2, 2]] },
};

/** A seed from an item's id, so the same item always disenchants the same way. */
const seedOf = (id: string) => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** What an item disenchants into. */
export function disenchantYield(item: Pick<Item, 'id' | 'rarity'>): Reagents {
  let st = seedOf(item.id);
  const r = () => { const [v, n] = next(st); st = n; return v; };
  const t = DISENCHANT[item.rarity], out: Reagents = {};
  const add = ([, id, lo, hi]: Row) => { out[id] = (out[id] ?? 0) + lo + Math.floor(r() * (hi - lo + 1)); };
  let x = r(), k = 0;
  while (k < t.rows.length - 1 && x >= t.rows[k][0]) { x -= t.rows[k][0]; k++; }
  add(t.rows[k]);
  t.always?.forEach(add);
  return out;
}

const skillUp = (p: Profile): Profile => ({ ...p, enchanting: Math.min(MAX_ENCHANTING, p.enchanting + 1) });
const addReagents = (have: Reagents, got: Reagents): Reagents => {
  const out = { ...have };
  for (const id of REAGENT_IDS) if (got[id]) out[id] = (out[id] ?? 0) + got[id]!;
  return out;
};

/** Disenchant an item from the bag or the bank: it's gone, its reagents are yours, and your skill may rise. */
export function disenchant(p: Profile, id: string): { profile: Profile; got: Reagents } {
  const item = p.bag.find(i => i.id === id) ?? p.bank.find(i => i.id === id);
  if (!item) return { profile: p, got: {} };
  const got = disenchantYield(item);
  const after = { ...p, bag: p.bag.filter(i => i.id !== id), bank: p.bank.filter(i => i.id !== id), reagents: addReagents(p.reagents, got) };
  return { profile: skillUp({ ...after, disenchanted: p.disenchanted + 1 }), got };
}

/** Mass disenchant: every grey and white item in the bag (never the bank). */
export const isJunk = (i: Pick<Item, 'rarity'>) => i.rarity === 'poor' || i.rarity === 'common';
export function massDisenchant(p: Profile): { profile: Profile; got: Reagents; count: number } {
  let profile = p, got: Reagents = {}, count = 0;
  for (const item of p.bag.filter(isJunk)) {
    const r = disenchant(profile, item.id);
    profile = r.profile; got = addReagents(got, r.got); count++;
  }
  return { profile, got, count };
}

/** Fusing and breaking: 5 of one reagent make 1 of the next quality up (same kind), and 1 breaks into 5 of the one below. */
export const FUSE = 5;
const tierOf = (id: ReagentId, step: 1 | -1) =>
  REAGENT_IDS.find(x => REAGENTS[x].kind === REAGENTS[id].kind && REAGENTS[x].tier === REAGENTS[id].tier + step) ?? null;
export const fusesInto = (id: ReagentId) => tierOf(id, 1);
export const breaksInto = (id: ReagentId) => tierOf(id, -1);
export function fuse(p: Profile, id: ReagentId): Profile {
  const to = fusesInto(id);
  if (!to || (p.reagents[id] ?? 0) < FUSE) return p;
  return { ...p, reagents: addReagents(p.reagents, { [id]: -FUSE, [to]: 1 }) };
}
export function breakDown(p: Profile, id: ReagentId): Profile {
  const to = breaksInto(id);
  if (!to || (p.reagents[id] ?? 0) < 1) return p;
  return { ...p, reagents: addReagents(p.reagents, { [id]: -1, [to]: FUSE }) };
}

export const enchantsKnown = (skill: number) => ENCHANTS.filter(e => e.level <= skill);
/** The next set of enchants and the level they come at. */
export const nextEnchants = (skill: number) => {
  const lvl = ENCHANTS.map(e => e.level).filter(l => l > skill).sort((a, b) => a - b)[0];
  return lvl ? { level: lvl, enchants: ENCHANTS.filter(e => e.level === lvl) } : null;
};
export const canAfford = (p: Profile, e: EnchantDef) => REAGENT_IDS.every(id => (p.reagents[id] ?? 0) >= (e.cost[id] ?? 0));

/** Items an enchant could go on: what you wear in its slot, and matching items in the bag and bank. */
export const enchantTargets = (p: Profile, e: EnchantDef): Item[] =>
  [p.equipped[e.slot], ...p.bag, ...p.bank].filter((i): i is Item => !!i && i.slot === e.slot);

/** Put an enchant on an item (wherever it is), replacing any enchant it had; costs the reagents, raises your skill. */
export function applyEnchant(p: Profile, enchantId: string, itemId: string): Profile {
  const e = ENCHANTS.find(x => x.id === enchantId);
  if (!e || e.level > p.enchanting || !canAfford(p, e)) return p;
  const on = (i: Item | null) => (i && i.id === itemId && i.slot === e.slot ? { ...i, enchant: e.id } : i);
  const equipped = { ...p.equipped };
  for (const s of SLOTS) equipped[s] = on(equipped[s]);
  const bag = p.bag.map(i => on(i)!), bank = p.bank.map(i => on(i)!);
  const changed = [...SLOTS.map(s => equipped[s]), ...bag, ...bank].some(i => i?.id === itemId && i.enchant === e.id);
  if (!changed) return p;
  const reagents = { ...p.reagents };
  for (const id of REAGENT_IDS) if (e.cost[id]) reagents[id] = (reagents[id] ?? 0) - e.cost[id]!;
  return skillUp({ ...p, equipped, bag, bank, reagents, enchanted: p.enchanted + 1 });
}
