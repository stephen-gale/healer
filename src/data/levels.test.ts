import { describe, expect, it } from 'vitest';
import { maxRunXp } from '../engine/run';
import { MAX_LEVEL, TOTAL_FOR, levelFromXp, xpToNext } from './levels';

describe('level ramp', () => {
  it('starts at level 1 and reaches level 2 at 100 XP', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, into: 0, needed: 100, progress: 0 });
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100)).toMatchObject({ level: 2, into: 0, needed: 140 });
  });
  it('each level takes more XP than the last, in round tens', () => {
    for (let l = 2; l < MAX_LEVEL; l++) {
      expect(xpToNext(l)).toBeGreaterThan(xpToNext(l - 1));
      expect(xpToNext(l) % 10).toBe(0);
    }
  });
  it('stops at level 30 for now (Classic Prayer of Healing comes at 30)', () => {
    expect(levelFromXp(TOTAL_FOR[MAX_LEVEL])).toMatchObject({ level: 30, needed: 0, progress: 1 });
    expect(levelFromXp(10 ** 9).level).toBe(30);
    expect(TOTAL_FOR[20]).toBe(12960);
    expect(TOTAL_FOR[MAX_LEVEL]).toBe(34570);
  });
  it('a full clear today (160 XP) is worth a level or more early on', () => {
    expect(levelFromXp(maxRunXp()).level).toBe(2);
    expect(levelFromXp(2 * maxRunXp()).level).toBe(3);
  });
});
