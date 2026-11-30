// The Spellbook: every rank of every spell you've learned (nothing you haven't), and your six-slot spell bar.
// Tap a rank, then a slot, to place it. Tap a spell already on the bar to pick it up, then another slot to move it
// there (swapping with whatever's in it), or Remove to take it off. Changes save as you make them.
import { addTopBack } from './hud';
import { iconSvg, spellIcon } from './icons';
import { SPELLS, SPELL_ORDER } from '../data/content';
import { type Hotbar, type Slot, defaultHotbar, place, sameSlot, swap } from '../data/hotbar';
import { ROMAN, rankAt, spellRank } from '../engine/ranks';
import type { SpellId } from '../engine/types';

interface Held { slot: Slot; from?: number }

/** What a rank does, in a few words: "Heals 392 · 154 mana". */
export function rankLine(spell: SpellId, rank: number) {
  const r = spellRank(spell, rank);
  const what = r.heal ? `Heals ${r.heal}` : r.hot ? `Heals ${r.hot} over 10s` : `Absorbs ${r.absorb}`;
  return `${what} · ${r.cost} mana`;
}

export const slotLabel = (s: Slot) => `${SPELLS[s.spell].short ?? SPELLS[s.spell].name}`;

export function openSpellbook(bar: Hotbar, level: number, onChange: (bar: Hotbar) => void, onDone: () => void, fromTalents: SpellId[] = []) {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let held: Held | null = null;

  const render = () => {
    const slots = bar.map((s, i) => `<button class="bslot${s ? '' : ' empty'}${held?.from === i ? ' held' : ''}" data-slot="${i}">
      ${s ? `${spellIcon(s.spell, s.rank)}<b>${slotLabel(s)}</b>` : `<small>${held ? 'Place here' : 'Empty'}</small>`}</button>`).join('');
    const book = [...SPELL_ORDER, ...fromTalents].map(k => {
      const sp = SPELLS[k], known = rankAt(k, level);
      if (!known) return '';
      const ranks = sp.ranks.slice(0, known).map((_, i) => {
        const rank = i + 1;
        const isHeld = held && held.from === undefined && sameSlot(held.slot, { spell: k, rank });
        const onBar = bar.some(s => sameSlot(s, { spell: k, rank }));
        return `<button class="brank${isHeld ? ' held' : ''}" data-spell="${k}" data-rank="${rank}">${spellIcon(k, rank)}<b>Rank ${ROMAN[rank]}${onBar ? ' <i>on bar</i>' : ''}</b><span>${rankLine(k, rank)}</span></button>`;
      }).join('');
      return `<div class="bspell"><div class="bhead"><b>${sp.name}</b><span>${sp.summary}</span></div>${ranks}</div>`;
    }).join('');
    const hint = held
      ? `${held.from === undefined ? 'Place' : 'Move'} <b>${slotLabel(held.slot)} Rank ${ROMAN[held.slot.rank]}</b>.`
      : 'Tap a spell, then a slot.';
    ov.innerHTML = `<div class="card book"><h2>Spellbook</h2><p class="hint">${hint}</p>
      <div class="bbar">${slots}</div>
      <div class="bactions">
        <button class="btn alt small" id="bremove" ${held?.from === undefined ? 'disabled' : ''}>Remove from bar</button>
        <button class="btn alt small" id="breset">Reset bar</button>
      </div>
      <div class="blist">${book}</div>
      <div class="btns"><button class="btn main withico" id="bdone">${iconSvg('tick')}<span class="lbl">Done</span></button></div></div>`;
    ov.hidden = false;
    addTopBack('#bdone');

    ov.querySelectorAll<HTMLButtonElement>('.bslot').forEach(el => el.addEventListener('click', () => {
      const i = Number(el.dataset.slot);
      if (held) {
        bar = held.from === undefined ? place(bar, i, held.slot) : swap(bar, held.from, i);
        held = null;
        onChange(bar);
      } else if (bar[i]) held = { slot: bar[i]!, from: i };
      render();
    }));
    ov.querySelectorAll<HTMLButtonElement>('.brank[data-spell]').forEach(el => el.addEventListener('click', () => {
      const slot = { spell: el.dataset.spell as SpellId, rank: Number(el.dataset.rank) };
      held = held && held.from === undefined && sameSlot(held.slot, slot) ? null : { slot };
      render();
    }));
    ov.querySelector('#bremove')!.addEventListener('click', () => {
      if (held?.from !== undefined) { bar = place(bar, held.from, null); held = null; onChange(bar); render(); }
    });
    ov.querySelector('#breset')!.addEventListener('click', () => { bar = defaultHotbar(level); held = null; onChange(bar); render(); });
    ov.querySelector('#bdone')!.addEventListener('click', () => { ov.hidden = true; onDone(); });
  };
  render();
  ov.scrollTop = 0;
}
