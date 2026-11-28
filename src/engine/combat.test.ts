import { describe, expect, it } from 'vitest';
import { DUNGEONS, HEALER, ROOMS, SPELLS, TANK, dungeonForLevel, spellsForLevel, spellsLearned, tipFor } from '../data/content';
import { autoPlay } from './bot';
import { FOCUS_DELAY, MAX_MANA, NO_ARMOUR, REGEN_FAST, REGEN_SLOW, STEP, aggroTarget, cast, concede, createCombat, step } from './combat';
import { SAVE_VERSION, parseRunSave } from '../data/runSave';
import { enterRoom, finishRoom, maxRunXp, newRun } from './run';
import { nextRank, rankAt, ranksLearned, spellAt } from './ranks';
import { addXp, bossDefeated, parseProfile, runStarted } from '../data/profile';
import type { CombatState, SpellId } from './types';

const ALL: SpellId[] = ['heal', 'renew', 'shield'];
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
    step(s); cast(s, 'heal', TANK);
    expect(s).toEqual(copy);
  });
});

describe('spells', () => {
  it('Heal casts for 1.5s, then heals and costs mana', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 100); // the hunter takes no auto-attacks
    const r = cast(s, 'heal', 3);
    expect(r.events[0]).toMatchObject({ type: 'castStart', spell: 'heal' });
    s = run(r.state, 1.4);
    expect(s.party[3].hp).toBe(100);
    s = run(s, 0.15);
    expect(s.party[3].hp).toBe(380);
    expect(s.stats.manaSpent).toBe(SPELLS.heal.cost);
  });
  it('counts overhealing', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 450);
    s = run(cast(s, 'heal', 3).state, 1.55);
    expect(s.stats.healing).toBe(50);
    expect(s.stats.overhealing).toBe(230);
  });
  it('Renew heals 250 over 10 ticks', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 100);
    s = cast(s, 'renew', 3).state;
    expect(s.gcd).toBeGreaterThan(0);
    s = run(s, 10.05);
    expect(s.party[3].hp).toBeCloseTo(350);
    expect(s.party[3].hot).toBeNull();
  });
  it('Power Word: Shield absorbs damage and leaves Weakened Soul on its target only', () => {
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
  it('Weakened Soul blocks Shield but not heals, and wears off after 15s', () => {
    let s = hurt(createCombat(ROOMS[0], ALL, 1), 3, 100);
    s = cast(s, 'shield', 3).state;
    s = run(s, 1.05);
    s = cast(s, 'renew', 3).state;
    expect(s.party[3].hot).not.toBeNull();
    s = run(s, 1.6);
    s = cast(s, 'heal', 3).state;
    expect(s.cast).toMatchObject({ spell: 'heal', target: 3 });
    s = run(s, 12.5);
    expect(s.party[3].weakenedSoul).toBe(0);
    expect(cast(s, 'shield', 3).events[0]).toMatchObject({ type: 'instant' });
  });
  it('rejects unknown spells, dead targets, busy casts and no mana', () => {
    let s = createCombat(ROOMS[0], ['heal'], 1);
    expect(cast(s, 'shield', TANK).events[0]).toMatchObject({ reason: 'unknown' });
    expect(cast(hurt(s, 1, 0), 'heal', 1).events[0]).toMatchObject({ reason: 'dead' });
    const casting = cast(s, 'heal', TANK).state;
    expect(cast(casting, 'heal', 1).events[0]).toMatchObject({ reason: 'busy' });
    s = structuredClone(s); s.mana = 50;
    expect(cast(s, 'heal', TANK).events[0]).toMatchObject({ reason: 'oom' });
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
    expect(cast(s, 'heal', TANK).events[0]).toMatchObject({ reason: 'fallen' });
    s = run(s, 3);
    expect(s.outcome).toBeNull();
    expect(s.enemies[0].hp).toBeLessThan(800);
  });
  it('a Heal being cast stops if you fall', () => {
    let s = cast(createCombat(ROOMS[0], ALL, 1), 'heal', TANK).state;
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
    const r = autoPlay(createCombat(ROOMS[2], ALL, 3));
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
    it(`${d.name}, ${room.name}: the bot clears it most of the time`, () => {
      let wins = 0;
      for (let seed = 1; seed <= 30; seed++) if (autoPlay(createCombat(room, known, seed, levels)).state.outcome === 'clear') wins++;
      expect(wins).toBeGreaterThanOrEqual(24);
    });
    it(`${d.name}, ${room.name}: without healing, it's a wipe`, () => {
      expect(autoPlay(createCombat(room, known, 5, levels), false).state.outcome).toBe('wipe');
    });
  });
});

describe('dungeons and levels', () => {
  it('room tips only mention spells you know', () => {
    const names = Object.values(SPELLS).filter(sp => sp.level > 1).flatMap(sp => [sp.name, sp.short ?? sp.name, sp.name.split(' ').at(-1)!]).map(n => n.toLowerCase());
    for (const d of DUNGEONS) for (const r of d.rooms) {
      for (const n of names) expect(r.tip.toLowerCase(), `${r.name}: "${n}" belongs in spellTips`).not.toContain(n);
    }
    const gorvak = DUNGEONS[0].rooms[2];
    expect(tipFor(gorvak, ['heal'])).not.toMatch(/shield/i);
    expect(tipFor(gorvak, ['heal', 'shield'])).toMatch(/shield him/);
  });
  it('brackets overlap, so there is a choice at most levels', () => {
    for (let k = 1; k < DUNGEONS.length; k++) expect(DUNGEONS[k].minLevel).toBeLessThanOrEqual(DUNGEONS[k - 1].maxLevel);
    expect(DUNGEONS[0].minLevel).toBe(1);
    expect(DUNGEONS.at(-1)!.maxLevel).toBe(20);
  });
  it('every dungeon has two mob rooms then a boss, and its own enemies', () => {
    for (const d of DUNGEONS) expect(d.rooms.map(r => !!r.boss)).toEqual([false, false, true]);
    const perDungeon = DUNGEONS.map(d => new Set(d.rooms.flatMap(r => r.enemies.map(e => e.kind))));
    perDungeon.forEach((a, x) => perDungeon.forEach((b, y) => { if (x !== y) expect([...a].some(k => b.has(k))).toBe(false); }));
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
    // Level 11 knows Heal rank 3 (learned at 9): 280 × 1.8 = 504, for 110 × 1.8 = 198 mana.
    let s = hurt(high, 3, 100);
    s = run(cast(s, 'heal', 3).state, 1.55);
    expect(s.party[3].hp).toBe(Math.min(100 + 504, s.party[3].def.maxHp));
    expect(s.stats.manaSpent).toBe(198);
    expect(base.party[TANK].def.maxHp).toBe(1000);
    expect(base.maxMana).toBe(1000);
  });
  it('spell ranks: higher ranks heal more and cost more', () => {
    expect([1, 4, 5, 9, 17, 20].map(l => rankAt('heal', l))).toEqual([1, 1, 2, 3, 5, 5]);
    expect(rankAt('renew', 3)).toBe(0);
    expect(spellAt('heal', 1)).toEqual({ rank: 1, cost: 110, heal: 280, hot: 0, absorb: 0 });
    expect(spellAt('heal', 5)).toEqual({ rank: 2, cost: 154, heal: 392, hot: 0, absorb: 0 });
    expect(spellAt('shield', 6)).toMatchObject({ rank: 2, cost: 135, absorb: 480 });
    expect(spellAt('renew', 8)).toMatchObject({ rank: 2, cost: 119, hot: 425 });
    for (const sp of ['heal', 'renew', 'shield'] as const) expect(SPELLS[sp].ranks[0]).toBe(SPELLS[sp].level);
    expect(ranksLearned(4, 6).map(r => `${r.spell} ${r.rank}`)).toEqual(['heal 2', 'shield 2']);
    expect(nextRank(1)).toMatchObject({ spell: 'shield', rank: 1, level: 2 });
  });
  it('mana regen grows with your mana pool', () => {
    let s = createCombat(ROOMS[0], ALL, 1, { party: 11, room: 1 });
    s = structuredClone(s); s.mana = 500; s.lastSpend = -99;
    const before = s.mana;
    s = run(s, 1);
    expect(s.mana - before).toBeCloseTo(REGEN_FAST * 2, 0);
  });
  it('a level 20 in a level 1 dungeon: healing is easy, but fights take just as long', () => {
    const boss = DUNGEONS[0].rooms[2];
    const low = autoPlay(createCombat(boss, ALL, 4, { party: 1, room: 1 })).state;
    const high = autoPlay(createCombat(boss, ALL, 4, { party: 20, room: 1 })).state;
    expect(high.outcome).toBe('clear');
    expect(high.time).toBeCloseTo(low.time, 0);
    expect(high.stats.manaSpent / high.maxMana).toBeLessThan(0.5 * (low.stats.manaSpent / low.maxMana));
    expect(high.party[TANK].def.maxHp).toBe(1000);
  });
  it('out-levelling a dungeon makes it easier', () => {
    const d = DUNGEONS[1], boss = d.rooms[2];
    const spent = (party: number) => { const s = autoPlay(createCombat(boss, ALL, 3, { party, room: d.level })).state; return s.stats.manaSpent / s.maxMana; };
    expect(spent(d.level + 4)).toBeLessThan(spent(d.level));
  });
  it('a run happens in the dungeon it was started in, at your level', () => {
    const r = newRun(2, DUNGEONS[2], 10);
    const { combat } = enterRoom(r);
    expect(combat.room.id).toBe('slag');
    expect(combat.level).toBe(10);
    expect(combat.maxMana).toBe(1900);
    expect(maxRunXp(DUNGEONS[2])).toBe(3 * 25 + 2 * 35 + 250);
  });
});

describe('run', () => {
  const play = (r: ReturnType<typeof newRun>, heals = true) => {
    const { run: entered, combat } = enterRoom(r);
    return finishRoom(entered, autoPlay(combat, heals).state);
  };
  it('a level 1 run has only Heal all the way through, and is won after the boss', () => {
    let r = newRun(9);
    expect(enterRoom(r).combat.known).toEqual(['heal']);
    while (!r.ended) r = play(r);
    expect(r.ended).toBe('won');
    expect(r.known).toEqual(['heal']);
    expect(r.totals.xp).toBe(maxRunXp());
  });
  it('spells are learned by level: Heal 1, Power Word: Shield 2, Renew 4', () => {
    expect(spellsForLevel(1)).toEqual(['heal']);
    expect(spellsForLevel(2)).toEqual(['heal', 'shield']);
    expect(spellsForLevel(3)).toEqual(['heal', 'shield']);
    expect(spellsForLevel(4)).toEqual(['heal', 'shield', 'renew']);
    expect(spellsLearned(1, 4).map(sp => sp.name)).toEqual(['Power Word: Shield', 'Renew']);
    expect(newRun(1, DUNGEONS[0], 3).known).toEqual(['heal', 'shield']);
  });
  it('a full clear is worth 160 XP: 10 per mob, 100 for the boss', () => {
    expect(maxRunXp()).toBe(160);
  });
  it('a wipe ends the run and keeps the XP from kills so far', () => {
    const r = play(newRun(9), false);
    expect(r.ended).toBe('wiped');
    expect(r.room).toBe(0);
    expect(r.totals.xp % 10).toBe(0);
  });
  it('XP comes from each kill', () => {
    const r = autoPlay(createCombat(ROOMS[0], ALL, 4));
    expect(r.events.filter(e => e.type === 'enemyDied').map(e => (e as { xp: number }).xp)).toEqual([10, 10, 10]);
    expect(r.state.stats.xp).toBe(30);
  });
});

describe('profile', () => {
  const empty = { xp: 0, runsStarted: 0, bossesDefeated: 0 };
  it('reads saves safely', () => {
    expect(parseProfile(null)).toEqual(empty);
    expect(parseProfile('nonsense')).toEqual(empty);
    expect(parseProfile('{"xp":120.7,"runsStarted":-3,"bossesDefeated":"x"}')).toEqual({ ...empty, xp: 120 });
  });
  it('carries over saves from before the Stats page', () => {
    expect(parseProfile('{"xp":40,"runs":3,"wins":1}')).toEqual({ xp: 40, runsStarted: 3, bossesDefeated: 1 });
  });
  it('counts XP, runs started and bosses defeated', () => {
    expect(bossDefeated(runStarted(addXp(parseProfile('{"xp":40}'), 30)))).toEqual({ xp: 70, runsStarted: 1, bossesDefeated: 1 });
  });
});

describe('pause and saving', () => {
  it('giving up ends the fight as a wipe and keeps XP from kills so far', () => {
    let s = createCombat(ROOMS[0], ALL, 1);
    s.enemies[0].hp = 1;
    s = step(s).state;
    const r = concede(s);
    expect(r.events).toEqual([{ type: 'outcome', outcome: 'wipe' }]);
    expect(finishRoom(newRun(1), r.state)).toMatchObject({ ended: 'wiped', totals: { xp: 10 } });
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
