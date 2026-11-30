import { describe, expect, it } from 'vitest';
import { canLearn, combatMods, knownSpells, learn, parseTalents, spent, talentPoints, whyNot, type Talents } from './talents';
import { startingGear } from './items';
import { cast, castTime, createCombat, spellNow, step } from '../engine/combat';
import { HEALER, ROOMS, TANK, spellsForLevel } from './content';

describe('talents', () => {
  it('one point per level from 10: none before, 21 at 30', () => {
    expect(talentPoints(9)).toBe(0);
    expect(talentPoints(10)).toBe(1);
    expect(talentPoints(30)).toBe(21);
  });
  it('tiers open every 5 points spent; you can\'t overspend or pass a talent\'s max', () => {
    let t: Talents = {};
    expect(canLearn(t, 'swift', 30)).toBe(false);
    for (let k = 0; k < 5; k++) t = learn(t, 'focus', 30);
    expect(learn(t, 'focus', 30)).toBe(t);
    expect(canLearn(t, 'swift', 30)).toBe(true);
    expect(canLearn(t, 'quiet', 30)).toBe(false);
    expect(learn({}, 'focus', 9)).toEqual({});
    expect(spent(t)).toBe(5);
  });
  it('Swift Retreat needs Quiet Grace maxed (the arrow in the tree)', () => {
    let t: Talents = { focus: 5, blessed: 5, swift: 5 };
    t = learn(t, 'quiet', 30);
    expect(canLearn(t, 'retreat', 30)).toBe(false);
    expect(whyNot(t, 'retreat', 30)).toBe('Needs Quiet Grace maxed');
    for (let k = 0; k < 4; k++) t = learn(t, 'quiet', 30);
    expect(canLearn(t, 'retreat', 30)).toBe(true);
    expect(parseTalents({ focus: 5, blessed: 5, swift: 5, retreat: 1 }, 30)).toEqual({});
  });
  it('saved talents that break the rules reset', () => {
    expect(parseTalents({ focus: 5, swift: 2 }, 30)).toEqual({ focus: 5, swift: 2 });
    expect(parseTalents({ swift: 2 }, 30)).toEqual({});
    expect(parseTalents({ focus: 9 }, 30)).toEqual({});
    expect(parseTalents({ focus: 3 }, 11)).toEqual({});
    expect(parseTalents('x', 30)).toEqual({});
  });
  it('talents change the fight: cheaper, faster, stronger, quieter', () => {
    const t: Talents = { focus: 5, swift: 5, radiant: 5, blessed: 5, quiet: 5, lasting: 0 };
    const plain = createCombat(ROOMS[0], spellsForLevel(30), 1, { party: 30, room: 1, mods: combatMods(startingGear(), {}, 30) });
    const tal = createCombat(ROOMS[0], spellsForLevel(30), 1, { party: 30, room: 1, mods: combatMods(startingGear(), t, 30) });
    expect(spellNow(tal, 'heal').cost).toBeLessThan(spellNow(plain, 'heal').cost);
    expect(spellNow(tal, 'heal').heal).toBeGreaterThan(spellNow(plain, 'heal').heal);
    expect(castTime(tal, 'heal')).toBeCloseTo(castTime(plain, 'heal') - 0.5 / plain.mods.haste, 5);
    expect(castTime(tal, 'renew')).toBe(0);
    expect(tal.mods.crit).toBeCloseTo(plain.mods.crit + 0.05, 5);
    expect(tal.mods.threat).toBeCloseTo(0.8, 5);
    const r = cast(createCombat(ROOMS[0], spellsForLevel(30), 1, { party: 30, room: 1, mods: { fadeCd: 10 } }), 'fade', 0);
    expect(r.state.cooldowns.fade).toBe(20);
  });
  it('Desperate Plea and Inner Clarity: taught by talents, a big instant self-heal and a free, likelier-to-crit next spell', () => {
    expect(knownSpells(30, {})).not.toContain('plea');
    expect(knownSpells(10, { plea: 1 })).toContain('plea');
    let s = createCombat(ROOMS[0], [...spellsForLevel(30), 'plea', 'clarity'], 1, { party: 30, room: 1, mods: { crit: 0 } });
    s.party[HEALER].hp = 50;
    const r = cast(s, 'plea', TANK);
    expect(r.state.party[HEALER].hp).toBeGreaterThan(400);
    expect(r.state.cooldowns.plea).toBe(120);
    s = r.state;
    const c = cast(s, 'clarity', TANK);
    expect(c.events.map(e => e.type)).toContain('buff');
    s = c.state;
    expect(s.empowered).toBe(true);
    s.mods.crit = 0.75;
    for (let k = 0; k < 25; k++) s = step(s).state; // the global cooldown from Desperate Plea
    const mana = s.mana;
    s = cast(s, 'heal', TANK).state;
    expect(s.empowered).toBe(false);
    let crit = false;
    for (let k = 0; k < 60; k++) { const t = step(s); s = t.state; t.events.forEach(e => e.type === 'heal' && e.source === 'heal' && e.crit && (crit = true)); }
    expect(crit).toBe(true);
    expect(s.mana).toBeGreaterThanOrEqual(mana);
  });
});
