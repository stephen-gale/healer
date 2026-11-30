import { describe, expect, it } from 'vitest';
import { catchUpMarks, homeDots, markSeen, seenKinds } from './discovery';
import { addLoot, parseProfile, sawEnemies } from './profile';
import { checkAchievements } from './achievements';
import { setItem } from './items';
import { TOTAL_FOR } from './levels';

const fresh = () => catchUpMarks(parseProfile(null), 1);

describe('discovery and red dots', () => {
  it('a new character has nothing new; old saves start with everything seen', () => {
    expect(homeDots(fresh(), 1)).toEqual({ inv: false, talents: false, achievements: false, book: false, guide: false, ench: false });
    const old = parseProfile(JSON.stringify({ xp: TOTAL_FOR[12], lifetime: { kills: { goblin: 3 } } }));
    const d = homeDots(catchUpMarks(old, 12), 12);
    expect(d.book || d.guide || d.achievements).toBe(false);
    expect(d.talents).toBe(true);
  });
  it('dots for a new item, an unspent talent point, a new achievement, new spells and new Guide enemies, cleared on looking', () => {
    let p = fresh();
    p = addLoot(p, [setItem('den', 'head', 1, 'x')]);
    expect(homeDots(p, 1).inv).toBe(true);
    expect(homeDots(markSeen(p, 'inv', 1), 1).inv).toBe(false);
    expect(homeDots(p, 10).talents).toBe(true);
    expect(homeDots({ ...p, talents: { focus: 1 } }, 10).talents).toBe(false);
    expect(homeDots(p, 4).book).toBe(true);
    expect(homeDots(markSeen(p, 'book', 4), 4).book).toBe(false);
    p = sawEnemies(p, ['goblin']);
    expect(homeDots(p, 1).guide).toBe(true);
    expect(homeDots(markSeen(p, 'guide', 1), 1).guide).toBe(false);
    p = checkAchievements({ ...p, lifetime: { ...p.lifetime, bossKills: { Gorvak: 1 } } }, 1).profile;
    expect(homeDots(p, 1).achievements).toBe(true);
    expect(homeDots(markSeen(p, 'achievements', 1), 1).achievements).toBe(false);
  });
  it('the Guide knows enemies you met, or killed before it tracked them', () => {
    const p = parseProfile(JSON.stringify({ seen: ['goblin'], lifetime: { kills: { skeleton: 2 }, bossKills: { Gorvak: 1 } } }));
    expect([...seenKinds(p)].sort()).toEqual(['goblin', 'ogre', 'skeleton'].sort());
  });
  it('Enchanting dot when an enchant becomes affordable since you last looked', () => {
    let p = markSeen(fresh(), 'ench', 1);
    expect(homeDots(p, 1).ench).toBe(false);
    p = { ...p, reagents: { faintDust: 3 } };           // enough for Robe: Minor Intellect, and you wear a robe
    expect(homeDots(p, 1).ench).toBe(true);
    p = markSeen(p, 'ench', 1);
    expect(homeDots(p, 1).ench).toBe(false);
    p = { ...p, reagents: { faintDust: 1 } };           // spent it on the page
    p = markSeen(p, 'ench', 1);
    expect(homeDots({ ...p, reagents: { faintDust: 3 } }, 1).ench).toBe(true);  // affordable again: dot again
    expect(homeDots({ ...p, reagents: { faintDust: 3 }, equipped: { ...p.equipped, chest: null } }, 1).ench).toBe(false);  // nothing to put it on
  });
});
