import { describe, expect, it } from 'vitest';
import { DUNGEONS } from './content';
import { autoPlay } from '../engine/bot';
import { cast, createCombat } from '../engine/combat';
import { enterRoom, finishRoom, leaveRun, newRun } from '../engine/run';
import type { GameEvent } from '../engine/types';
import { emptyLifetime, emptyTally, foldRoom, foldRun, parseLifetime, tallyEvents, HISTORY_SIZE } from './tracking';
import { isNewer, parseBundle } from './cloud';
import { b64, unb64 } from './github';
import { parseProfile } from './profile';
import { newSession, parseAccount } from './account';

/** Play a room with the bot, tallying every event like the UI does. */
function playTallied(level = 1, seed = 3, heals = true) {
  const run = newRun(seed, DUNGEONS[0], level);
  let { combat } = enterRoom(run);
  const t = emptyTally();
  const events: GameEvent[] = [];
  const r = autoPlay(combat, heals);
  // autoPlay returns all events; replay the tally against the final state (names and kinds don't change).
  combat = r.state;
  events.push(...r.events);
  tallyEvents(t, events, combat);
  return { run, combat, t };
}

describe('lifetime tracking', () => {
  it('counts casts by spell and rank, kills, healing received and the biggest heal', () => {
    const { combat, t } = playTallied();
    expect(t.kills.goblin).toBe(3);
    expect(Object.keys(t.casts).every(k => /^[a-zA-Z]+:\d$/.test(k))).toBe(true);
    expect(t.casts['lesserHeal:1']).toBeGreaterThan(0);
    expect(Object.values(t.healingReceived).reduce((a, b) => a + b, 0)).toBe(combat.stats.healing);
    expect(t.biggestHeal).toBe(280);
    expect(t.damageTaken.Brom).toBeGreaterThan(0);
  });
  it('counts refusals by reason', () => {
    const s = createCombat(DUNGEONS[0].rooms[0], ['lesserHeal'], 1);
    const t = emptyTally();
    tallyEvents(t, cast(s, 'shield', 0).events, s);
    expect(t.refused).toEqual({ unknown: 1 });
  });
  it('folds rooms and runs into totals, per-dungeon records and a capped history', () => {
    const { run, combat, t } = playTallied();
    let lt = foldRoom(emptyLifetime(), t, combat, run.dungeon);
    expect(lt).toMatchObject({ roomsCleared: 1, roomsWiped: 0, xpEarned: combat.stats.xp, kills: { goblin: 3 } });
    const done = leaveRun(finishRoom(run, combat));
    lt = foldRun(lt, done, 0, new Date('2026-11-28T12:00:00Z'));
    expect(lt.runsLeft).toBe(1);
    expect(lt.dungeons.den).toMatchObject({ runs: 1, left: 1, roomsCleared: 1, bestClear: null });
    expect(lt.history[0]).toMatchObject({ at: '2026-11-28T12:00:00.000Z', dungeon: 'den', outcome: 'left', roomsCleared: 1, xp: combat.stats.xp });
    for (let i = 0; i < HISTORY_SIZE + 5; i++) lt = foldRun(lt, done, 0);
    expect(lt.history).toHaveLength(HISTORY_SIZE);
  });
  it('records wipes by room and the best clear time for a won run', () => {
    const wipe = playTallied(1, 3, false);
    const lt = foldRoom(emptyLifetime(), wipe.t, wipe.combat, 'den');
    expect(lt.wipesAt).toEqual({ 'den/warren': 1 });
    expect(Object.values(lt.deaths).reduce((a, b) => a + b, 0)).toBe(5);
    const won = { ...newRun(1), ended: 'won' as const, room: 3, totals: { ...newRun(1).totals, time: 95 } };
    const a = foldRun(emptyLifetime(), won, 0);
    const b = foldRun(a, { ...won, totals: { ...won.totals, time: 80 } }, 1);
    expect(b.dungeons.den.bestClear).toBe(80);
    expect(b.runsWon).toBe(2);
  });
  it('reads saved records safely and keeps them in the profile', () => {
    expect(parseLifetime(null)).toEqual(emptyLifetime());
    expect(parseLifetime({ healing: 500, kills: { goblin: 3, bad: -1 }, history: [{ at: 'x' }, null] })).toMatchObject({ healing: 500, kills: { goblin: 3 }, history: [{ at: 'x' }] });
    expect(parseProfile(JSON.stringify({ xp: 10, lifetime: { roomsCleared: 4 } })).lifetime.roomsCleared).toBe(4);
  });
  it('counts sessions and first and last played on the account', () => {
    const a = newSession(newSession(parseAccount(null), new Date('2026-11-01T10:00:00Z')), new Date('2026-11-28T10:00:00Z'));
    expect(a).toMatchObject({ sessions: 2, firstPlayed: '2026-11-01T10:00:00.000Z', lastPlayed: '2026-11-28T10:00:00.000Z' });
  });
});

describe('GitHub saves', () => {
  it('encodes saves (with any characters) for the GitHub API and back', () => {
    const text = JSON.stringify({ name: "Gorvak's Den · ⚔ é" });
    expect(unb64(b64(text))).toBe(text);
  });
  it('reads a save bundle and knows when GitHub has the newer copy', () => {
    const b = parseBundle(JSON.stringify({ v: 1, rev: 12, savedAt: '2026-11-28T12:00:00.000Z', profile: '{"xp":5}', account: null, run: 7 }))!;
    expect(b).toEqual({ v: 1, rev: 12, savedAt: '2026-11-28T12:00:00.000Z', profile: '{"xp":5}', account: null, run: null, roster: null });
    expect(parseBundle('nope')).toBeNull();
    expect(parseBundle('{"v":2}')).toBeNull();
    // Newer means saved more times, whatever the clocks say.
    expect(isNewer(b, 11)).toBe(true);
    expect(isNewer(b, 12)).toBe(false);
    expect(isNewer(b, 0)).toBe(true);
  });
});
