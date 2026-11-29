// Loot drops, seeded like everything else in the engine. A boss always drops one item; each other enemy has a small
// chance. Rarity odds differ for bosses and mobs (WoW-like: greys and whites are common off mobs, bosses drop greens
// and better). Items are made at the fight's loot level: your level, held within the dungeon's bracket.
import { RARITIES, SLOTS, itemName, rollStats, setItem } from '../data/items';
import { roll } from './rng';
import type { CombatState, Item, Rarity } from './types';

/** Chance that a non-boss enemy drops an item. */
export const MOB_DROP_CHANCE = 0.08;

/** Rarity odds, in RARITIES order: poor, common, uncommon, rare, epic, legendary. */
export const MOB_ODDS = [0.4, 0.35, 0.22, 0.03, 0, 0];
export const BOSS_ODDS = [0, 0, 0.55, 0.33, 0.1, 0.02];

function pickRarity(s: CombatState, odds: number[]): Rarity {
  let r = roll(s), i = 0;
  for (; i < odds.length - 1; i++) { if (r < odds[i]) break; r -= odds[i]; }
  return RARITIES[i];
}

/** Make an item of a rarity at the fight's loot level (advances the fight's generator). */
export function makeItem(s: CombatState, rarity: Rarity): Item {
  const slot = SLOTS[Math.floor(roll(s) * SLOTS.length)];
  const name = itemName(slot, rarity, roll(s), roll(s), roll(s));
  const id = `${s.lootLevel}-${Math.floor(roll(s) * 2 ** 32).toString(36)}`;
  const stats = rollStats(slot, rarity, s.lootLevel, () => roll(s));
  return { id, slot, rarity, level: s.lootLevel, name, stats };
}

/** Roll for a drop when an enemy dies. Only call on a state you own (a clone). The end-game boss always drops a
 * Starward Regalia piece, in a random slot (so the set is farmed over several kills). */
export function rollDrop(s: CombatState, boss: boolean, endgame = false): Item | null {
  if (!s.lootLevel) return null;
  if (boss && endgame) {
    const slot = SLOTS[Math.floor(roll(s) * SLOTS.length)];
    return setItem('starward', slot, s.lootLevel, `${s.lootLevel}-${Math.floor(roll(s) * 2 ** 32).toString(36)}`);
  }
  if (!boss && roll(s) >= MOB_DROP_CHANCE) return null;
  return makeItem(s, pickRarity(s, boss ? BOSS_ODDS : MOB_ODDS));
}
