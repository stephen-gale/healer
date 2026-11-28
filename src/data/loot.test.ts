import { describe, expect, it } from 'vitest';
import { DUNGEONS, spellsForLevel } from './content';
import { autoPlay } from '../engine/bot';
import { cast, createCombat, step } from '../engine/combat';
import { enterRoom, lootLevel, newRun } from '../engine/run';
import { MOB_DROP_CHANCE } from '../engine/loot';
import { RARITIES, STARTING_ROBE, fullSet, gearFeel, healPower, itemRating, startingGear } from './items';
import { addLoot, discard, equip, parseProfile, unequip } from './profile';
import type { Item } from '../engine/types';

describe('gear power', () => {
  it('grey robe ≈ hard, full greens = 1 (medium), full blues easy, full legendaries very easy, at any level', () => {
    for (const L of [1, 8, 20]) {
      expect(gearFeel(healPower(startingGear(), L))).toBe('Hard');
      expect(healPower(fullSet('uncommon', L), L)).toBeCloseTo(1, 2);
      expect(gearFeel(healPower(fullSet('uncommon', L), L))).toBe('Medium');
      expect(gearFeel(healPower(fullSet('rare', L), L))).toBe('Easy');
      expect(gearFeel(healPower(fullSet('legendary', L), L))).toBe('Very easy');
    }
  });
  it('rarer and higher-level items rate higher; old gear counts for less as you level', () => {
    const it = (rarity: Item['rarity'], level: number): Item => ({ id: 'x', slot: 'weapon', rarity, level, name: 'x' });
    for (let k = 1; k < RARITIES.length; k++) expect(itemRating(it(RARITIES[k], 5))).toBeGreaterThan(itemRating(it(RARITIES[k - 1], 5)));
    expect(itemRating(it('rare', 10))).toBeGreaterThan(itemRating(it('rare', 5)));
    expect(healPower(fullSet('uncommon', 5), 10)).toBeLessThan(1);
  });
  it('gear multiplies your heals and wards', () => {
    const room = DUNGEONS[0].rooms[0];
    const a = createCombat(room, ['lesserHeal'], 1, { healPower: 1 });
    const b = createCombat(room, ['lesserHeal'], 1, { healPower: 1.5 });
    a.party[3].hp = 50; b.party[3].hp = 50;
    const heal = (s: typeof a) => { let x = s; x = cast(x, 'lesserHeal', 3).state; for (let t = 0; t < 32; t++) x = step(x).state; return x.party[3].hp - 50; };
    expect(heal(a)).toBe(280);
    expect(heal(b)).toBe(420);
  });
});

describe('drops', () => {
  const bossRoom = DUNGEONS[1].rooms[2];
  it('a boss always drops one item, green or better, at the loot level', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = autoPlay(createCombat(bossRoom, spellsForLevel(5), seed, { party: 5, room: 5, lootLevel: 6 })).state;
      if (s.outcome !== 'clear') continue;
      expect(s.loot).toHaveLength(1);
      expect(['uncommon', 'rare', 'epic', 'legendary']).toContain(s.loot[0].rarity);
      expect(s.loot[0].level).toBe(6);
    }
  });
  it('mobs drop now and then (about 8% each)', () => {
    let kills = 0, drops = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const s = autoPlay(createCombat(DUNGEONS[0].rooms[0], ['lesserHeal'], seed, { lootLevel: 1 })).state;
      kills += s.enemies.filter(e => e.dead).length; drops += s.loot.length;
    }
    expect(drops / kills).toBeGreaterThan(MOB_DROP_CHANCE * 0.5);
    expect(drops / kills).toBeLessThan(MOB_DROP_CHANCE * 1.8);
  });
  it('no drops when a fight has no loot level (tests), and drops are seeded', () => {
    expect(autoPlay(createCombat(bossRoom, spellsForLevel(5), 2, { party: 5, room: 5 })).state.loot).toEqual([]);
    const a = autoPlay(createCombat(bossRoom, spellsForLevel(5), 2, { party: 5, room: 5, lootLevel: 5 })).state.loot;
    const b = autoPlay(createCombat(bossRoom, spellsForLevel(5), 2, { party: 5, room: 5, lootLevel: 5 })).state.loot;
    expect(a).toEqual(b);
  });
  it('loot level is your level, held within the dungeon bracket', () => {
    expect(lootLevel(newRun(1, DUNGEONS[1], 3))).toBe(4);
    expect(lootLevel(newRun(1, DUNGEONS[1], 7))).toBe(7);
    expect(lootLevel(newRun(1, DUNGEONS[0], 15))).toBe(6);
    expect(enterRoom(newRun(1, DUNGEONS[1], 7), 1.2).combat).toMatchObject({ lootLevel: 7, healPower: 1.2 });
  });
});

describe('inventory', () => {
  const helm: Item = { id: 'h1', slot: 'head', rarity: 'uncommon', level: 3, name: 'Cowl of Light' };
  const robe: Item = { id: 'r1', slot: 'chest', rarity: 'rare', level: 3, name: 'Hallowed Robe' };
  it('a new character wears only the grey robe and has an empty bag', () => {
    const p = parseProfile(null);
    expect(p.equipped.chest).toEqual(STARTING_ROBE);
    expect(Object.values(p.equipped).filter(Boolean)).toHaveLength(1);
    expect(p.bag).toEqual([]);
  });
  it('loot goes in the bag; equip swaps with what you wore; take off and discard', () => {
    let p = addLoot(parseProfile(null), [helm, robe]);
    expect(p.bag.map(i => i.id)).toEqual(['r1', 'h1']);
    p = equip(p, 'r1');
    expect(p.equipped.chest?.id).toBe('r1');
    expect(p.bag.map(i => i.id)).toEqual(['start-robe', 'h1']);
    p = equip(p, 'h1');
    expect(p.equipped.head?.id).toBe('h1');
    p = unequip(p, 'head');
    expect(p.equipped.head).toBeNull();
    p = discard(p, 'start-robe');
    expect(p.bag.map(i => i.id)).toEqual(['h1']);
  });
  it('saved gear is read safely', () => {
    const p = parseProfile(JSON.stringify({ equipped: { head: helm, chest: helm, feet: 'x' }, bag: [robe, { nope: 1 }] }));
    expect(p.equipped.head?.id).toBe('h1');
    expect(p.equipped.chest).toBeNull();
    expect(p.bag).toEqual([robe]);
  });
});

describe('balance with gear', () => {
  it('in just the grey robe, Gorvak\'s Den is hard but still beatable', () => {
    const hp = healPower(startingGear(), 1);
    for (const room of DUNGEONS[0].rooms) {
      let wins = 0;
      for (let seed = 1; seed <= 20; seed++) if (autoPlay(createCombat(room, ['lesserHeal'], seed, { healPower: hp })).state.outcome === 'clear') wins++;
      expect(wins).toBeGreaterThanOrEqual(16);
    }
  });
  it('better gear leaves more mana in the tank', () => {
    const d = DUNGEONS[2], boss = d.rooms[2];
    const left = (hp: number) => { let t = 0; for (let seed = 1; seed <= 10; seed++) { const s = autoPlay(createCombat(boss, spellsForLevel(d.level), seed, { party: d.level, room: d.level, healPower: hp })).state; t += s.mana / s.maxMana; } return t; };
    expect(left(healPower(fullSet('rare', d.level), d.level))).toBeGreaterThan(left(1));
    expect(left(healPower(fullSet('legendary', d.level), d.level))).toBeGreaterThan(left(healPower(fullSet('rare', d.level), d.level)));
  });
});
