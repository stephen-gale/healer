// Loot drops, seeded like everything else in the engine. Pack enemies have a small chance of mostly greys and whites;
// a sub boss always drops a blue and a grey or white; the boss always drops a piece of the dungeon's set and a grey or
// white. Items are made at the fight's loot level: your level, held within the dungeon's bracket.
import { RARITIES, SLOTS, itemName, rollStats, setForDungeon, setItem, uniqueItem } from '../data/items';
import { roll } from './rng';
import type { CombatState, Item, Rarity } from './types';

/** Chance that a pack enemy drops an item. */
export const MOB_DROP_CHANCE = 0.08;

/** Rarity odds, in RARITIES order: poor, common, uncommon, rare, epic, legendary. */
/** A pack enemy's drop: mostly grey or white, sometimes green, very occasionally blue. */
export const MOB_ODDS = [0.45, 0.4, 0.14, 0.01, 0, 0];
/** Sub boss: always a blue, plus a grey or a white. Boss: always a piece of the dungeon's set, plus a grey or a white,
 * and its named item if it has one (only Vaelith so far) at EPIC_CHANCE. */
export const EPIC_CHANCE = 0.2;
/** The grey-or-white extra: this share are grey. */
export const GREY_SHARE = 0.5;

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
const greyOrWhite = (s: CombatState) => makeItem(s, roll(s) < GREY_SHARE ? 'poor' : 'common');

/** What an enemy drops when it dies. Only call on a state you own (a clone). */
export function rollDrops(s: CombatState): Item[] {
  if (!s.lootLevel) return [];
  const room = s.room;
  if (!room.boss) return roll(s) < MOB_DROP_CHANCE ? [makeItem(s, pickRarity(s, MOB_ODDS))] : [];
  if (room.sub) return [makeItem(s, 'rare'), greyOrWhite(s)];
  const out: Item[] = [];
  if (room.epic && roll(s) < EPIC_CHANCE) out.push(uniqueItem(room.epic, s.lootLevel, newId(s)));
  const set = s.lootSet && setForDungeon(s.lootSet);
  out.push(set ? setItem(set, SLOTS[Math.floor(roll(s) * SLOTS.length)], s.lootLevel, newId(s)) : makeItem(s, 'rare'));
  out.push(greyOrWhite(s));
  return out;
}
