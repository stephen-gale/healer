// Gear: six slots, WoW's rarities, an item level, and a name. Gear raises your healing power (how much your heals and
// wards do). The numbers are set so that, at your level:
//   just the starting grey robe ≈ 0.8× healing  → dungeons feel hard
//   a full set of uncommon (green) ≈ 1.0×        → medium: the balance every dungeon is tuned and tested at
//   a full set of rare (blue) ≈ 1.25×            → easy
//   a full set of legendary ≈ 1.8×               → very easy (end-game bosses still ask for it)
// Items made for a lower level count for less as you level up, because each item's value scales with its level.
import { power } from '../engine/scaling';
import type { Item, Rarity, Slot } from '../engine/types';

export const SLOTS: Slot[] = ['head', 'shoulders', 'chest', 'weapon', 'hands', 'feet'];

/** Slot name shown to the player, and how much of your gear's power the slot carries. */
export const SLOT_INFO: Record<Slot, { label: string; weight: number }> = {
  head: { label: 'Helm', weight: 1.2 },
  shoulders: { label: 'Shoulders', weight: 1.0 },
  chest: { label: 'Robe', weight: 1.5 },
  weapon: { label: 'Staff', weight: 2.0 },
  hands: { label: 'Gloves', weight: 0.8 },
  feet: { label: 'Boots', weight: 0.8 },
};
const TOTAL_WEIGHT = SLOTS.reduce((t, s) => t + SLOT_INFO[s].weight, 0); // 7.3

export const RARITIES: Rarity[] = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary'];

/** WoW's quality colours and names; `value` is how much a slot's worth of this rarity adds. */
export const RARITY: Record<Rarity, { label: string; colour: string; value: number }> = {
  poor: { label: 'Poor', colour: '#9d9d9d', value: 0.02 },
  common: { label: 'Common', colour: '#ffffff', value: 0.045 },
  uncommon: { label: 'Uncommon', colour: '#1eff00', value: 0.08 },
  rare: { label: 'Rare', colour: '#0070dd', value: 0.16 },
  epic: { label: 'Epic', colour: '#a335ee', value: 0.25 },
  legendary: { label: 'Legendary', colour: '#ff8000', value: 0.36 },
};

/** Your healing power with no gear at all, in the same units as item ratings (per level of power). */
const BASE = 200;
const UNCOMMON_SET = TOTAL_WEIGHT * RARITY.uncommon.value * 100; // 58.4

/** An item's healing rating, shown on the item ("+12 healing"). */
export const itemRating = (item: Item) => Math.round(SLOT_INFO[item.slot].weight * RARITY[item.rarity].value * power(item.level) * 100);

export type Equipped = Record<Slot, Item | null>;

/** Your gear's multiplier on healing and wards at a level: 1 = a full uncommon set of that level. */
export function healPower(equipped: Equipped, level: number): number {
  const p = power(level);
  const rating = SLOTS.reduce((t, s) => t + (equipped[s] ? itemRating(equipped[s]!) : 0), 0);
  return (BASE * p + rating) / ((BASE + UNCOMMON_SET) * p);
}

export type GearFeel = 'Hard' | 'Medium' | 'Easy' | 'Very easy';
/** How dungeons of your level will feel with this gear. */
export function gearFeel(hp: number): GearFeel {
  return hp < 0.92 ? 'Hard' : hp < 1.12 ? 'Medium' : hp < 1.45 ? 'Easy' : 'Very easy';
}

// Names. Bases per slot; rarer items get grander names; legendaries are one of a kind per slot.
const BASES: Record<Slot, string[]> = {
  head: ['Cowl', 'Hood', 'Circlet'],
  shoulders: ['Mantle', 'Shoulderpads', 'Spaulders'],
  chest: ['Robe', 'Vestments', 'Raiment'],
  weapon: ['Staff', 'Greatstaff', 'Rod'],
  hands: ['Gloves', 'Handwraps', 'Mitts'],
  feet: ['Boots', 'Sandals', 'Slippers'],
};
const PREFIX: Partial<Record<Rarity, string[]>> = {
  poor: ['Tattered', 'Frayed', 'Worn', 'Threadbare'],
  common: ['Linen', 'Woollen', 'Simple', 'Sturdy'],
  rare: ['Sanctified', 'Dawnweave', 'Hallowed', 'Blessed'],
  epic: ['Radiant', 'Seraphic', 'Luminous', 'Exalted'],
};
const SUFFIX: Partial<Record<Rarity, string[]>> = {
  uncommon: ['of the Initiate', 'of Mending', 'of the Acolyte', 'of Light', 'of the Novice'],
  rare: ['of the Vigil', 'of Devotion', 'of Renewal'],
  epic: ['of the Choir', 'of the High Chapel', 'of the Dawnkeeper'],
};
const LEGENDARY: Record<Slot, string> = {
  head: 'Crown of the First Dawn',
  shoulders: 'Mantle of the Undying Light',
  chest: 'Raiment of the Eternal Vigil',
  weapon: 'Sunfall, Staff of the Last Prayer',
  hands: 'Gloves of Endless Mercy',
  feet: 'Sandals of the Pilgrim Saint',
};

/** A name for an item, from three numbers in [0, 1). */
export function itemName(slot: Slot, rarity: Rarity, a: number, b: number, c: number): string {
  if (rarity === 'legendary') return LEGENDARY[slot];
  const pick = <T>(list: T[] | undefined, n: number) => (list ? list[Math.floor(n * list.length)] : undefined);
  const base = pick(BASES[slot], a)!;
  const pre = pick(PREFIX[rarity], b);
  const suf = rarity === 'rare' || rarity === 'epic' ? (c < 0.5 ? pick(SUFFIX[rarity], c * 2) : undefined) : pick(SUFFIX[rarity], c);
  return [pre, base, suf].filter(Boolean).join(' ');
}

/** What every new character starts with. */
export const STARTING_ROBE: Item = { id: 'start-robe', slot: 'chest', rarity: 'poor', level: 1, name: 'Tattered Robe' };
export const emptyEquipped = (): Equipped => ({ head: null, shoulders: null, chest: null, weapon: null, hands: null, feet: null });
export const startingGear = (): Equipped => ({ ...emptyEquipped(), chest: STARTING_ROBE });

/** A full set of one rarity at a level (for tests and the balance checks). */
export function fullSet(rarity: Rarity, level: number): Equipped {
  const e = emptyEquipped();
  for (const s of SLOTS) e[s] = { id: `${rarity}-${s}`, slot: s, rarity, level, name: itemName(s, rarity, 0, 0, 0) };
  return e;
}

/** Is this a well-formed item (for reading saves)? */
export function isItem(v: unknown): v is Item {
  const i = v as Item;
  return !!i && typeof i.id === 'string' && SLOTS.includes(i.slot) && RARITIES.includes(i.rarity) && Number.isInteger(i.level) && i.level >= 1 && typeof i.name === 'string';
}
