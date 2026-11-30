// What you've discovered and what's new: enemies met (the Guide shows only these) and the red dots on Home.
import { DUNGEONS } from './content';
import type { Profile } from './profile';
import { ACHIEVEMENTS } from './achievements';
import { ranksLearned } from '../engine/ranks';
import { spent, talentPoints, talentSpells } from './talents';
import { canAfford, enchantTargets, enchantsKnown } from './enchanting';

/** Enemy kinds you've met: noted as rooms start, plus anything in your kill records from before. */
export function seenKinds(p: Profile): Set<string> {
  const out = new Set([...p.seen, ...Object.keys(p.lifetime.kills)]);
  for (const d of DUNGEONS) for (const r of d.rooms) for (const e of r.enemies) if (p.lifetime.bossKills[e.name]) out.add(e.kind);
  return out;
}

const counts = (p: Profile, level: number) => ({
  ach: ACHIEVEMENTS.filter(a => p.achievements[a.id]).length,
  book: ranksLearned(0, level).length + talentSpells(p.talents).length,
  guide: seenKinds(p).size,
  ench: enchantsKnown(p.enchanting).length,
});

/** Which Home tiles have something new: an unseen item, a talent point to spend, a new achievement, spell or rank,
 * or a new Guide entry. */
export function homeDots(p: Profile, level: number) {
  const c = counts(p, level);
  return {
    inv: p.marks.items.some(id => p.bag.some(i => i.id === id)),
    talents: talentPoints(level) > spent(p.talents),
    achievements: c.ach > p.marks.ach,
    book: c.book > p.marks.book,
    guide: c.guide > p.marks.guide,
    ench: c.ench > p.marks.ench || newlyAffordable(p),
  };
}

/** An enchant you know, with something to put it on, that you can now afford but couldn't when you last looked. */
const newlyAffordable = (p: Profile) => {
  const before = { ...p, reagents: p.marks.reagents };
  return enchantsKnown(p.enchanting).some(e => canAfford(p, e) && !canAfford(before, e) && enchantTargets(p, e).length > 0);
};

/** Mark a page as looked at. */
export function markSeen(p: Profile, page: 'inv' | 'achievements' | 'book' | 'guide' | 'ench', level: number): Profile {
  const c = counts(p, level);
  const m = { ...p.marks };
  if (page === 'inv') m.items = [];
  if (page === 'achievements') m.ach = c.ach;
  if (page === 'book') m.book = c.book;
  if (page === 'guide') m.guide = c.guide;
  if (page === 'ench') { m.ench = c.ench; m.reagents = { ...p.reagents }; }
  return { ...p, marks: m };
}

/** Profiles saved before the red dots start with everything already seen. */
export function catchUpMarks(p: Profile, level: number): Profile {
  const c = counts(p, level);
  if (p.marks.ach >= 0) return p.marks.ench >= 0 ? p : { ...p, marks: { ...p.marks, ench: c.ench } };
  return { ...p, marks: { items: [], ...c, reagents: { ...p.reagents } } };
}
