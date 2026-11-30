import { describe, expect, it } from 'vitest';
import { DUNGEONS, spellsForLevel } from './content';
import { autoPlay } from '../engine/bot';
import { cast, castTime, createCombat, spellNow, step } from '../engine/combat';
import { enterRoom, lootLevel, newRun } from '../engine/run';
import { MOB_DROP_CHANCE, rollDrop } from '../engine/loot';
import { ATTRS, CRIT_AT_PAR, SETS, SET_IDS, setForDungeon, uniqueItem, setItem, emptyEquipped, RARITIES, SLOTS, ilvlFor, STARTING_ROBE, fullSet, gearFeel, gearMods, gearScore, itemBudget, itemPoints, readItem, rollStats, startingGear } from './items';
import { addLoot, discard, equip, fromBank, parseProfile, toBank, unequip } from './profile';
import type { Item, Mods } from '../engine/types';

describe('attributes', () => {
  const feel = (eq: ReturnType<typeof startingGear>, L: number) => gearFeel(gearScore(gearMods(eq, L)));
  it('grey robe = hard, full greens ≈ par (medium), full blues easy, full legendaries very easy, at any level', () => {
    for (const L of [1, 8, 20]) {
      expect(feel(startingGear(), L)).toBe('Hard');
      expect(feel(fullSet('uncommon', L), L)).toBe('Medium');
      expect(feel(fullSet('rare', L), L)).toBe('Easy');
      expect(feel(fullSet('legendary', L), L)).toBe('Very easy');
    }
    const m = gearMods(fullSet('uncommon', 20), 20);
    const { crit, ...multipliers } = m;
    for (const v of Object.values(multipliers)) expect(v).toBeCloseTo(1, 1);
    expect(Math.abs(crit - CRIT_AT_PAR)).toBeLessThan(0.015); // even splits round a little off
    expect(gearMods(emptyEquipped(), 20).crit).toBeCloseTo(CRIT_AT_PAR / 2, 2);
  });
  it('low gear has 1 or 2 points in one attribute; better gear spreads more points across more attributes', () => {
    let r = 0.37; const rnd = () => (r = (r * 9301 + 49297) % 233280 / 233280);
    expect(STARTING_ROBE.stats).toEqual({ int: 1 });
    for (const slot of ['head', 'feet', 'chest'] as const) {
      const st = rollStats(slot, 'common', 2, rnd);
      expect(Object.keys(st)).toHaveLength(1);
      expect(Object.values(st)[0]).toBeLessThanOrEqual(2);
    }
    expect(Object.keys(rollStats('chest', 'rare', 10, rnd))).toHaveLength(2);
    expect(Object.keys(rollStats('chest', 'epic', 15, rnd))).toHaveLength(3);
    expect(Object.keys(rollStats('chest', 'legendary', 20, rnd)).sort()).toEqual([...ATTRS].sort());
    expect(rollStats('weapon', 'uncommon', 5, rnd).sp).toBeGreaterThan(0);
    for (let k = 1; k < RARITIES.length; k++) expect(itemBudget('weapon', RARITIES[k], 10)).toBeGreaterThanOrEqual(itemBudget('weapon', RARITIES[k - 1], 10));
    expect(itemBudget('weapon', 'rare', 10)).toBeGreaterThan(itemBudget('weapon', 'uncommon', 10));
    expect(itemBudget('chest', 'rare', 15)).toBeGreaterThan(itemBudget('chest', 'rare', 5));
  });
  it('Critical Strike makes direct heals crit for 1.5× at its chance; Renewal never crits', () => {
    const room = DUNGEONS[0].rooms[0];
    let crits = 0, heals = 0, renewCrits = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const r = autoPlay(createCombat(room, spellsForLevel(10), seed, { party: 10, room: 1, mods: { crit: 0.3 } }));
      for (const e of r.events) if (e.type === 'heal') {
        if (e.source === 'renew') { if (e.crit) renewCrits++; } else { heals++; if (e.crit) crits++; }
      }
    }
    expect(renewCrits).toBe(0);
    expect(crits / heals).toBeGreaterThan(0.2);
    expect(crits / heals).toBeLessThan(0.4);
  });
  it('bosses drop their dungeon\'s blue set or greens; only Vaelith drops an epic, the Fallen Star; mobs never drop blues', () => {
    const seen = (d: (typeof DUNGEONS)[number], seeds: number) => {
      const out: Item[] = [];
      for (let seed = 1; seed <= seeds; seed++) {
        const s = createCombat(d.rooms[3], spellsForLevel(d.level), seed, { party: d.level, room: d.level, lootLevel: d.level, lootSet: d.id });
        const t = structuredClone(s);
        const item = rollDrop(t, true);
        if (item) out.push(item);
      }
      return out;
    };
    const den = seen(DUNGEONS[0], 200);
    expect(den).toHaveLength(200);
    // Set pieces show as epic (about one kill in three); the rest are standalone blues (common) and greens.
    expect(new Set(den.map(i => i.rarity))).toEqual(new Set(['uncommon', 'rare', 'epic']));
    const share = (r: string) => den.filter(i => i.rarity === r).length / den.length;
    expect(share('epic')).toBeGreaterThan(0.25); expect(share('epic')).toBeLessThan(0.42);
    expect(share('rare')).toBeGreaterThan(0.3);
    expect(den.filter(i => i.rarity === 'rare').every(i => !i.set)).toBe(true);
    expect(den.filter(i => i.rarity === 'epic').every(i => i.set === 'den')).toBe(true);
    const sanctum = seen(DUNGEONS.find(d => d.id === 'sanctum')!, 200);
    const staffs = sanctum.filter(i => i.unique);
    expect(staffs.length).toBeGreaterThan(20);
    expect(staffs.every(i => i.unique === 'fallenStar' && i.rarity === 'legendary' && i.slot === 'weapon' && i.name === 'Fallen Star')).toBe(true);
    expect(sanctum.filter(i => i.set).every(i => i.set === 'starward' && i.rarity === 'epic')).toBe(true);
    // No standalone epics or legendaries anywhere else.
    for (const d of DUNGEONS) expect(d.endgame ? true : seen(d, 60).every(i => !i.unique && (i.rarity !== 'epic' || !!i.set))).toBe(true);
    // Mobs: greys, whites and greens, and a blue only rarely.
    const s = createCombat(DUNGEONS[0].rooms[0], ['lesserHeal'], 1, { party: 1, room: 1, lootLevel: 1, lootSet: 'den' });
    const mob: string[] = [];
    for (let k = 0; k < 20000; k++) { const item = rollDrop(s, false); if (item) mob.push(item.rarity); }
    expect(mob.every(r => ['poor', 'common', 'uncommon', 'rare'].includes(r))).toBe(true);
    const blues = mob.filter(r => r === 'rare').length / mob.length;
    expect(blues).toBeGreaterThan(0.01); expect(blues).toBeLessThan(0.06);
  });
  it('every dungeon has a six-piece set, shown as epic but as strong as blues (a little more); saved items keep set and epic', () => {
    for (const d of DUNGEONS) {
      const set = setForDungeon(d.id)!;
      expect(set).toBeTruthy();
      expect(Object.keys(SETS[set].pieces)).toHaveLength(6);
      expect(SETS[set].rarity).toBe('epic');
    }
    const cowl = setItem('starward', 'head', 30, 'x');
    expect(itemPoints(cowl)).toBeGreaterThan(itemBudget('head', 'rare', 30));
    expect(itemPoints(cowl)).toBeLessThan(itemBudget('head', 'epic', 30));
    expect(readItem(JSON.parse(JSON.stringify(cowl)))).toEqual(cowl);
    const staff = uniqueItem('fallenStar', 30, 'y');
    expect(readItem(JSON.parse(JSON.stringify(staff)))).toEqual(staff);
    // Set pieces saved as blues come back as epics.
    expect(readItem({ ...cowl, rarity: 'rare' })!.rarity).toBe('epic');
    const wear = (n: number) => { const e = startingGear(); SLOTS.slice(0, n).forEach(sl => (e[sl] = setItem('starward', sl, 30, sl))); return gearMods(e, 30); };
    expect(wear(1).hotRate).toBeUndefined();
    expect(wear(2).hotRate).toBe(2);
    expect(wear(4).critHaste).toBe(0.2);
    expect(wear(6).critInstant).toBe(true);
    const den = (n: number) => { const e = startingGear(); SLOTS.slice(0, n).forEach(sl => (e[sl] = setItem('den', sl, 5, sl))); return gearMods(e, 5); };
    expect(den(4).spellCast).toEqual({ lesserHeal: 0.3 });
    expect(den(6).spellHeal).toEqual({ lesserHeal: 1.3 });
    expect(den(6).spellCost).toEqual({ lesserHeal: 0.8 });
    // Every set's bonuses differ.
    const texts = SET_IDS.map(id => SETS[id].bonuses.map(b => b.text).join('|'));
    expect(new Set(texts).size).toBe(SET_IDS.length);
  });
  it('set bonuses: Renewal ticks twice as fast; a crit quickens casting or makes the next cast instant', () => {
    const room = DUNGEONS[0].rooms[0];
    let s = createCombat(room, spellsForLevel(20), 1, { party: 20, room: 1, mods: { hotRate: 2 } });
    s = cast(s, 'renew', 0).state;
    expect(s.party[0].hot!.every).toBe(0.5);
    for (let t = 0; t < 5.05 / 0.05; t++) s = step(s).state;
    expect(s.party[0].hot).toBeNull();
    // Always crit: the first Lesser Mend crits, which quickens and readies an instant cast.
    s = createCombat(room, spellsForLevel(20), 1, { party: 20, room: 1, mods: { crit: 1, critHaste: 0.2, critInstant: true } });
    s = cast(s, 'lesserHeal', 1).state;
    const ev: string[] = [];
    for (let t = 0; t < 60 && !s.instant; t++) { const r = step(s); s = r.state; r.events.forEach(e => e.type === 'buff' && ev.push(e.buff)); }
    expect(ev).toEqual(['quick', 'instant']);
    expect(s.quick).toBeGreaterThan(7);
    for (let t = 0; t < 10; t++) s = step(s).state;
    const r = cast(s, 'heal', 0);
    expect(r.events.map(e => e.type)).toContain('instant');
    expect(r.state.instant).toBe(false);
  });
  it('set bonus effects: per-spell heal/cost/cast, bigger crits, crit refunds, shorter Frayed Soul, cleansing Renewal, splash, low-health boost', () => {
    const room = DUNGEONS[0].rooms[0];
    const fight = (mods: Partial<Mods>) => createCombat(room, spellsForLevel(30), 1, { party: 30, room: 1, mods });
    const base = fight({});
    expect(spellNow(fight({ spellHeal: { heal: 1.5 } }), 'heal').heal).toBe(Math.round(spellNow(base, 'heal').heal! * 1.5));
    expect(spellNow(fight({ spellCost: { dispel: 0 } }), 'dispel').cost).toBe(0);
    expect(castTime(fight({ spellCast: { heal: 0.5 } }), 'heal')).toBeCloseTo(castTime(base, 'heal') - 0.5, 5);
    // Always crit at 1.75×, refunding half the mana.
    let s = fight({ crit: 1, critMult: 1.75, critRefund: 0.5 });
    s.party[1].hp = 1;
    const mana = s.mana;
    s = cast(s, 'flashHeal', 1).state;
    let healed = 0;
    for (let k = 0; k < 30; k++) { const r = step(s); s = r.state; r.events.forEach(e => e.type === 'heal' && e.target === 1 && (healed += e.amount + e.overheal)); }
    expect(healed).toBe(Math.round(spellNow(base, 'flashHeal').heal! * 1.75));
    expect(mana - s.mana).toBeLessThan(spellNow(base, 'flashHeal').cost * 0.6);
    // Frayed Soul 8 s.
    expect(cast(fight({ lockoutCut: 7 }), 'shield', 0).state.party[0].weakenedSoul).toBe(8);
    // Renewal lifts a disease.
    s = fight({ renewCleanses: true });
    s.party[2].debuffs.push({ name: 'Blight', kind: 'disease', perTick: 5, left: 10, tickTimer: 0 });
    expect(cast(s, 'renew', 2).state.party[2].debuffs).toEqual([]);
    // Splash: a heal on one also heals the most hurt other.
    s = fight({ splash: 0.3, crit: 0 });
    s.party[3].hp = 10; s.party[1].hp = 100;
    s = cast(s, 'flashHeal', 1).state;
    const ev: { target: number; source: string }[] = [];
    for (let k = 0; k < 30; k++) { const r = step(s); s = r.state; r.events.forEach(e => e.type === 'heal' && ev.push(e)); }
    expect(ev).toContainEqual(expect.objectContaining({ target: 3, source: 'splash' }));
    // Low-health boost.
    s = fight({ lowBoost: { below: 0.35, mult: 1.4 }, crit: 0 });
    s.party[1].hp = 1;
    s = cast(s, 'flashHeal', 1).state;
    healed = 0;
    for (let k = 0; k < 30; k++) { const r = step(s); s = r.state; r.events.forEach(e => e.type === 'heal' && e.target === 1 && (healed += e.amount + e.overheal)); }
    expect(healed).toBe(Math.round(spellNow(base, 'flashHeal').heal! * 1.4));
  });
  it('the bank: items go in and out, can be equipped or discarded from there, and are saved', () => {
    const cowl = setItem('den', 'head', 5, 'c'), robe = setItem('den', 'chest', 5, 'r');
    let p = addLoot(parseProfile(null), [cowl, robe]);
    p = toBank(p, 'c');
    expect(p.bag.map(i => i.id)).toEqual(['r']);
    expect(p.bank.map(i => i.id)).toEqual(['c']);
    expect(parseProfile(JSON.stringify(p)).bank).toEqual([cowl]);
    p = equip(p, 'c');
    expect(p.equipped.head?.id).toBe('c');
    expect(p.bank).toEqual([]);
    p = toBank(p, 'r');
    expect(fromBank(p, 'r').bag.map(i => i.id)).toContain('r');
    expect(discard(p, 'r').bank).toEqual([]);
  });
  it('a higher item level never means fewer points in the same slot; rarity raises item level', () => {
    for (const slot of SLOTS) for (const r1 of RARITIES) for (const r2 of RARITIES) for (let l1 = 1; l1 <= 20; l1++) for (let l2 = 1; l2 <= 20; l2++) {
      if (ilvlFor(r1, l1) > ilvlFor(r2, l2)) expect(itemBudget(slot, r1, l1)).toBeGreaterThanOrEqual(itemBudget(slot, r2, l2));
    }
    expect(ilvlFor('rare', 6)).toBeGreaterThan(ilvlFor('uncommon', 9));
    for (let k = 1; k < RARITIES.length; k++) expect(ilvlFor(RARITIES[k], 10)).toBeGreaterThan(ilvlFor(RARITIES[k - 1], 10));
  });
  it('items saved under older rules are brought to their item level\'s points, keeping their mix', () => {
    const old = readItem({ id: 'o', slot: 'shoulders', rarity: 'uncommon', level: 20, name: 'Old', stats: { int: 2, sp: 1 } })!;
    expect(itemPoints(old)).toBe(itemBudget('shoulders', 'uncommon', 20));
    expect(old.stats.int!).toBeGreaterThan(old.stats.sp!);
  });
  it('attributes do what they say in a fight', () => {
    const room = DUNGEONS[0].rooms[0];
    const base = createCombat(room, ['lesserHeal'], 1);
    expect(createCombat(room, ['lesserHeal'], 1, { mods: { mana: 1.2 } }).maxMana).toBe(1200);
    const healed = (mods: object) => { let x = createCombat(room, ['lesserHeal'], 1, { mods }); x.party[3].hp = 50; x = cast(x, 'lesserHeal', 3).state; let t = 0; while (x.cast) { x = step(x).state; t += 0.05; } return { gain: x.party[3].hp - 50, t }; };
    expect(healed({}).gain).toBe(280);
    expect(healed({ heal: 1.5 }).gain).toBe(420);
    expect(healed({ haste: 1.5 }).t).toBeLessThan(healed({}).t * 0.75);
    let a = { ...base, mana: 500, lastSpend: -99 }, b = { ...createCombat(room, ['lesserHeal'], 1, { mods: { regen: 2 } }), mana: 500, lastSpend: -99 };
    for (let k = 0; k < 20; k++) { a = step(a).state; b = step(b).state; }
    expect(b.mana - 500).toBeCloseTo(2 * (a.mana - 500), 0);
  });
  it('items saved before attributes get them, and keep them', () => {
    const old = { id: 'abc', slot: 'head', rarity: 'rare', level: 6, name: 'Hallowed Cowl' };
    const a = readItem(old)!, b = readItem(old)!;
    expect(itemPoints(a)).toBe(itemBudget('head', 'rare', 6));
    expect(a.stats).toEqual(b.stats);
    expect(readItem({ id: 'start-robe', slot: 'chest', rarity: 'poor', level: 1, name: 'Tattered Robe' })!.stats).toEqual({ int: 1 });
  });
});

describe('drops', () => {
  const bossRoom = DUNGEONS[1].rooms[3];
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
    expect(enterRoom(newRun(1, DUNGEONS[1], 7), { heal: 1.2 }).combat).toMatchObject({ lootLevel: 7, mods: { heal: 1.2, mana: 1 } });
  });
});

describe('inventory', () => {
  const helm: Item = { id: 'h1', slot: 'head', rarity: 'uncommon', level: 3, name: 'Cowl of Light', stats: { spr: 2 } };
  const robe: Item = { id: 'r1', slot: 'chest', rarity: 'rare', level: 3, name: 'Hallowed Robe', stats: { int: 3, sp: 2 } };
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
    const mods = gearMods(startingGear(), 1);
    for (const room of DUNGEONS[0].rooms) {
      let wins = 0;
      for (let seed = 1; seed <= 20; seed++) if (autoPlay(createCombat(room, ['lesserHeal'], seed, { mods })).state.outcome === 'clear') wins++;
      expect(wins).toBeGreaterThanOrEqual(16);
    }
  });
  it('better gear leaves more mana in the tank', () => {
    const d = DUNGEONS[2], boss = d.rooms[3];
    const left = (r: 'uncommon' | 'rare' | 'legendary') => { const mods = gearMods(fullSet(r, d.level), d.level); let t = 0; for (let seed = 1; seed <= 10; seed++) { const s = autoPlay(createCombat(boss, spellsForLevel(d.level), seed, { party: d.level, room: d.level, mods })).state; t += s.mana / s.maxMana; } return t; };
    expect(left('rare')).toBeGreaterThan(left('uncommon'));
    expect(left('legendary')).toBeGreaterThan(left('rare'));
  });
});
