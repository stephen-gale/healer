import { TOTAL_FOR } from '../data/levels';
import { describe, expect, it } from 'vitest';
import { fullSet, fullSetOf, gearMods } from '../data/items';
import type { Mods } from './types';
import { DUNGEONS, HEALER, RUN_XP, ROOMS, SPELLS, TANK, availableDungeons, dungeonForLevel, spellsForLevel, spellsLearned, tipFor } from '../data/content';
import { autoPlay } from './bot';
import { FOCUS_DELAY, MAX_MANA, NO_ARMOUR, REGEN_FAST, REGEN_SLOW, STEP, aggroTarget, cast, concede, createCombat, step } from './combat';
import { SAVE_VERSION, parseRunSave } from '../data/runSave';
import { atLevel, enterRoom, finishRoom, leaveRun, maxRunXp, newRun } from './run';
import { nextRank, rankAt, ranksLearned, spellAt } from './ranks';
import { addXp, bossDefeated, parseProfile, runStarted } from '../data/profile';
import { applyLevelUp, defaultHotbar, place, swap } from '../data/hotbar';
import type { CombatState, SpellId } from './types';

const ALL: SpellId[] = ['lesserHeal', 'renew', 'shield'];
const run = (s: CombatState, seconds: number) => { for (let t = 0; t < seconds - 1e-9; t += STEP) s = step(s).state; return s; };
const hurt = (s: CombatState, i: number, hp: number) => { const c = structuredClone(s); c.party[i].hp = hp; return c; };

describe('determinism', () => {
  it('same seed, same fight', () => {
    const a = autoPlay(createCombat(ROOMS[2], ALL, 42)).state;
    const b = autoPlay(createCombat(ROOMS[2], ALL, 42)).state;
    expect(a).toEqual(b);
  });
  it('different seeds differ', () => {
    const a = autoPlay(createCombat(ROOMS[0], ALL, 1)).state;
    const b = autoPlay(createCombat(ROOMS[0], ALL, 2)).state;
    expect(a).not.toEqual(b);
  });
  it('does not change the state passed in', () => {
    const s = createCombat(ROOMS[0], ALL, 7);
    const copy = structuredClone(s);
    step(s); cast(s, 'lesserHeal', TANK);
    expect(s).toEqual(copy);
  });
});

describe('spells', () => {
  it('Lesser Mend casts for 1.5s, then heals and costs mana', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 100); // the hunter takes no auto-attacks
    const r = cast(s, 'lesserHeal', 3);
    expect(r.events[0]).toMatchObject({ type: 'castStart', spell: 'lesserHeal' });
    s = run(r.state, 1.4);
    expect(s.party[3].hp).toBe(100);
    s = run(s, 0.15);
    expect(s.party[3].hp).toBe(380);
    expect(s.stats.manaSpent).toBe(SPELLS.lesserHeal.cost);
  });
  it('counts overhealing', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 450);
    s = run(cast(s, 'lesserHeal', 3).state, 1.55);
    expect(s.stats.healing).toBe(50);
    expect(s.stats.overhealing).toBe(230);
  });
  it('Renewal heals 250 over 10 ticks', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 100);
    s = cast(s, 'renew', 3).state;
    expect(s.gcd).toBeGreaterThan(0);
    s = run(s, 10.05);
    expect(s.party[3].hp).toBeCloseTo(350);
    expect(s.party[3].hot).toBeNull();
  });
  it('Word of Warding absorbs damage and leaves Frayed Soul on its target only', () => {
    let s = createCombat(ROOMS[0], ALL, 1);
    s = cast(s, 'shield', TANK).state;
    expect(s.party[TANK].absorb).toBe(320);
    expect(s.party[TANK].weakenedSoul).toBe(15);
    s = run(s, 1.5);
    expect(cast(s, 'shield', TANK).events[0]).toMatchObject({ type: 'rejected', reason: 'locked' });
    expect(cast(s, 'shield', 1).events[0]).toMatchObject({ type: 'instant', spell: 'shield', target: 1 });
    s = run(s, 4);
    expect(s.stats.absorbed).toBe(320);
    expect(s.party[TANK].absorb).toBe(0);
  });
  it('Frayed Soul blocks Warding but not heals, and wears off after 15s', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 100);
    s = cast(s, 'shield', 3).state;
    s = run(s, 1.05);
    s = cast(s, 'renew', 3).state;
    expect(s.party[3].hot).not.toBeNull();
    s = run(s, 1.6);
    s = cast(s, 'lesserHeal', 3).state;
    expect(s.cast).toMatchObject({ spell: 'lesserHeal', target: 3 });
    s = run(s, 12.5);
    expect(s.party[3].weakenedSoul).toBe(0);
    expect(cast(s, 'shield', 3).events[0]).toMatchObject({ type: 'instant' });
  });
  it('rejects unknown spells, dead targets, busy casts and no mana', () => {
    let s = createCombat(ROOMS[0], ['lesserHeal'], 1);
    expect(cast(s, 'shield', TANK).events[0]).toMatchObject({ reason: 'unknown' });
    expect(cast(hurt(s, 1, 0), 'lesserHeal', 1).events[0]).toMatchObject({ reason: 'dead' });
    const casting = cast(s, 'lesserHeal', TANK).state;
    expect(cast(casting, 'lesserHeal', 1).events[0]).toMatchObject({ reason: 'busy' });
    s = structuredClone(s); s.mana = 50;
    expect(cast(s, 'lesserHeal', TANK).events[0]).toMatchObject({ reason: 'oom' });
  });
});

describe('threat, dispelling and the group heal', () => {
  const lvl = { party: 30, room: 1 };
  it('heavy healing pulls the enemies onto you; Recede sends them back; the tank taunts if you can\'t', () => {
    let s = createCombat(ROOMS[0], spellsForLevel(30), 1, lvl);
    expect(aggroTarget(s)).toBe(TANK);
    s.threat[HEALER] = s.threat[TANK] * 1.5;
    let r = step(s);
    expect(aggroTarget(r.state)).toBe(HEALER);
    expect(r.events).toContainEqual({ type: 'aggro', on: HEALER });
    r = cast(r.state, 'fade', 2);
    expect(aggroTarget(r.state)).toBe(TANK);
    expect(r.state.cooldowns.fade).toBe(20);
    // Without Recede the tank taunts after 3 seconds.
    s = createCombat(ROOMS[0], ['lesserHeal'], 1, lvl);
    s.threat[HEALER] = s.threat[TANK] * 3;
    const ev: string[] = [];
    for (let t = 0; t < 4 / STEP; t++) { r = step(s); s = r.state; ev.push(...r.events.map(e => e.type)); }
    expect(ev).toContain('taunt');
    expect(aggroTarget(s)).toBe(TANK);
  });
  it('overhealing makes no threat', () => {
    const s = createCombat(ROOMS[0], spellsForLevel(30), 1, lvl);
    const r = cast(s, 'renew', 1);
    let t = r.state; for (let k = 0; k < 40; k++) t = step(t).state;
    expect(t.threat[HEALER]).toBe(0);
  });
  it('diseases and magic hurt every second until removed by the matching spell', () => {
    let s = createCombat(ROOMS[0], spellsForLevel(30), 1, lvl);
    s.party[2].debuffs.push({ name: 'Blight', kind: 'disease', perTick: 20, left: 10, tickTimer: 0 });
    const hp = s.party[2].hp;
    for (let k = 0; k < 1.01 / STEP; k++) s = step(s).state;
    expect(s.party[2].hp).toBeLessThan(hp);
    expect(cast(s, 'dispel', 3).events[0]).toMatchObject({ type: 'rejected', reason: 'nothing' });
    s.party[2].debuffs.push({ name: 'Frostbite', kind: 'magic', perTick: 20, left: 10, tickTimer: 0 });
    const r = cast(s, 'dispel', 2);
    expect(r.state.party[2].debuffs).toEqual([]);
    expect(r.events).toContainEqual({ type: 'cleansed', target: 2, name: 'Blight', kind: 'disease', byYou: true });
  });
  it('Litany of Mending heals everyone alive', () => {
    let s = createCombat(ROOMS[0], spellsForLevel(30), 1, lvl);
    s.party.forEach(m => (m.hp = Math.round(m.def.maxHp / 2)));
    s = cast(s, 'prayer', 0).state;
    const healed = new Set<number>();
    for (let k = 0; k < 3.1 / STEP; k++) { const r = step(s); s = r.state; r.events.forEach(e => e.type === 'heal' && e.source === 'prayer' && healed.add(e.target)); }
    expect([...healed].sort()).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('mana carries through the packs', () => {
  for (const d of DUNGEONS) {
    for (const start of [0, 4]) it(`${d.name}: the bot gets through packs ${start + 1}–${start + 3} on one pool of mana most of the time`, { timeout: 30000 }, () => {
      let cleared = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let run = { ...newRun(seed * 7919, d, d.level), room: start }, ok = true;
        for (let k = start; k < start + 3 && ok; k++) {
          const r = autoPlay(enterRoom(run).combat);
          ok = r.state.outcome === 'clear';
          run = finishRoom(run, r.state);
        }
        if (ok) cleared++;
      }
      expect(cleared).toBeGreaterThanOrEqual(24);
    });
  }
  it('mana and cooldowns carry into the next mob room; the boss starts full', () => {
    const d = DUNGEONS[0];
    let run = newRun(1, d, 10);
    const first = enterRoom(run).combat;
    const done = { ...first, outcome: 'clear' as const, mana: first.maxMana * 0.4, cooldowns: { fade: 12 } };
    run = finishRoom(run, done);
    const second = enterRoom(run).combat;
    expect(second.mana / second.maxMana).toBeCloseTo(0.4, 2);
    expect(second.cooldowns.fade).toBe(12);
    run = finishRoom(finishRoom(run, { ...second, outcome: 'clear' }), { ...second, outcome: 'clear', mana: 1 });
    const boss = enterRoom(run).combat;
    expect(boss.room.boss).toBe(true);
    expect(boss.mana).toBe(boss.maxMana);
    expect(boss.cooldowns).toEqual({});
    expect(boss.room.sub).toBe(true);
    // The pack after the sub boss starts fresh too.
    run = finishRoom(run, { ...boss, outcome: 'clear', mana: 1, cooldowns: { fade: 9 } });
    const after = enterRoom(run).combat;
    expect(after.room.boss).toBeFalsy();
    expect(after.mana).toBe(after.maxMana);
    expect(after.cooldowns).toEqual({});
  });
});

describe('mana', () => {
  it('regenerates slowly after spending, fast after the delay', () => {
    let s = createCombat(ROOMS[0], ALL, 1);
    s = cast(s, 'renew', 3).state;
    const after = s.mana;
    s = run(s, 1);
    expect(s.mana - after).toBeCloseTo(REGEN_SLOW, 0);
    s = run(s, FOCUS_DELAY);
    const before = s.mana;
    s = run(s, 1);
    expect(s.mana - before).toBeCloseTo(REGEN_FAST, 0);
    expect(s.mana).toBeLessThanOrEqual(MAX_MANA);
  });
});

describe('outcomes', () => {
  it('without healing, the whole party falls', () => {
    const s = autoPlay(createCombat(ROOMS[0], ALL, 1), false).state;
    expect(s.outcome).toBe('wipe');
    expect(s.party.every(m => m.hp <= 0)).toBe(true);
  });
  it('when the tank falls, the fight goes on and enemies hit the top damage dealer harder', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), TANK, 0);
    expect(aggroTarget(s)).toBe(2); // Ysolde, the mage, does the most damage
    s = run(s, 2.5);
    expect(s.outcome).toBeNull();
    const mageHits = autoPlay(hurt(createCombat(ROOMS[0], ALL, 1), TANK, 0), false).events
      .filter(e => e.type === 'damage' && e.target === 2 && e.source === 'Goblin') as { amount: number }[];
    expect(Math.min(...mageHits.map(h => h.amount))).toBeGreaterThanOrEqual(Math.round(80 * NO_ARMOUR));
  });
  it('aggro falls to you last', () => {
    let s = createCombat(ROOMS[0], ALL, 1);
    for (const i of [0, 1, 2, 3]) s = hurt(s, i, 0);
    expect(aggroTarget(s)).toBe(HEALER);
  });
  it('when you fall, the party fights on but you can\'t cast', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), HEALER, 0);
    expect(cast(s, 'lesserHeal', TANK).events[0]).toMatchObject({ reason: 'fallen' });
    s = run(s, 3);
    expect(s.outcome).toBeNull();
    expect(s.enemies[0].hp).toBeLessThan(800);
  });
  it('a Heal being cast stops if you fall', () => {
    let s = cast(createCombat(ROOMS[0], ALL, 1), 'lesserHeal', TANK).state;
    s = run(hurt(s, HEALER, 0), 1.6);
    expect(s.cast).toBeNull();
    expect(s.stats.healing).toBe(0);
  });
  it('the next room starts with everyone alive at full health', () => {
    const { run: r, combat } = enterRoom(newRun(3));
    const done = structuredClone(combat);
    done.party[0].hp = 0; done.party[4].hp = 0; done.outcome = 'clear';
    const next = enterRoom(finishRoom(r, done)).combat;
    expect(next.party.every(m => m.hp === m.def.maxHp)).toBe(true);
  });
  it('clears when every enemy is dead', () => {
    const s = createCombat(ROOMS[0], ALL, 1);
    s.enemies.forEach((e, i) => { e.hp = 1; e.dead = i > 0; });
    const r = step(s);
    expect(r.state.outcome).toBe('clear');
    expect(r.events.at(-1)).toEqual({ type: 'outcome', outcome: 'clear' });
  });
  it('the boss telegraphs Crushing Blow before it lands', () => {
    const r = autoPlay(createCombat(ROOMS[7], ALL, 3));
    const types = r.events.map(e => e.type);
    const start = types.indexOf('enemyCastStart');
    expect(start).toBeGreaterThan(-1);
    expect(types.indexOf('bigHit')).toBeGreaterThan(start);
  });
});

describe('balance', () => {
  // In every dungeon, at its own level: a decent healer clears every room most of the time; nobody healing never does.
  for (const d of DUNGEONS) d.rooms.forEach(room => {
    const known = spellsForLevel(d.level);
    const levels = { party: d.level, room: d.level };
    const wins = (mods?: Partial<Mods>) => {
      let n = 0;
      for (let seed = 1; seed <= 30; seed++) if (autoPlay(createCombat(room, known, seed, { ...levels, mods })).state.outcome === 'clear') n++;
      return n;
    };
    if (room.endgame) {
      // The end-game boss needs the best gear there is: greens rarely win, blues about half the time, its own blue
      // set with its epic staff almost always.
      it(`${d.name}, ${room.name}: greens rarely win, blues about half, Starward with the Fallen Star almost always`, { timeout: 30000 }, () => {
        expect(wins(gearMods(fullSet('uncommon', d.level), d.level))).toBeLessThanOrEqual(10);
        const blues = wins(gearMods(fullSet('rare', d.level), d.level));
        expect(blues).toBeGreaterThanOrEqual(8);
        expect(blues).toBeLessThanOrEqual(22);
        expect(wins(gearMods(fullSetOf('starward', d.level, 'fallenStar'), d.level))).toBeGreaterThanOrEqual(26);
      });
    } else it(`${d.name}, ${room.name}: the bot clears it most of the time`, () => {
      expect(wins()).toBeGreaterThanOrEqual(24);
    });
    // Without healing a boss is a wipe. Packs hit lighter (mana has to last three of them), so there it's a heavy price
    // instead: at least two of the party die.
    if (room.boss) it(`${d.name}, ${room.name}: without healing, it's a wipe`, () => {
      expect(autoPlay(createCombat(room, known, 5, levels), false).state.outcome).toBe('wipe');
    });
    else it(`${d.name}, ${room.name}: without healing, at least two of the party die`, () => {
      for (const seed of [1, 2, 3, 5]) {
        const r = autoPlay(createCombat(room, known, seed, levels), false).state;
        expect(r.outcome === 'wipe' || r.party.filter(m => m.hp <= 0).length >= 2).toBe(true);
      }
    });
  });
});

describe('dungeons and levels', () => {
  it('room tips only mention spells you know', () => {
    const always = Object.values(SPELLS).filter(sp => sp.level <= 1).map(sp => sp.name.toLowerCase());
    const names = Object.values(SPELLS).filter(sp => sp.level > 1).flatMap(sp => [sp.name, sp.short ?? sp.name]).map(n => n.toLowerCase());
    for (const d of DUNGEONS) for (const r of d.rooms) {
      const text = always.reduce((t, n) => t.split(n).join(''), r.tip.toLowerCase());
      for (const n of names) expect(text, `${r.name}: "${n}" belongs in spellTips`).not.toMatch(new RegExp(`\\b${n}\\b`));
    }
    const gorvak = DUNGEONS[0].rooms[7];
    expect(tipFor(gorvak, ['lesserHeal'])).not.toMatch(/ward/i);
    expect(tipFor(gorvak, ['lesserHeal', 'shield'])).toMatch(/ward him/i);
  });
  it('brackets overlap, so there is a choice at most levels', () => {
    for (let k = 1; k < DUNGEONS.length; k++) expect(DUNGEONS[k].minLevel).toBeLessThanOrEqual(DUNGEONS[k - 1].maxLevel);
    expect(DUNGEONS[0].minLevel).toBe(1);
    expect(DUNGEONS.at(-1)!.maxLevel).toBe(30);
  });
  it('every dungeon has three mob rooms then a boss, and its own enemies', () => {
    for (const d of DUNGEONS) {
      expect(d.rooms.map(r => !!r.boss)).toEqual([false, false, false, true, false, false, false, true]);
      expect(d.rooms.map(r => !!r.sub)).toEqual([false, false, false, true, false, false, false, false]);
      expect(d.rooms[3].enemies[0].hp).toBe(Math.round(d.rooms[7].enemies[0].hp * 0.75));
    }
    const perDungeon = DUNGEONS.map(d => new Set(d.rooms.flatMap(r => r.enemies.map(e => e.kind))));
    perDungeon.forEach((a, x) => perDungeon.forEach((b, y) => { if (x !== y) expect([...a].some(k => b.has(k))).toBe(false); }));
  });
  it('dungeons open to you: the first, then each one after a dungeon you have cleared', () => {
    expect(availableDungeons(() => false).map(d => d.id)).toEqual(['den']);
    expect(availableDungeons(d => d.id === 'den').map(d => d.id)).toEqual(['den', 'crypt']);
    expect(availableDungeons(d => d.id === 'crypt').map(d => d.id)).toEqual(['den']);
    expect(availableDungeons(() => true)).toHaveLength(DUNGEONS.length);
    expect(dungeonForLevel(30, availableDungeons(d => d.id === 'den')).id).toBe('crypt');
    expect(parseProfile('{"lastDungeon":"crypt"}').lastDungeon).toBe('crypt');
    expect(parseProfile('{"lastDungeon":"nowhere"}').lastDungeon).toBeNull();
  });
  it('Start run picks the highest dungeon at or below your level', () => {
    expect([1, 4, 5, 8, 9, 13, 15, 16, 20].map(l => dungeonForLevel(l).id)).toEqual(['den', 'den', 'crypt', 'crypt', 'forge', 'thornwood', 'thornwood', 'frostspire', 'frostspire']);
    for (let l = 1; l <= 20; l++) {
      const d = dungeonForLevel(l);
      expect(l).toBeGreaterThanOrEqual(d.minLevel);
      expect(l).toBeLessThanOrEqual(d.maxLevel);
    }
  });
  it('your level scales you (health, mana, spell ranks); the dungeon scales its enemies and the rest of the party', () => {
    const base = createCombat(ROOMS[0], ALL, 1);
    const high = createCombat(ROOMS[0], ALL, 1, { party: 11, room: 6 });
    expect(high.party[TANK].def.maxHp).toBe(1500);
    expect(high.party[2].def.dps).toBeCloseTo(60);
    expect(high.party[HEALER].def.maxHp).toBe(960);
    expect(high.enemies[0].maxHp).toBe(1200);
    expect(high.maxMana).toBe(2000);
    // Level 11 knows Lesser Mend rank 3 (learned at 10): 280 × 1.9 = 532, for 110 × 1.9 = 209 mana.
    let s = hurt(high, 3, 100);
    s = run(cast(s, 'lesserHeal', 3).state, 1.55);
    expect(s.party[3].hp).toBe(Math.min(100 + 532, s.party[3].def.maxHp));
    expect(s.stats.manaSpent).toBe(209);
    expect(base.party[TANK].def.maxHp).toBe(1000);
    expect(base.maxMana).toBe(1000);
  });
  it('spell ranks follow the Classic Priest trainer: higher ranks heal more and cost more', () => {
    expect([1, 3, 4, 9, 10, 20].map(l => rankAt('lesserHeal', l))).toEqual([1, 1, 2, 2, 3, 3]);
    expect([5, 6, 12, 18].map(l => rankAt('shield', l))).toEqual([0, 1, 2, 3]);
    expect([7, 8, 14, 20].map(l => rankAt('renew', l))).toEqual([0, 1, 2, 3]);
    expect([15, 16].map(l => rankAt('heal', l))).toEqual([0, 1]);
    expect([19, 20].map(l => rankAt('flashHeal', l))).toEqual([0, 1]);
    expect(spellAt('lesserHeal', 1)).toEqual({ rank: 1, cost: 110, heal: 280, hot: 0, absorb: 0 });
    expect(spellAt('lesserHeal', 4)).toEqual({ rank: 2, cost: 143, heal: 364, hot: 0, absorb: 0 });
    expect(spellAt('shield', 6)).toMatchObject({ rank: 1, cost: 135, absorb: 480 });
    expect(spellAt('renew', 8)).toMatchObject({ rank: 1, cost: 119, hot: 425 });
    for (const sp of Object.values(SPELLS)) expect(sp.ranks[0]).toBe(sp.level);
    expect(ranksLearned(9, 12).map(r => `${r.spell} ${r.rank}`)).toEqual(['lesserHeal 3', 'shield 2']);
    expect(nextRank(1)).toMatchObject({ spell: 'lesserHeal', rank: 2, level: 4 });
  });
  it('you can cast a lower rank on purpose, but not one you have not learned', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1, { party: 10, room: 1 }), 3, 100);
    s = run(cast(s, 'lesserHeal', 3, 1).state, 1.55);
    expect(s.stats.manaSpent).toBe(110);
    expect(s.party[3].hp).toBe(380);
    expect(cast(s, 'lesserHeal', 3, 4).events[0]).toMatchObject({ reason: 'unknown' });
  });
  it('mana regen grows with your mana pool', () => {
    let s = createCombat(ROOMS[0], ALL, 1, { party: 11, room: 1 });
    s = structuredClone(s); s.mana = 500; s.lastSpend = -99;
    const before = s.mana;
    s = run(s, 1);
    expect(s.mana - before).toBeCloseTo(REGEN_FAST * 2, 0);
  });
  it('a level 20 in a level 1 dungeon: healing is easy, but fights take just as long', () => {
    const boss = DUNGEONS[0].rooms[7];
    const low = autoPlay(createCombat(boss, ALL, 4, { party: 1, room: 1 })).state;
    const high = autoPlay(createCombat(boss, ALL, 4, { party: 20, room: 1 })).state;
    expect(high.outcome).toBe('clear');
    expect(high.time).toBeCloseTo(low.time, 0);
    expect(high.stats.manaSpent / high.maxMana).toBeLessThan(0.5 * (low.stats.manaSpent / low.maxMana));
    expect(high.party[TANK].def.maxHp).toBe(1000);
  });
  it('out-levelling a dungeon makes it easier', () => {
    const d = DUNGEONS[1], boss = d.rooms[7];
    const spent = (party: number) => { const s = autoPlay(createCombat(boss, ALL, 3, { party, room: d.level })).state; return s.stats.manaSpent / s.maxMana; };
    expect(spent(d.level + 4)).toBeLessThan(spent(d.level));
  });
  it('a run happens in the dungeon it was started in, at your level', () => {
    const r = newRun(2, DUNGEONS[2], 10);
    const { combat } = enterRoom(r);
    expect(combat.room.id).toBe('slag');
    expect(combat.level).toBe(10);
    expect(combat.maxMana).toBe(1900);
    expect(maxRunXp(DUNGEONS[2])).toBeCloseTo(RUN_XP.forge, -1);
  });
});

describe('run', () => {
  const play = (r: ReturnType<typeof newRun>, heals = true) => {
    const { run: entered, combat } = enterRoom(r);
    return finishRoom(entered, autoPlay(combat, heals).state);
  };
  it('a level 1 run has only Heal all the way through, and is won after the boss', () => {
    let r = newRun(9);
    expect(enterRoom(r).combat.known).toEqual(['lesserHeal']);
    while (!r.ended) r = play(r);
    expect(r.ended).toBe('won');
    expect(r.known).toEqual(['lesserHeal']);
    expect(r.totals.xp).toBe(maxRunXp());
  });
  it('spells are learned at the Classic Priest levels: 1, 6, 8, 14, 16, 20, 30', () => {
    expect(spellsForLevel(1)).toEqual(['lesserHeal']);
    expect(spellsForLevel(6)).toEqual(['lesserHeal', 'shield']);
    expect(spellsForLevel(8)).toEqual(['lesserHeal', 'shield', 'renew', 'fade']);
    expect(spellsForLevel(13)).not.toContain('dispel');
    expect(spellsForLevel(14)).toContain('dispel');
    expect(spellsForLevel(16)).toContain('heal');
    expect(spellsForLevel(20)).toContain('flashHeal');
    expect(spellsForLevel(29)).not.toContain('prayer');
    expect(spellsForLevel(30)).toHaveLength(8);
    expect(spellsLearned(1, 8).map(sp => sp.name)).toEqual(['Word of Warding', 'Renewal', 'Recede']);
    expect(newRun(1, DUNGEONS[0], 7).known).toEqual(['lesserHeal', 'shield']);
  });
  it('the run catches up with your level at each room', () => {
    const r = atLevel(newRun(1, DUNGEONS[0], 5), 6);
    expect(r.level).toBe(6);
    expect(r.known).toContain('shield');
    expect(enterRoom(r).combat.level).toBe(6);
  });
  it('about four full clears of a dungeon take you from its level to the next dungeon\'s', () => {
    for (let k = 0; k < DUNGEONS.length - 1; k++) {
      const gap = TOTAL_FOR[DUNGEONS[k + 1].level] - TOTAL_FOR[DUNGEONS[k].level];
      expect(Math.abs(maxRunXp(DUNGEONS[k]) * 4 / gap - 1)).toBeLessThan(0.08);
    }
  });
  it('a wipe ends the run and keeps the XP from kills so far', () => {
    const r = play(newRun(9), false);
    expect(r.ended).toBe('wiped');
    expect(r.room).toBe(0);
    expect(r.totals.xp % 10).toBe(0);
  });
  it('leaving between rooms ends the run and keeps the XP so far', () => {
    let r = newRun(9);
    const { run: entered, combat } = enterRoom(r);
    r = finishRoom(entered, autoPlay(combat).state);
    expect(r.ended).toBeNull();
    const left = leaveRun(r);
    expect(left.ended).toBe('left');
    expect(left.totals.xp).toBe(r.totals.xp);
    expect(left.totals.xp).toBe(DUNGEONS[0].rooms[0].enemies.reduce((a, e) => a + e.xp, 0));
    expect(leaveRun({ ...r, ended: 'wiped' }).ended).toBe('wiped');
  });
  it('XP comes from each kill', () => {
    const r = autoPlay(createCombat(ROOMS[0], ALL, 4));
    expect(r.events.filter(e => e.type === 'enemyDied').map(e => (e as { xp: number }).xp)).toEqual(ROOMS[0].enemies.map(e => e.xp));
    expect(r.state.stats.xp).toBe(ROOMS[0].enemies.reduce((a, e) => a + e.xp, 0));
  });
});

describe('profile', () => {
  const counts = { xp: 0, runsStarted: 0, bossesDefeated: 0 };
  it('reads saves safely', () => {
    expect(parseProfile(null)).toMatchObject(counts);
    expect(parseProfile('nonsense')).toMatchObject(counts);
    expect(parseProfile('{"xp":120.7,"runsStarted":-3,"bossesDefeated":"x"}')).toMatchObject({ ...counts, xp: 120 });
  });
  it('carries over saves from before the Stats page', () => {
    expect(parseProfile('{"xp":40,"runs":3,"wins":1}')).toMatchObject({ xp: 40, runsStarted: 3, bossesDefeated: 1 });
  });
  it('counts XP, runs started and bosses defeated', () => {
    expect(bossDefeated(runStarted(addXp(parseProfile('{"xp":40}'), 30), 'crypt'))).toMatchObject({ xp: 70, runsStarted: 1, bossesDefeated: 1, lastDungeon: 'crypt' });
  });
});

describe('spell bar', () => {
  it('a new character has Lesser Mend in the first slot', () => {
    expect(parseProfile(null).hotbar).toEqual([{ spell: 'lesserHeal', rank: 1 }, null, null, null, null, null, null, null]);
  });
  it('levelling up places new spells and upgrades the top rank, leaving lower ranks placed on purpose', () => {
    let bar = place(defaultHotbar(3), 3, { spell: 'lesserHeal', rank: 1 });
    bar = place(bar, 0, { spell: 'lesserHeal', rank: 1 });
    bar = applyLevelUp(applyLevelUp(bar, 3, 4), 4, 4);
    expect(bar[0]).toEqual({ spell: 'lesserHeal', rank: 2 });
    expect(bar[3]).toEqual({ spell: 'lesserHeal', rank: 2 });
    let mixed = place(defaultHotbar(4), 1, { spell: 'lesserHeal', rank: 1 });
    mixed = applyLevelUp(mixed, 4, 10);
    expect(mixed.slice(0, 4)).toEqual([{ spell: 'lesserHeal', rank: 3 }, { spell: 'lesserHeal', rank: 1 }, { spell: 'shield', rank: 1 }, { spell: 'renew', rank: 1 }]);
  });
  it('XP that levels you up also updates the bar', () => {
    const p = addXp(parseProfile('{"xp":90}'), 20);
    expect(p.hotbar[0]).toEqual({ spell: 'lesserHeal', rank: 1 });
    const q = addXp(parseProfile('{"xp":420}'), 20); // level 3 -> 4
    expect(q.hotbar[0]).toEqual({ spell: 'lesserHeal', rank: 2 });
  });
  it('saved bars drop anything malformed or not learned yet', () => {
    const p = parseProfile(JSON.stringify({ xp: 0, hotbar: [{ spell: 'lesserHeal', rank: 2 }, { spell: 'nope', rank: 1 }, { spell: 'lesserHeal', rank: 1 }, 'x'] }));
    expect(p.hotbar).toEqual([null, null, { spell: 'lesserHeal', rank: 1 }, null, null, null, null, null]);
    expect(swap(p.hotbar, 2, 0)[0]).toEqual({ spell: 'lesserHeal', rank: 1 });
  });
});

describe('pause and saving', () => {
  it('giving up ends the fight as a wipe and keeps XP from kills so far', () => {
    let s = createCombat(ROOMS[0], ALL, 1);
    s.enemies[0].hp = 1;
    s = step(s).state;
    const r = concede(s);
    expect(r.events).toEqual([{ type: 'outcome', outcome: 'wipe' }]);
    expect(finishRoom(newRun(1), r.state)).toMatchObject({ ended: 'wiped', totals: { xp: ROOMS[0].enemies[0].xp } });
  });
  it('a saved fight round-trips through JSON and carries on identically', () => {
    const { run: r, combat } = enterRoom(newRun(5));
    const mid = run(combat, 3);
    const back = parseRunSave(JSON.stringify({ v: SAVE_VERSION, run: r, combat: mid, target: 2 }))!;
    expect(back.target).toBe(2);
    expect(autoPlay(back.combat!).state).toEqual(autoPlay(mid).state);
  });
  it('ignores old, finished or broken saves', () => {
    const { run: r, combat } = enterRoom(newRun(5));
    expect(parseRunSave(null)).toBeNull();
    expect(parseRunSave('{oops')).toBeNull();
    expect(parseRunSave(JSON.stringify({ v: SAVE_VERSION - 1, run: r, combat, target: 0 }))).toBeNull();
    expect(parseRunSave(JSON.stringify({ v: SAVE_VERSION, run: { ...r, ended: 'won' }, combat: null, target: 0 }))).toBeNull();
    expect(parseRunSave(JSON.stringify({ v: SAVE_VERSION, run: r, combat: null, target: 0 }))).toMatchObject({ combat: null });
  });
});
