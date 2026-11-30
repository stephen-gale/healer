// Gear: six slots, WoW's rarities, an item level, a name and attribute points (Spirit, Intellect, Spell Power, Haste).
// Your attributes are a base from your level plus your gear's points. Each attribute's effect is set against "par",
// what a full set of uncommon (green) gear of your level gives, so at your level:
//   just the starting grey robe → dungeons feel hard
//   a full set of green          → medium: every attribute exactly 1×, the balance every dungeon is tuned at
//   a full set of blue           → easy
//   a full set of legendary      → very easy (the level 30 end-game boss, to come, will still ask for it)
// Spell Power counts the most; Intellect, Spirit and Haste about half as much each.
import { enchantById } from './enchants';
import type { SpellId, SetId, Attr, Item, Mods, Rarity, Slot } from '../engine/types';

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

/** WoW's quality colours and names; `ilvl` is how far the rarity lifts an item's level above the level it dropped at
 * (as in WoW, a blue has a higher item level than a green from the same dungeon). */
export const RARITY: Record<Rarity, { label: string; colour: string; ilvl: number }> = {
  poor: { label: 'Poor', colour: '#9d9d9d', ilvl: -10 },
  common: { label: 'Common', colour: '#ffffff', ilvl: -7 },
  uncommon: { label: 'Uncommon', colour: '#1eff00', ilvl: 0 },
  rare: { label: 'Rare', colour: '#0070dd', ilvl: 9 },
  epic: { label: 'Epic', colour: '#a335ee', ilvl: 15 },
  legendary: { label: 'Legendary', colour: '#ff8000', ilvl: 20 },
};

/** Item level of an item of a rarity that dropped at a level (at least 1). */
export const ilvlFor = (rarity: Rarity, level: number) => Math.max(1, level + RARITY[rarity].ilvl);
/** An item's item level: higher always means at least as many points in the same slot. */
export const itemLevel = (item: Pick<Item, 'rarity' | 'level' | 'set'>) =>
  item.set ? ilvlFor('rare', item.level) + SET_ILVL : ilvlFor(item.rarity, item.level);
/** Set pieces sit this many item levels above blues of their level (so carry a few more points). */
export const SET_ILVL = 3;

export const ATTRS: Attr[] = ['spr', 'int', 'sp', 'hst', 'crt'];
export const ATTR_INFO: Record<Attr, { name: string; short: string; does: string }> = {
  spr: { name: 'Spirit', short: 'Spr', does: 'Mana regen' },
  int: { name: 'Intellect', short: 'Int', does: 'Max mana' },
  sp: { name: 'Spell Power', short: 'SP', does: 'Healing' },
  hst: { name: 'Haste', short: 'Hst', does: 'Cast speed' },
  crt: { name: 'Critical Strike', short: 'Crit', does: 'Crit chance' },
};

/** Points per slot weight at item level 1; each item level adds 8% (so +9 item levels, a blue, is about double). */
const POINTS_AT_1 = 1.336;
const ILVL_GROWTH = 1.08;
const pointsAt = (ilvl: number) => POINTS_AT_1 * ILVL_GROWTH ** (ilvl - 1);
/** Attribute points an item carries (at least 1): set only by its slot and item level. */
export const budgetAt = (slot: Slot, ilvl: number) => Math.max(1, Math.round(SLOT_INFO[slot].weight * pointsAt(ilvl)));
/** Attribute points of an item of a slot and rarity that dropped at a level. */
export const itemBudget = (slot: Slot, rarity: Rarity, level: number) => budgetAt(slot, ilvlFor(rarity, level));

/** How many different attributes an item of a rarity spreads its points across. */
export const ATTR_COUNT: Record<Rarity, [number, number]> = { poor: [1, 1], common: [1, 1], uncommon: [1, 2], rare: [2, 2], epic: [3, 4], legendary: [5, 5] };

/** Points per attribute a full green set of a level gives ("par"). */
export const par = (level: number) => (TOTAL_WEIGHT * pointsAt(level)) / ATTRS.length;
/** Your base attributes at a level, before gear: relative to par, Spell Power's base is smallest so gear moves it most. */
// Critical Strike's base is smallest of all: with no gear you crit 5%, with full greens 10%.
const BASE_X: Record<Attr, number> = { sp: 4, int: 9, spr: 9, hst: 9, crt: 1 };
export const baseAttr = (a: Attr, level: number) => BASE_X[a] * par(level);

export const itemPoints = (item: Item) => ATTRS.reduce((t, a) => t + (item.stats[a] ?? 0), 0);

export type Equipped = Record<Slot, Item | null>;

/** Gear's points per attribute. */
export function gearAttrs(equipped: Equipped): Record<Attr, number> {
  const out: Record<Attr, number> = { spr: 0, int: 0, sp: 0, hst: 0, crt: 0 };
  for (const s of SLOTS) {
    const i = equipped[s];
    if (!i) continue;
    for (const a of ATTRS) out[a] += i.stats[a] ?? 0;
    const en = i.enchant ? enchantById(i.enchant) : undefined;
    if (en) out[en.attr] += en.points;
  }
  return out;
}

/** Your attribute totals (base + gear) at a level. */
export function attributes(equipped: Equipped, level: number): Record<Attr, number> {
  const g = gearAttrs(equipped);
  return Object.fromEntries(ATTRS.map(a => [a, baseAttr(a, level) + g[a]])) as Record<Attr, number>;
}

/** An attribute's effect: 1 at par (full green set of your level). */
const effect = (a: Attr, total: number, level: number) => total / (baseAttr(a, level) + par(level));

/** Critical heal chance with a full green set of your level; a crit heals 1.5×. */
export const CRIT_AT_PAR = 0.1;
export const CRIT_HEAL = 1.5; // the engine uses the same number

/** What your gear does in a fight, at your level. */
export function gearMods(equipped: Equipped, level: number): Mods {
  const t = attributes(equipped, level);
  const mods: Mods = {
    heal: effect('sp', t.sp, level), mana: effect('int', t.int, level), regen: effect('spr', t.spr, level), haste: effect('hst', t.hst, level),
    crit: CRIT_AT_PAR * effect('crt', t.crt, level),
  };
  for (const b of activeBonuses(equipped)) b.apply(mods);
  return mods;
}

/** One number for how strong your gear makes your healing (1 = full green set): heal × a share of mana, regen, speed. */
export const gearScore = (m: Mods) => m.heal * (0.5 + 0.25 * m.mana + 0.25 * m.regen) * (0.8 + 0.2 * m.haste) *
  (1 + (CRIT_HEAL - 1) * m.crit) / (1 + (CRIT_HEAL - 1) * CRIT_AT_PAR) *
  (m.hotRate && m.hotRate > 1 ? 1.04 : 1) * (m.critHaste ? 1.04 : 1) * (m.critInstant ? 1.05 : 1);

export type GearFeel = 'Hard' | 'Medium' | 'Easy' | 'Very easy';
/** How dungeons of your level will feel with this gear. */
export const gearFeel = (score: number): GearFeel => (score < 0.9 ? 'Hard' : score < 1.15 ? 'Medium' : score < 1.6 ? 'Easy' : 'Very easy');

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
export const STARTING_ROBE: Item = { id: 'start-robe', slot: 'chest', rarity: 'poor', level: 1, name: 'Tattered Robe', stats: { int: 1 } };
export const emptyEquipped = (): Equipped => ({ head: null, shoulders: null, chest: null, weapon: null, hands: null, feet: null });
export const startingGear = (): Equipped => ({ ...emptyEquipped(), chest: STARTING_ROBE });

/** Split a budget of points across attributes, from numbers in [0, 1). Staves always carry Spell Power. */
export function rollStats(slot: Slot, rarity: Rarity, level: number, r: () => number): Partial<Record<Attr, number>> {
  const budget = itemBudget(slot, rarity, level);
  const [lo, hi] = ATTR_COUNT[rarity];
  const count = Math.min(budget, lo + Math.floor(r() * (hi - lo + 1)));
  const pool = [...ATTRS];
  const picks: Attr[] = [];
  if (slot === 'weapon') { picks.push('sp'); pool.splice(pool.indexOf('sp'), 1); }
  while (picks.length < count) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  // Every chosen attribute gets a point, the rest are shared out at random.
  const stats: Partial<Record<Attr, number>> = {};
  picks.forEach(a => (stats[a] = 1));
  for (let k = count; k < budget; k++) { const a = picks[Math.floor(r() * picks.length)]; stats[a] = (stats[a] ?? 0) + 1; }
  return stats;
}

/** Even split of a budget across all attributes (for test sets: no randomness). */
function evenStats(slot: Slot, rarity: Rarity, level: number): Partial<Record<Attr, number>> {
  const b = itemBudget(slot, rarity, level), out: Partial<Record<Attr, number>> = {};
  const n = ATTRS.length;
  ATTRS.forEach((a, k) => (out[a] = Math.floor(b / n) + (k < b % n ? 1 : 0)));
  return out;
}

/** A full set of one rarity at a level, points spread evenly (for tests and balance checks). */
export function fullSet(rarity: Rarity, level: number): Equipped {
  const e = emptyEquipped();
  for (const s of SLOTS) e[s] = { id: `${rarity}-${s}`, slot: s, rarity, level, name: itemName(s, rarity, 0, 0, 0), stats: evenStats(s, rarity, level) };
  return e;
}

/** Points for an item saved before attributes existed, made up from its id so they never change. */
export function legacyStats(item: Omit<Item, 'stats'>): Partial<Record<Attr, number>> {
  let h = 2166136261;
  for (const ch of item.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) / 4294967296);
  return rollStats(item.slot, item.rarity, item.level, r);
}

/** Read a saved item: null if it's malformed; items from before attributes get theirs. */
export function readItem(v: unknown): Item | null {
  const i = v as Item;
  if (!i || typeof i.id !== 'string' || !SLOTS.includes(i.slot) || !RARITIES.includes(i.rarity) || !Number.isInteger(i.level) || i.level < 1 || typeof i.name !== 'string') return null;
  const stats: Partial<Record<Attr, number>> = {};
  if (i.stats && typeof i.stats === 'object') for (const a of ATTRS) { const n = (i.stats as Record<string, unknown>)[a]; if (typeof n === 'number' && n > 0) stats[a] = Math.floor(n); }
  const set = typeof i.set === 'string' && i.set in SETS ? i.set : undefined;
  const unique = typeof i.unique === 'string' && i.unique in UNIQUES ? i.unique : undefined;
  const enchant = typeof i.enchant === 'string' && enchantById(i.enchant)?.slot === i.slot ? i.enchant : undefined;
  // A set piece takes its set's rarity (Starward Regalia was epic before it became the Sanctum's blue set).
  const base: Omit<Item, 'stats'> = { id: i.id, slot: i.slot, rarity: set ? SETS[set].rarity : i.rarity, level: i.level, name: i.name, ...(set ? { set } : {}), ...(unique ? { unique } : {}), ...(enchant ? { enchant } : {}) };
  if (i.id === STARTING_ROBE.id) return { ...base, stats: { ...STARTING_ROBE.stats } };
  return { ...base, stats: Object.keys(stats).length ? fitBudget(stats, budgetAt(base.slot, itemLevel(base))) : legacyStats(base) };
}

/** Scale an item's points to its budget, keeping the mix (items rolled under older rules match their item level). */
export function fitBudget(stats: Partial<Record<Attr, number>>, budget: number): Partial<Record<Attr, number>> {
  const keys = ATTRS.filter(a => (stats[a] ?? 0) > 0);
  const total = keys.reduce((t, a) => t + stats[a]!, 0);
  if (total === budget || !keys.length) return stats;
  // Every attribute keeps at least a point; the rest go by largest share.
  const n = Math.max(budget, keys.length);
  const want = keys.map(a => ({ a, x: (stats[a]! / total) * n }));
  const out: Partial<Record<Attr, number>> = {};
  want.forEach(w => (out[w.a] = Math.max(1, Math.floor(w.x))));
  let left = n - keys.reduce((t, a) => t + out[a]!, 0);
  for (const w of [...want].sort((p, q) => (q.x % 1) - (p.x % 1))) { if (left <= 0) break; out[w.a]!++; left--; }
  while (left < 0) { const a = keys.filter(k => out[k]! > 1).sort((p, q) => out[q]! - out[p]!)[0]; if (!a) break; out[a]!--; left++; }
  return out;
}

// Gear sets: every dungeon has a blue set of six pieces, one per slot, that its boss can drop. Starward Regalia, from
// the end-game dungeon, keeps the bonuses Steve chose; the others share a plain set of stat bonuses.
export interface SetBonus { pieces: number; text: string; apply: (m: Mods) => void }
export interface SetDef { name: string; dungeon: string; rarity: Rarity; pieces: Record<Slot, { name: string; mix: Partial<Record<Attr, number>> }>; bonuses: SetBonus[] }

const MIXES: Record<Slot, Partial<Record<Attr, number>>> = {
  head: { sp: 3, int: 2, crt: 2, spr: 1 }, shoulders: { crt: 2, sp: 2, hst: 1, spr: 1 }, chest: { sp: 3, int: 2, spr: 2, crt: 1 },
  weapon: { sp: 4, crt: 2, int: 1, hst: 1 }, hands: { hst: 2, crt: 2, sp: 1 }, feet: { spr: 2, int: 2, hst: 1, crt: 1 },
};
const NOUNS: Record<Slot, string> = { head: 'Cowl', shoulders: 'Mantle', chest: 'Robes', weapon: 'Staff', hands: 'Handwraps', feet: 'Treads' };
// Helpers that stack with talents and other sets rather than overwrite them.
const spellHeal = (m: Mods, spell: SpellId, x: number) => { m.spellHeal = { ...m.spellHeal, [spell]: (m.spellHeal?.[spell] ?? 1) * x }; };
const spellCost = (m: Mods, spell: SpellId, x: number) => { m.spellCost = { ...m.spellCost, [spell]: (m.spellCost?.[spell] ?? 1) * x }; };
const spellCast = (m: Mods, spell: SpellId, sec: number) => { m.spellCast = { ...m.spellCast, [spell]: (m.spellCast?.[spell] ?? 0) + sec }; };
const bonus = (pieces: number, text: string, apply: (m: Mods) => void): SetBonus => ({ pieces, text, apply });
const blueSet = (dungeon: string, prefix: string, name: string, bonuses: SetBonus[]): SetDef => ({
  // Set pieces show as epic (purple) so they're easy to spot, but are as strong as blues (see itemLevel).
  name, dungeon, rarity: 'epic', bonuses,
  pieces: Object.fromEntries(SLOTS.map(sl => [sl, { name: `${prefix} ${NOUNS[sl]}`, mix: MIXES[sl] }])) as SetDef['pieces'],
});
// Every set has its own bonuses, suited to its dungeon's level and dangers; the full set's is the one to chase.
export const SETS: Record<SetId, SetDef> = {
  den: blueSet('den', 'Tunnelrunner', "Tunnelrunner's Garb", [
    bonus(2, '+5% max mana', m => { m.mana *= 1.05; }),
    bonus(4, 'Lesser Mend casts 0.3 s faster', m => spellCast(m, 'lesserHeal', 0.3)),
    bonus(6, 'Lesser Mend heals 30% more and costs 20% less', m => { spellHeal(m, 'lesserHeal', 1.3); spellCost(m, 'lesserHeal', 0.8); }),
  ]),
  crypt: blueSet('crypt', 'Gravewarden', "Gravewarden's Vestments", [
    bonus(2, '+8% mana regen', m => { m.regen *= 1.08; }),
    bonus(4, 'Word of Warding absorbs 15% more', m => { m.absorbMult = (m.absorbMult ?? 1) * 1.15; }),
    bonus(6, 'Frayed Soul lasts 8 s instead of 15, and wards absorb 15% more again', m => { m.lockoutCut = (m.lockoutCut ?? 0) + 7; m.absorbMult = (m.absorbMult ?? 1) * 1.15; }),
  ]),
  forge: blueSet('forge', 'Emberwoven', 'Emberwoven Regalia', [
    bonus(2, '+3% crit chance', m => { m.crit += 0.03; }),
    bonus(4, 'Critical heals heal 1.75× instead of 1.5×', m => { m.critMult = 1.75; }),
    bonus(6, 'Critical heals give back half their mana', m => { m.critRefund = 0.5; }),
  ]),
  thornwood: blueSet('thornwood', 'Thornweave', 'Thornweave Garb', [
    bonus(2, 'Renewal heals 10% more', m => spellHeal(m, 'renew', 1.1)),
    bonus(4, 'Renewal costs 25% less', m => spellCost(m, 'renew', 0.75)),
    bonus(6, 'Renewal also cures a disease, and heals 15% more again', m => { m.renewCleanses = true; spellHeal(m, 'renew', 1.15); }),
  ]),
  frostspire: blueSet('frostspire', 'Rimeguard', 'Rimeguard Vestments', [
    bonus(2, '+6% max mana', m => { m.mana *= 1.06; }),
    bonus(4, 'Unravel costs no mana', m => spellCost(m, 'dispel', 0)),
    bonus(6, 'Mend casts 0.5 s faster and heals 15% more', m => { spellCast(m, 'heal', 0.5); spellHeal(m, 'heal', 1.15); }),
  ]),
  saltmire: blueSet('saltmire', 'Tidebound', 'Tidebound Raiment', [
    bonus(2, '+10% mana regen', m => { m.regen *= 1.1; }),
    bonus(4, 'Keep 30% of fast mana regen while casting', m => { m.castRegen = Math.min(1, (m.castRegen ?? 0) + 0.3); }),
    bonus(6, 'Your heals also heal the most hurt other party member for 30%', m => { m.splash = (m.splash ?? 0) + 0.3; }),
  ]),
  stormreach: blueSet('stormreach', 'Galeborn', 'Galeborn Garb', [
    bonus(2, '+5% cast speed', m => { m.haste *= 1.05; }),
    bonus(4, 'Rapid Mend costs 25% less', m => spellCost(m, 'flashHeal', 0.75)),
    bonus(6, 'Heals on anyone under 35% health heal 40% more', m => { m.lowBoost = { below: 0.35, mult: 1.4 }; }),
  ]),
  starward: blueSet('sanctum', 'Starward', 'Starward Regalia', [
    bonus(2, 'Renewal ticks twice as fast', m => { m.hotRate = 2; }),
    bonus(4, 'A critical heal speeds your casting 20% for 8 s', m => { m.critHaste = 0.2; }),
    bonus(6, 'A critical heal makes your next cast instant', m => { m.critInstant = true; }),
  ]),
};
export const SET_IDS = Object.keys(SETS) as SetId[];
/** The blue set a dungeon's boss drops. */
export const setForDungeon = (dungeon: string): SetId | undefined => SET_IDS.find(id => SETS[id].dungeon === dungeon);

// Named drops. The first is Vaelith's staff Fallen Star, a legendary (more come with the next dungeon).
export const UNIQUES: Record<string, { name: string; slot: Slot; rarity: Rarity; mix: Partial<Record<Attr, number>> }> = {
  fallenStar: { name: 'Fallen Star', slot: 'weapon', rarity: 'legendary', mix: { sp: 5, crt: 3, int: 1, spr: 1 } },
};
/** A named item at a level. */
export function uniqueItem(key: string, level: number, id: string): Item {
  const u = UNIQUES[key];
  const base = { id, slot: u.slot, rarity: u.rarity, level, name: u.name, unique: key };
  return { ...base, stats: fitBudget(u.mix, budgetAt(u.slot, itemLevel(base))) };
}

/** A set piece for a slot at a level: its stats are the piece's mix scaled to its item level. */
export function setItem(set: SetId, slot: Slot, level: number, id: string): Item {
  const p = SETS[set].pieces[slot];
  const base = { id, slot, rarity: SETS[set].rarity, level, name: p.name, set };
  return { ...base, stats: fitBudget(p.mix, budgetAt(slot, itemLevel(base))) };
}

/** How many pieces of each set you wear. */
export function setCounts(equipped: Equipped): Partial<Record<SetId, number>> {
  const out: Partial<Record<SetId, number>> = {};
  for (const s of SLOTS) { const set = equipped[s]?.set; if (set) out[set] = (out[set] ?? 0) + 1; }
  return out;
}

/** The set bonuses your gear gives now. */
export const activeBonuses = (equipped: Equipped): SetBonus[] => {
  const c = setCounts(equipped);
  return SET_IDS.flatMap(id => SETS[id].bonuses.filter(b => (c[id] ?? 0) >= b.pieces));
};

/** A full set at a level (for balance tests), optionally with a named item swapped in. */
export function fullSetOf(set: SetId, level: number, unique?: string): Equipped {
  const e = emptyEquipped();
  for (const s of SLOTS) e[s] = setItem(set, s, level, `${set}-${s}`);
  if (unique) e[UNIQUES[unique].slot] = uniqueItem(unique, level, unique);
  return e;
}
