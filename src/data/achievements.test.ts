import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, achievementPoints, checkAchievements } from './achievements';
import { addLoot, discard, parseProfile } from './profile';
import { fullSet, setItem, SLOTS } from './items';

describe('achievements', () => {
  it('has one per boss, full green and blue gear, and one per dungeon blue set', () => {
    const ids = ACHIEVEMENTS.map(a => a.id);
    expect(ids).toContain('boss-gorvak');
    expect(ids).toContain('boss-vaelith');
    expect(ids).toContain('full-uncommon');
    expect(ids).toContain('full-rare');
    expect(ids).toContain('set-den');
    expect(ACHIEVEMENTS.find(a => a.id === 'set-den')!.name).toBe("Set acquired: Gorvak's Den");
    expect(ACHIEVEMENTS.filter(a => a.group === 'Bosses')).toHaveLength(8);
    expect(ACHIEVEMENTS.filter(a => a.group === 'Sets')).toHaveLength(8);
  });
  it('earns from boss kills, worn gear and collected set pieces (kept if discarded), once', () => {
    let p = parseProfile(null);
    expect(checkAchievements(p, 1).earned).toEqual([]);
    p = { ...p, lifetime: { ...p.lifetime, bossKills: { Gorvak: 1 } } };
    let r = checkAchievements(p, 5);
    expect(r.earned.map(a => a.id)).toEqual(['boss-gorvak']);
    expect(r.profile.achievements['boss-gorvak']).toBe(5);
    expect(checkAchievements(r.profile, 6).earned).toEqual([]);
    p = { ...r.profile, equipped: fullSet('rare', 10) };
    expect(checkAchievements(p, 7).earned.map(a => a.id)).toEqual(['full-uncommon', 'full-rare']);
    p = addLoot(parseProfile(null), SLOTS.map(sl => setItem('den', sl, 5, `d-${sl}`)));
    for (const sl of SLOTS) p = discard(p, `d-${sl}`);
    expect(p.bag).toEqual([]);
    expect(checkAchievements(p, 8).earned.map(a => a.id)).toEqual(['set-den']);
  });
  it('saves and loads', () => {
    const p = checkAchievements({ ...parseProfile(null), lifetime: { ...parseProfile(null).lifetime, bossKills: { 'Lady Morvane': 2 } } }, 9).profile;
    const back = parseProfile(JSON.stringify(p));
    expect(back.achievements).toEqual({ 'boss-morvane': 9 });
  });
  it('every achievement is worth 10 points; enchanting has its own', () => {
    let p = parseProfile(null);
    expect(achievementPoints(p)).toBe(0);
    p = checkAchievements({ ...p, disenchanted: 1, enchanted: 1, enchanting: 25, reagents: { prismaticEssence: 1 } }, 1).profile;
    expect(Object.keys(p.achievements).sort()).toEqual(['ench-25', 'ench-de', 'ench-first', 'ench-prismatic']);
    expect(achievementPoints(p)).toBe(40);
    expect(ACHIEVEMENTS.filter(a => a.group === 'Enchanting').map(a => a.id)).toEqual(expect.arrayContaining(['ench-50', 'ench-100', 'ench-all']));
  });
  it('progress, healing and gear achievements', () => {
    const p = parseProfile(null);
    const lt = { ...p.lifetime, runsWon: 25, healing: 100_000, crits: 100, kills: { goblin: 100 }, loot: { legendary: 1 },
      history: [{ at: 'x', dungeon: 'den', level: 1, outcome: 'won' as const, roomsCleared: 4, xp: 0, time: 90, healing: 0, overhealing: 0, deaths: 0 }] };
    const got = Object.keys(checkAchievements({ ...p, xp: 999_999, lifetime: lt }, 1).profile.achievements);
    expect(got).toEqual(expect.arrayContaining(['level-30', 'clear-1', 'clear-25', 'flawless', 'kills-100', 'heal-100k', 'crits-100', 'legendary']));
    expect(got).not.toContain('clear-100');
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
  it('tapping one shows progress for counts and a checklist for gear and sets', () => {
    const p = parseProfile(null);
    const kills = { ...p, lifetime: { ...p.lifetime, kills: { goblin: 63 } } };
    expect(ACHIEVEMENTS.find(a => a.id === 'kills-100')!.detail!(kills).progress).toEqual([63, 100]);
    // Progress never shows past the target.
    expect(ACHIEVEMENTS.find(a => a.id === 'kills-100')!.detail!({ ...p, lifetime: { ...p.lifetime, kills: { goblin: 500 } } }).progress).toEqual([100, 100]);
    const worn = { ...p, equipped: { ...p.equipped, chest: setItem('den', 'chest', 8, 'x') } };
    const set = ACHIEVEMENTS.find(a => a.id === 'set-den')!.detail!(worn).list!;
    expect(set).toHaveLength(6);
    expect(set.filter(e => e.got).map(e => e.item!.slot)).toEqual(['chest']);
    const greens = ACHIEVEMENTS.find(a => a.id === 'full-uncommon')!.detail!(worn).list!;
    expect(greens.filter(e => e.got)).toHaveLength(1);
    expect(greens.find(e => !e.got)!.name).toMatch(/^Green /);
    // Every count and gear achievement has a detail.
    for (const id of ['level-10', 'clear-25', 'heal-100k', 'crits-100', 'full-epic', 'full-set', 'clear-all', 'ench-all', 'ench-100']) expect(ACHIEVEMENTS.find(a => a.id === id)!.detail).toBeDefined();
  });
});
