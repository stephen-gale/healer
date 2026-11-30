import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { characters, deleteCharacter, newCharacter, switchCharacter } from './roster';
import { parseProfile } from './profile';
import { TOTAL_FOR } from './levels';

// A stand-in for the browser's storage.
function fakeStorage() {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k),
  });
  return m;
}

describe('characters', () => {
  let store: Map<string, string>;
  beforeEach(() => { store = fakeStorage(); });
  afterEach(() => vi.unstubAllGlobals());
  const play = (xp: number, ach: Record<string, number> = {}) => store.set('healer-profile', JSON.stringify({ ...parseProfile(null), xp, achievements: ach }));

  it('a new character starts fresh at level 1; the old one is kept with its level and points', () => {
    play(TOTAL_FOR[12], { 'boss-gorvak': 1, 'full-uncommon': 2 });
    store.set('healer-run', 'run-1');
    newCharacter(1000);
    expect(store.get('healer-profile')).toBeUndefined();
    expect(store.get('healer-run')).toBeUndefined();
    const list = characters();
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ n: 1, level: 12, points: 20, active: false });
    expect(list[1]).toMatchObject({ n: 2, level: 1, points: 0, active: true });
  });
  it('switching swaps the saves (runs too); deleting plays the next character, or a fresh one if none is left', () => {
    play(TOTAL_FOR[12]);
    store.set('healer-run', 'run-1');
    newCharacter(1000);
    play(TOTAL_FOR[3]);
    const first = characters()[0].id;
    switchCharacter(first);
    expect(parseProfile(store.get('healer-profile')!).xp).toBe(TOTAL_FOR[12]);
    expect(store.get('healer-run')).toBe('run-1');
    deleteCharacter(2000);
    expect(characters()).toHaveLength(1);
    expect(parseProfile(store.get('healer-profile')!).xp).toBe(TOTAL_FOR[3]);
    deleteCharacter(3000);
    expect(characters()).toHaveLength(1);
    expect(store.get('healer-profile')).toBeUndefined();
  });
});
