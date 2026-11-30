// Achievements: defeating each boss, wearing full green and full blue gear, and collecting each dungeon's blue set.
// Earned ones are kept in the profile with the time they were earned; check after anything that could earn one.
import { DUNGEONS } from './content';
import { RARITIES, SETS, SET_IDS, SLOTS } from './items';
import type { Profile } from './profile';
import type { Rarity } from '../engine/types';

export interface AchievementDef { id: string; name: string; sub: string; group: 'Bosses' | 'Gear' | 'Sets'; done: (p: Profile) => boolean }

const atLeast = (p: Profile, r: Rarity) => SLOTS.every(s => { const i = p.equipped[s]; return !!i && RARITIES.indexOf(i.rarity) >= RARITIES.indexOf(r); });
/** Set pieces you have now or have had. */
const owned = (p: Profile) => new Set([...p.collected, ...[...p.bag, ...p.bank, ...SLOTS.map(s => p.equipped[s])].filter(i => i?.set).map(i => `${i!.set}:${i!.slot}`)]);

export const ACHIEVEMENTS: AchievementDef[] = [
  ...DUNGEONS.map(d => {
    const boss = d.rooms.find(r => r.boss)!, name = boss.enemies[0].name;
    return { id: `boss-${boss.id}`, name: `Defeated ${boss.name.replace(/^Boss · /, '')}`, sub: d.name, group: 'Bosses' as const, done: (p: Profile) => (p.lifetime.bossKills[name] ?? 0) > 0 };
  }),
  { id: 'full-uncommon', name: 'Full Uncommon gear', sub: 'Green or better in every slot', group: 'Gear', done: p => atLeast(p, 'uncommon') },
  { id: 'full-rare', name: 'Full Rare gear', sub: 'Blue or better in every slot', group: 'Gear', done: p => atLeast(p, 'rare') },
  ...SET_IDS.map(id => {
    const d = DUNGEONS.find(x => x.id === SETS[id].dungeon)!;
    return { id: `set-${id}`, name: `Rare set acquired: ${d.name}`, sub: SETS[id].name, group: 'Sets' as const, done: (p: Profile) => { const o = owned(p); return SLOTS.every(s => o.has(`${id}:${s}`)); } };
  }),
];

/** Record any achievements now earned; returns the profile and the newly earned ones. */
export function checkAchievements(p: Profile, now: number): { profile: Profile; earned: AchievementDef[] } {
  const earned = ACHIEVEMENTS.filter(a => !p.achievements[a.id] && a.done(p));
  if (!earned.length) return { profile: p, earned };
  return { profile: { ...p, achievements: { ...p.achievements, ...Object.fromEntries(earned.map(a => [a.id, now])) } }, earned };
}
