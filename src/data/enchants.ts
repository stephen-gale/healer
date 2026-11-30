// Enchanting's reagents and enchants (the profession's rules are in src/data/enchanting.ts). Modelled on WoW's
// Enchanting, with our own names: disenchanting gear gives Dust and Essence in three qualities; an enchant adds points
// of one attribute to one slot's item, and higher enchants need better reagents rather than just more of them.
import type { Attr, Rarity, Slot } from '../engine/types';

export type ReagentId = 'faintDust' | 'shimmerDust' | 'radiantDust' | 'lesserEssence' | 'greaterEssence' | 'prismaticEssence';
export const REAGENTS: Record<ReagentId, { name: string; kind: 'dust' | 'essence'; tier: 1 | 2 | 3; rarity: Rarity }> = {
  faintDust: { name: 'Faint Dust', kind: 'dust', tier: 1, rarity: 'common' },
  shimmerDust: { name: 'Shimmering Dust', kind: 'dust', tier: 2, rarity: 'uncommon' },
  radiantDust: { name: 'Radiant Dust', kind: 'dust', tier: 3, rarity: 'rare' },
  lesserEssence: { name: 'Lesser Essence', kind: 'essence', tier: 1, rarity: 'uncommon' },
  greaterEssence: { name: 'Greater Essence', kind: 'essence', tier: 2, rarity: 'rare' },
  prismaticEssence: { name: 'Prismatic Essence', kind: 'essence', tier: 3, rarity: 'epic' },
};
export const REAGENT_IDS = Object.keys(REAGENTS) as ReagentId[];

export interface EnchantDef {
  id: string; name: string; slot: Slot; attr: Attr; points: number;
  /** Enchanting level it's learned at (one new set every 5 levels). */
  level: number;
  cost: Partial<Record<ReagentId, number>>;
}

const e = (id: string, name: string, slot: Slot, attr: Attr, points: number, level: number, cost: EnchantDef['cost']): EnchantDef =>
  ({ id, name, slot, attr, points, level, cost });

/** Every enchant, by the level it's learned at. Levels 1–14 use Faint Dust and Lesser Essence, 15–29 Shimmering Dust
 * and Greater Essence, 30–44 Radiant Dust and Greater Essence, 45–50 Radiant Dust and Prismatic Essence. */
export const ENCHANTS: EnchantDef[] = [
  e('robeInt1', 'Robe: Minor Intellect', 'chest', 'int', 2, 1, { faintDust: 3 }),
  e('handsHst1', 'Gloves: Minor Haste', 'hands', 'hst', 2, 5, { faintDust: 4, lesserEssence: 1 }),
  e('feetSpr1', 'Boots: Minor Spirit', 'feet', 'spr', 2, 5, { faintDust: 4, lesserEssence: 1 }),
  e('robeSp1', 'Robe: Minor Spell Power', 'chest', 'sp', 3, 10, { faintDust: 5, lesserEssence: 1 }),
  e('staffSp1', 'Staff: Minor Spell Power', 'weapon', 'sp', 3, 10, { faintDust: 4, lesserEssence: 2 }),
  e('shoulderSpr2', 'Shoulders: Spirit', 'shoulders', 'spr', 4, 15, { shimmerDust: 3, greaterEssence: 1 }),
  e('robeSpr2', 'Robe: Spirit', 'chest', 'spr', 5, 20, { shimmerDust: 4, greaterEssence: 1 }),
  e('headInt2', 'Helm: Intellect', 'head', 'int', 5, 20, { shimmerDust: 4, greaterEssence: 1 }),
  e('handsHst2', 'Gloves: Haste', 'hands', 'hst', 5, 25, { shimmerDust: 5, greaterEssence: 1 }),
  e('feetCrt2', 'Boots: Critical Strike', 'feet', 'crt', 4, 25, { shimmerDust: 5, greaterEssence: 1 }),
  e('staffSp3', 'Staff: Spell Power', 'weapon', 'sp', 7, 30, { radiantDust: 3, greaterEssence: 2 }),
  e('robeInt3', 'Robe: Greater Intellect', 'chest', 'int', 8, 35, { radiantDust: 4, greaterEssence: 2 }),
  e('shoulderCrt3', 'Shoulders: Critical Strike', 'shoulders', 'crt', 6, 40, { radiantDust: 4, greaterEssence: 2 }),
  e('headSp3', 'Helm: Spell Power', 'head', 'sp', 7, 40, { radiantDust: 4, greaterEssence: 2 }),
  e('staffSp4', 'Staff: Greater Spell Power', 'weapon', 'sp', 10, 45, { radiantDust: 3, prismaticEssence: 1 }),
  e('robeSp4', 'Robe: Greater Spell Power', 'chest', 'sp', 10, 50, { radiantDust: 4, prismaticEssence: 1 }),
  e('handsHst4', 'Gloves: Greater Haste', 'hands', 'hst', 9, 50, { radiantDust: 4, prismaticEssence: 1 }),
];
export const enchantById = (id: string) => ENCHANTS.find(x => x.id === id);
