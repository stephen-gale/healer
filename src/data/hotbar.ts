// Your spell bar: eight slots, each holding one rank of one spell (or nothing). Saved per character in the profile.
// The Spellbook lets you place any rank you know in any slot, so a low and a high rank of the same spell can sit side
// by side. Like WoW, learning a new spell drops it into the first empty slot, and learning a new rank upgrades slots
// holding the rank below it (a lower rank you placed on purpose stays).
import { ranksLearned, rankAt } from '../engine/ranks';
import type { SpellId } from '../engine/types';
import { SPELLS, SPELL_ORDER } from './content';

export interface Slot { spell: SpellId; rank: number }
export type Hotbar = (Slot | null)[];

export const HOTBAR_SIZE = 8;
export const emptyHotbar = (): Hotbar => Array(HOTBAR_SIZE).fill(null);

/** A fresh character's bar: every spell known at this level, highest rank, in the usual order. */
export function defaultHotbar(level: number): Hotbar {
  const bar = emptyHotbar();
  let known = SPELL_ORDER.filter(k => rankAt(k, level) > 0);
  // More spells than slots: leave out Lesser Mend, outgrown by then.
  if (known.length > HOTBAR_SIZE) known = known.filter(k => k !== 'lesserHeal');
  known.slice(0, HOTBAR_SIZE).forEach((spell, i) => (bar[i] = { spell, rank: rankAt(spell, level) }));
  return bar;
}

/** Update a bar for levelling from `from` to `to`: new spells into empty slots, new ranks over the rank below. */
export function applyLevelUp(bar: Hotbar, from: number, to: number): Hotbar {
  const out = [...bar];
  for (const { spell, rank } of ranksLearned(from, to)) {
    if (rank === 1) {
      // Into the first empty slot; with the bar full, over Lesser Mend (outgrown by then, as in WoW).
      let free = out.findIndex(s => !s);
      if (free < 0) free = out.findIndex(s => s?.spell === 'lesserHeal');
      if (free >= 0 && !out.some(s => s?.spell === spell)) out[free] = { spell, rank };
    } else {
      out.forEach((s, i) => { if (s?.spell === spell && s.rank === rank - 1) out[i] = { spell, rank }; });
    }
  }
  return out;
}

/** Put a slot's worth in a slot (null clears it). */
export function place(bar: Hotbar, index: number, slot: Slot | null): Hotbar {
  const out = [...bar];
  out[index] = slot;
  return out;
}

/** Swap two slots. */
export function swap(bar: Hotbar, a: number, b: number): Hotbar {
  const out = [...bar];
  [out[a], out[b]] = [out[b], out[a]];
  return out;
}

/** Read a saved bar, dropping anything malformed or not known at this level. Missing → the default bar. */
export function parseHotbar(raw: unknown, level: number): Hotbar {
  if (!Array.isArray(raw)) return defaultHotbar(level);
  const bar = emptyHotbar();
  raw.slice(0, HOTBAR_SIZE).forEach((v, i) => {
    const s = v as Partial<Slot> | null;
    if (s && typeof s.spell === 'string' && s.spell in SPELLS && Number.isInteger(s.rank)
      && s.rank! >= 1 && s.rank! <= rankAt(s.spell as SpellId, level)) bar[i] = { spell: s.spell as SpellId, rank: s.rank! };
  });
  return bar;
}

export const sameSlot = (a: Slot | null, b: Slot | null) => !!a && !!b && a.spell === b.spell && a.rank === b.rank;

/** Put a spell on the bar in the first empty slot, unless it's there already (for spells learned from talents). */
export function addToBar(bar: Hotbar, spell: SpellId, rank = 1): Hotbar {
  if (bar.some(s => s?.spell === spell)) return bar;
  const i = bar.findIndex(s => !s);
  if (i < 0) return bar;
  const out = [...bar]; out[i] = { spell, rank };
  return out;
}
