import { describe, expect, it } from 'vitest';
import { MAX_ENCHANTING, applyEnchant, disenchant, disenchantYield, enchantsKnown, nextEnchants } from './enchanting';
import { breakDown, breaksInto, fuse, fusesInto, massDisenchant } from './enchanting';
import { ENCHANTS, REAGENTS, type ReagentId } from './enchants';
import { addLoot, parseProfile } from './profile';
import { gearAttrs, readItem, startingGear } from './items';
import type { Item, Rarity } from '../engine/types';

const item = (rarity: Rarity, n: number, slot: Item['slot'] = 'chest'): Item => ({ id: `${rarity}-${n}`, slot, rarity, level: 10, name: 'x', stats: { int: 1 } });
/** Over many items of a rarity: share of disenchants giving dust, essence and each quality. */
function odds(rarity: Rarity) {
  const tally: Partial<Record<ReagentId, number>> = {};
  let dust = 0, essence = 0;
  for (let n = 0; n < 2000; n++) {
    const got = disenchantYield(item(rarity, n));
    let d = false, e = false;
    for (const [id, c] of Object.entries(got) as [ReagentId, number][]) { tally[id] = (tally[id] ?? 0) + 1; if (REAGENTS[id].kind === 'dust') d = true; else e = true; void c; }
    if (d) dust++; if (e) essence++;
  }
  return { dust: dust / 2000, essence: essence / 2000, tally };
}

describe('enchanting', () => {
  it('mass disenchant takes every grey and white from the bag, leaving greens and up, and the bank, alone', () => {
    let p = addLoot(parseProfile(null), [item('poor', 1), item('common', 2), item('uncommon', 3), item('rare', 4), item('poor', 5)]);
    p = { ...p, bank: [item('common', 6)] };
    const r = massDisenchant(p);
    expect(r.count).toBe(3);
    expect(r.profile.bag.map(i => i.rarity).sort()).toEqual(['rare', 'uncommon']);
    expect(r.profile.bank).toHaveLength(1);
    expect(r.profile.disenchanted).toBe(p.disenchanted + 3);
    const sum = (x: Partial<Record<string, number>>) => Object.values(x).reduce((a, b) => a! + b!, 0)!;
    expect(sum(r.profile.reagents) - sum(p.reagents)).toBe(sum(r.got));
    expect(massDisenchant(r.profile).count).toBe(0);
  });
  it('greys and whites mostly give dust, greens and blues essence, epics and legendaries Prismatic Essence', () => {
    expect(odds('poor').dust).toBe(1);
    expect(odds('common').dust).toBeGreaterThan(0.9);
    expect(odds('uncommon').essence).toBeGreaterThan(0.4);
    expect(odds('uncommon').dust).toBeGreaterThan(0.4);
    expect(odds('rare').essence).toBeGreaterThan(0.6);
    expect(odds('epic').tally.prismaticEssence).toBe(2000);
    expect(odds('legendary').tally.prismaticEssence).toBe(2000);
    expect(odds('uncommon').tally.prismaticEssence).toBeUndefined();
    // Better rarity, better quality: blues give Greater Essence far more often than greens.
    expect((odds('rare').tally.greaterEssence ?? 0)).toBeGreaterThan((odds('uncommon').tally.greaterEssence ?? 0) * 2);
  });
  it('disenchanting takes the item, gives its reagents and raises your skill (to 50)', () => {
    let p = addLoot(parseProfile(null), [item('uncommon', 1)]);
    const r = disenchant(p, 'uncommon-1');
    expect(r.profile.bag).toEqual([]);
    expect(r.profile.enchanting).toBe(2);
    expect(Object.values(r.got).reduce((a, b) => a + b!, 0)).toBeGreaterThan(0);
    expect(r.profile.reagents).toEqual(r.got);
    p = { ...p, enchanting: MAX_ENCHANTING };
    expect(disenchant(p, 'uncommon-1').profile.enchanting).toBe(MAX_ENCHANTING);
  });
  it('enchants unlock every 5 levels and need better reagents as they go, not just more', () => {
    expect(enchantsKnown(1).map(e => e.id)).toEqual(['robeInt1']);
    expect(nextEnchants(1)!.level).toBe(5);
    for (const e of ENCHANTS) expect(e.level === 1 || e.level % 5 === 0).toBe(true);
    const tier = (e: (typeof ENCHANTS)[number]) => Math.max(...Object.keys(e.cost).map(id => REAGENTS[id as ReagentId].tier));
    for (let k = 1; k < ENCHANTS.length; k++) expect(tier(ENCHANTS[k])).toBeGreaterThanOrEqual(tier(ENCHANTS[k - 1]));
    expect(tier(ENCHANTS.at(-1)!)).toBe(3);
    for (const e of ENCHANTS) expect(Object.values(e.cost).reduce((a, b) => a + b!, 0)).toBeLessThanOrEqual(6);
  });
  it('an enchant costs its reagents, adds its points to the item and survives saving', () => {
    let p = parseProfile(null);
    p = { ...p, equipped: startingGear(), reagents: { faintDust: 5 } };
    const robe = p.equipped.chest!;
    const before = gearAttrs(p.equipped).int;
    p = applyEnchant(p, 'robeInt1', robe.id);
    expect(p.equipped.chest!.enchant).toBe('robeInt1');
    expect(gearAttrs(p.equipped).int).toBe(before + 2);
    expect(p.reagents.faintDust).toBe(2);
    expect(p.enchanting).toBe(2);
    expect(readItem(JSON.parse(JSON.stringify(p.equipped.chest)))!.enchant).toBe('robeInt1');
    // Too few reagents, the wrong slot, or not learned yet: nothing happens.
    expect(applyEnchant({ ...p, reagents: {} }, 'robeInt1', robe.id)).toEqual({ ...p, reagents: {} });
    expect(applyEnchant({ ...p, reagents: { faintDust: 9, lesserEssence: 9 } }, 'robeSp1', robe.id).equipped.chest!.enchant).toBe('robeInt1');
    expect(parseProfile(JSON.stringify(p)).reagents).toEqual({ faintDust: 2 });
  });
  it('fuses 5 into the next quality and breaks 1 into 5 of the one below, within dust or essence', () => {
    const p = { ...parseProfile(null), reagents: { faintDust: 7, prismaticEssence: 1 } };
    expect(fuse(p, 'faintDust').reagents).toMatchObject({ faintDust: 2, shimmerDust: 1 });
    expect(fuse(fuse(p, 'faintDust'), 'faintDust')).toEqual(fuse(p, 'faintDust'));   // only 2 left: no change
    expect(fuse(p, 'prismaticEssence')).toBe(p);                                       // top quality
    expect(breakDown(p, 'prismaticEssence').reagents).toMatchObject({ prismaticEssence: 0, greaterEssence: 5 });
    expect(breakDown(p, 'faintDust')).toBe(p);                                         // lowest quality
    expect([fusesInto('radiantDust'), breaksInto('lesserEssence'), fusesInto('lesserEssence')]).toEqual([null, null, 'greaterEssence']);
  });
});
