// Inventory: what you're wearing in each slot and everything in your bag. Tap a bag item to compare it with what you
// wear, then Equip or Discard it; tap a worn item to take it off. Changes save as you make them.
import { iconSvg } from './icons';
import { SLOTS, SLOT_INFO, gearFeel, healPower, itemRating } from '../data/items';
import { type Profile, discard, equip, unequip } from '../data/profile';
import type { Item, Slot } from '../engine/types';

const esc = (v: unknown) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** An item's name in its rarity's colour. */
export const itemHtml = (i: Item) => `<span class="item r-${i.rarity}">${esc(i.name)}</span>`;

/** A list of items found, for end-of-room screens. */
export function lootHtml(items: Item[], title = 'Loot') {
  if (!items.length) return '';
  return `<div class="loot"><b>${title}</b>${items.map(i => `<div>${itemHtml(i)} <small>${SLOT_INFO[i.slot].label} · item level ${i.level}</small></div>`).join('')}</div>`;
}

type Picked = { from: 'bag'; id: string } | { from: 'worn'; slot: Slot } | null;

export function openInventory(get: () => Profile, set: (p: Profile) => void, level: number, onDone: () => void, note = '') {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let picked: Picked = null;

  const render = () => {
    const p = get();
    const hp = healPower(p.equipped, level);
    const pk = picked;
    const pickedItem = pk?.from === 'bag' ? p.bag.find(i => i.id === pk.id) ?? null : pk?.from === 'worn' ? p.equipped[pk.slot] : null;
    const worn = SLOTS.map(s => {
      const i = p.equipped[s];
      const on = picked?.from === 'worn' && picked.slot === s;
      return `<button class="irow${on ? ' held' : ''}${i ? '' : ' empty'}" data-slot="${s}">
        <span class="islot">${SLOT_INFO[s].label}</span>
        ${i ? `${itemHtml(i)}<small>Item level ${i.level} · +${itemRating(i)} healing</small>` : '<small>Empty</small>'}</button>`;
    }).join('');
    const bag = p.bag.length ? p.bag.map(i => {
      const on = picked?.from === 'bag' && picked.id === i.id;
      const cur = p.equipped[i.slot];
      const diff = itemRating(i) - (cur ? itemRating(cur) : 0);
      return `<button class="irow${on ? ' held' : ''}" data-id="${esc(i.id)}">
        <span class="islot">${SLOT_INFO[i.slot].label}</span>${itemHtml(i)}
        <small>Item level ${i.level} · +${itemRating(i)} healing · <b class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${diff > 0 ? `+${diff}` : diff} vs worn</b></small></button>`;
    }).join('') : '<p class="hint">Your bag is empty. Bosses always drop an item; other enemies sometimes do.</p>';
    let actions = '';
    if (pickedItem && picked?.from === 'bag') actions = `<button class="btn main small" id="iequip">Equip</button><button class="btn alt small" id="idiscard">Discard</button>`;
    if (pickedItem && picked?.from === 'worn') actions = `<button class="btn alt small" id="iunequip">Take off</button>`;
    ov.innerHTML = `<div class="card inv"><h2>Inventory</h2>
      <div class="gear"><b>Healing power ${Math.round(hp * 100)}%</b><span>Dungeons of your level will feel <b>${gearFeel(hp).toLowerCase()}</b>.</span>
      <small>100% is a full set of green (uncommon) gear of your level.${note ? ` ${note}` : ''}</small></div>
      <h3>Wearing</h3><div class="ilist">${worn}</div>
      <div class="bactions">${actions}</div>
      <h3>Bag (${p.bag.length})</h3><div class="ilist">${bag}</div>
      <div class="btns"><button class="btn main withico" id="idone">${iconSvg('tick')}<span class="lbl">Done</span></button></div></div>`;
    ov.hidden = false;

    ov.querySelectorAll<HTMLButtonElement>('.irow[data-slot]').forEach(el => el.addEventListener('click', () => {
      const s = el.dataset.slot as Slot;
      picked = picked?.from === 'worn' && picked.slot === s || !get().equipped[s] ? null : { from: 'worn', slot: s };
      render();
    }));
    ov.querySelectorAll<HTMLButtonElement>('.irow[data-id]').forEach(el => el.addEventListener('click', () => {
      const id = el.dataset.id!;
      picked = picked?.from === 'bag' && picked.id === id ? null : { from: 'bag', id };
      render();
    }));
    const on = (id: string, fn: () => void) => ov.querySelector(`#${id}`)?.addEventListener('click', fn);
    on('iequip', () => { if (picked?.from === 'bag') set(equip(get(), picked.id)); picked = null; render(); });
    on('idiscard', () => { if (picked?.from === 'bag') set(discard(get(), picked.id)); picked = null; render(); });
    on('iunequip', () => { if (picked?.from === 'worn') set(unequip(get(), picked.slot)); picked = null; render(); });
    on('idone', () => { ov.hidden = true; onDone(); });
  };
  render();
  ov.scrollTop = 0;
}
