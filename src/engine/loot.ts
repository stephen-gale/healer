// Loot drops, seeded like everything else in the engine. A boss always drops one item; each other enemy has a small
// chance. Rarity odds differ for bosses and mobs (WoW-like: greys and whites are common off mobs, bosses drop greens
// and better). Items are made at the fight's loot level: your level, held within the dungeon's bracket.
import { RARITIES, SLOTS, itemName, rollStats, setForDungeon, setItem, uniqueItem } from '../data/items';
import { roll } from './rng';
import type { CombatState, Item, Rarity } from './types';

/** Chance that a non-boss enemy drops an item. */
export const MOB_DROP_CHANCE = 0.08;

/** Rarity odds, in RARITIES order: poor, common, uncommon, rare, epic, legendary. */
/** A mob's drop: grey, white, green, and now and then a blue. */
export const MOB_ODDS = [0.4, 0.33, 0.24, 0.03, 0, 0];
/** A boss's drop: its named item (only Vaelith has one so far), else a piece of the dungeon's set (an epic, about one
 * kill in three), else a standalone blue (40% of kills) or a green. */
export const EPIC_CHANCE = 0.2;
export const SET_CHANCE = 1 / 3;
/** Of the rest, how often a boss drops a standalone blue (else a green). */
export const BLUE_CHANCE = 0.6;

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

const newId = (s: CombatState) => `${s.lootLevel}-${Math.floor(roll(s) * 2 ** 32).toString(36)}`;

/** Roll for a drop when an enemy dies. Only call on a state you own (a clone). Mobs sometimes drop greys, whites or
 * greens (blues now and then); a boss always drops something: its named item (if it has one), a piece of the
 * dungeon's set, a blue or a green. */
export function rollDrop(s: CombatState, boss: boolean): Item | null {
  if (!s.lootLevel) return null;
  if (!boss) return roll(s) < MOB_DROP_CHANCE ? makeItem(s, pickRarity(s, MOB_ODDS)) : null;
  if (s.room.epic && roll(s) < EPIC_CHANCE) return uniqueItem(s.room.epic, s.lootLevel, newId(s));
  const set = s.lootSet && setForDungeon(s.lootSet);
  if (set && roll(s) < SET_CHANCE) return setItem(set, SLOTS[Math.floor(roll(s) * SLOTS.length)], s.lootLevel, newId(s));
  return makeItem(s, roll(s) < BLUE_CHANCE ? 'rare' : 'uncommon');
}
