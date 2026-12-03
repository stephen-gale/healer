// Achievements: defeating each boss, wearing full green and full blue gear, and collecting each dungeon's blue set.
// Earned ones are kept in the profile with the time they were earned; check after anything that could earn one.
import { DUNGEONS } from './content';
import { RARITIES, SETS, SET_IDS, SLOTS, SLOT_INFO } from './items';
import type { Profile } from './profile';
import { levelFromXp } from './levels';
import type { Rarity, Slot } from '../engine/types';

export const ACHIEVEMENT_GROUPS = ['Progress', 'Bosses', 'Healing', 'Gear', 'Sets', 'Enchanting'] as const;
export type AchievementGroup = typeof ACHIEVEMENT_GROUPS[number];

/** What tapping an achievement shows: a progress bar for counts, or a checklist (items you have in full, missing ones greyed). */
export interface ChecklistEntry { name: string; got: boolean; item?: { slot: Slot; rarity: Rarity } }
export interface AchievementDetail { progress?: [have: number, need: number]; list?: ChecklistEntry[] }
export interface AchievementDef { id: string; name: string; sub: string; group: AchievementGroup; done: (p: Profile) => boolean; detail?: (p: Profile) => AchievementDetail }

/** Every achievement is worth this many points. */
export const ACHIEVEMENT_POINTS = 10;

const COLOUR_WORD: Record<Rarity, string> = { poor: 'Grey', common: 'White', uncommon: 'Green', rare: 'Blue', epic: 'Purple', legendary: 'Legendary' };
const prog = (have: (p: Profile) => number, need: number) => (p: Profile): AchievementDetail => ({ progress: [Math.min(need, have(p)), need] });
const meets = (p: Profile, s: Slot, r: Rarity) => { const i = p.equipped[s]; return !!i && RARITIES.indexOf(i.rarity) >= RARITIES.indexOf(r); };
/** Each slot: your item if it's good enough, otherwise the slot greyed out in the colour you need. */
const slotList = (r: Rarity) => (p: Profile): AchievementDetail => ({ list: SLOTS.map(s => {
  const i = p.equipped[s], got = meets(p, s, r);
  return got ? { name: i!.name, got, item: { slot: s, rarity: i!.rarity } } : { name: `${COLOUR_WORD[r]} ${SLOT_INFO[s].label.toLowerCase()}`, got, item: { slot: s, rarity: r } };
}) });
const setList = (id: string, has: (p: Profile, s: Slot) => boolean) => (p: Profile): AchievementDetail => ({
  list: SLOTS.map(s => ({ name: SETS[id].pieces[s].name, got: has(p, s), item: { slot: s, rarity: SETS[id].rarity } })),
});
const atLeast = (p: Profile, r: Rarity) => SLOTS.every(s => { const i = p.equipped[s]; return !!i && RARITIES.indexOf(i.rarity) >= RARITIES.indexOf(r); });
/** Set pieces you have now or have had. */
const owned = (p: Profile) => new Set([...p.collected, ...[...p.bag, ...p.bank, ...SLOTS.map(s => p.equipped[s])].filter(i => i?.set).map(i => `${i!.set}:${i!.slot}`)]);

const level = (p: Profile) => levelFromXp(p.xp).level;
const kills = (p: Profile) => Object.values(p.lifetime.kills).reduce((t, x) => t + x, 0);
const cleared = (p: Profile, id: string) => (p.lifetime.dungeons[id]?.won ?? 0) > 0;

export const ACHIEVEMENTS: AchievementDef[] = [
  // Progress.
  { id: 'level-10', name: 'Level 10', sub: 'Reach level 10', group: 'Progress', done: p => level(p) >= 10, detail: prog(level, 10) },
  { id: 'level-20', name: 'Level 20', sub: 'Reach level 20', group: 'Progress', done: p => level(p) >= 20, detail: prog(level, 20) },
  { id: 'level-30', name: 'Level 30', sub: 'Reach the level cap', group: 'Progress', done: p => level(p) >= 30, detail: prog(level, 30) },
  { id: 'clear-1', name: 'Dungeon Cleared', sub: 'Clear a dungeon', group: 'Progress', done: p => p.lifetime.runsWon >= 1 },
  { id: 'flawless', name: 'Flawless', sub: 'Clear a dungeon with no one falling', group: 'Progress', done: p => p.lifetime.history.some(r => r.outcome === 'won' && r.deaths === 0) },
  { id: 'clear-25', name: 'Seasoned', sub: 'Clear 25 dungeons', group: 'Progress', done: p => p.lifetime.runsWon >= 25, detail: prog(p => p.lifetime.runsWon, 25) },
  { id: 'clear-100', name: 'Veteran', sub: 'Clear 100 dungeons', group: 'Progress', done: p => p.lifetime.runsWon >= 100, detail: prog(p => p.lifetime.runsWon, 100) },
  { id: 'clear-all', name: 'Every Door Opened', sub: 'Clear every dungeon', group: 'Progress', done: p => DUNGEONS.every(d => cleared(p, d.id)),
    detail: p => ({ list: DUNGEONS.map(d => ({ name: d.name, got: cleared(p, d.id) })) }) },
  { id: 'kills-100', name: 'Pest Control', sub: 'Defeat 100 enemies', group: 'Progress', done: p => kills(p) >= 100, detail: prog(kills, 100) },
  { id: 'kills-1000', name: 'Thousand Fallen', sub: 'Defeat 1,000 enemies', group: 'Progress', done: p => kills(p) >= 1000, detail: prog(kills, 1000) },
  ...DUNGEONS.map(d => {
    const boss = d.rooms.find(r => r.boss && !r.sub)!, name = boss.enemies[0].name;
    return { id: `boss-${boss.id}`, name: `Defeated ${boss.name.replace(/^Boss · /, '')}`, sub: d.name, group: 'Bosses' as const, done: (p: Profile) => (p.lifetime.bossKills[name] ?? 0) > 0 };
  }),
  { id: 'full-uncommon', name: 'Full Uncommon gear', sub: 'Green or better in every slot', group: 'Gear', done: p => atLeast(p, 'uncommon'), detail: slotList('uncommon') },
  { id: 'full-rare', name: 'Full Rare gear', sub: 'Blue or better in every slot', group: 'Gear', done: p => atLeast(p, 'rare'), detail: slotList('rare') },
  { id: 'full-epic', name: 'Full Epic gear', sub: 'Purple or better in every slot', group: 'Gear', done: p => atLeast(p, 'epic'), detail: slotList('epic') },
  { id: 'full-set', name: 'Dressed for the Part', sub: 'Wear a whole set', group: 'Gear', done: p => SET_IDS.some(id => SLOTS.every(s => p.equipped[s]?.set === id)),
    // The set you're closest to wearing (by pieces worn), so the list shows the nearest goal.
    detail: p => {
      const worn = (id: string) => SLOTS.filter(s => p.equipped[s]?.set === id).length;
      const best = [...SET_IDS].sort((a, b) => worn(b) - worn(a))[0];
      return setList(best, (q, s) => q.equipped[s]?.set === best)(p);
    } },
  { id: 'legendary', name: 'Legendary!', sub: 'Find a legendary item', group: 'Gear', done: p => (p.lifetime.loot.legendary ?? 0) > 0 || [...p.bag, ...p.bank, ...SLOTS.map(s => p.equipped[s])].some(i => i?.rarity === 'legendary') },
  // Healing.
  { id: 'heal-100k', name: 'Mender', sub: 'Heal 100,000', group: 'Healing', done: p => p.lifetime.healing >= 100_000, detail: prog(p => p.lifetime.healing, 100_000) },
  { id: 'heal-1m', name: 'Lifeline', sub: 'Heal 1,000,000', group: 'Healing', done: p => p.lifetime.healing >= 1_000_000, detail: prog(p => p.lifetime.healing, 1_000_000) },
  { id: 'crits-100', name: 'Critical Care', sub: 'Land 100 critical heals', group: 'Healing', done: p => p.lifetime.crits >= 100, detail: prog(p => p.lifetime.crits, 100) },
  { id: 'absorb-50k', name: 'Unbreakable', sub: 'Absorb 50,000 damage with wards', group: 'Healing', done: p => p.lifetime.absorbed >= 50_000, detail: prog(p => p.lifetime.absorbed, 50_000) },
  ...SET_IDS.map(id => {
    const d = DUNGEONS.find(x => x.id === SETS[id].dungeon)!;
    return { id: `set-${id}`, name: `Set acquired: ${d.name}`, sub: SETS[id].name, group: 'Sets' as const, done: (p: Profile) => { const o = owned(p); return SLOTS.every(s => o.has(`${id}:${s}`)); },
      detail: setList(id, (p, s) => owned(p).has(`${id}:${s}`)) };
  }),
  // Enchanting.
  { id: 'ench-de', name: 'First disenchant', sub: 'Turn an item into reagents', group: 'Enchanting', done: p => p.disenchanted >= 1 },
  { id: 'ench-first', name: 'First enchant', sub: 'Enchant an item', group: 'Enchanting', done: p => p.enchanted >= 1 },
  { id: 'ench-prismatic', name: 'Prismatic', sub: 'Get Prismatic Essence', group: 'Enchanting', done: p => (p.reagents.prismaticEssence ?? 0) > 0 },
  { id: 'ench-25', name: 'Journeyman Enchanter', sub: 'Reach Enchanting 25', group: 'Enchanting', done: p => p.enchanting >= 25, detail: prog(p => p.enchanting, 25) },
  { id: 'ench-50', name: 'Master Enchanter', sub: 'Reach Enchanting 50', group: 'Enchanting', done: p => p.enchanting >= 50, detail: prog(p => p.enchanting, 50) },
  { id: 'ench-100', name: 'Dust to Dust', sub: 'Disenchant 100 items', group: 'Enchanting', done: p => p.disenchanted >= 100, detail: prog(p => p.disenchanted, 100) },
  { id: 'ench-all', name: 'Fully Enchanted', sub: 'Wear an enchant in every slot', group: 'Enchanting', done: p => SLOTS.every(s => !!p.equipped[s]?.enchant),
    detail: p => ({ list: SLOTS.map(s => { const i = p.equipped[s]; return { name: i?.enchant ? i.name : `${SLOT_INFO[s].label} enchant`, got: !!i?.enchant, item: { slot: s, rarity: i?.rarity ?? 'common' } }; }) }) },
];

/** Record any achievements now earned; returns the profile and the newly earned ones. */
export function checkAchievements(p: Profile, now: number): { profile: Profile; earned: AchievementDef[] } {
  const earned = ACHIEVEMENTS.filter(a => !p.achievements[a.id] && a.done(p));
  if (!earned.length) return { profile: p, earned };
  return { profile: { ...p, achievements: { ...p.achievements, ...Object.fromEntries(earned.map(a => [a.id, now])) } }, earned };
}

/** Your achievement points (10 for each achievement earned). */
export const achievementPoints = (p: Profile) => ACHIEVEMENTS.filter(a => p.achievements[a.id]).length * ACHIEVEMENT_POINTS;
