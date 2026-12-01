// Character: you in the middle with your six gear slots around you, then your attributes and bag. Tap a bag item to
// compare it with what you wear, then Equip or Discard it; tap a worn slot to take its item off. Changes save as you make them.
import { addTopBack, banner } from './hud';
import { iconSvg, itemIcon, reagentIcon } from './icons';
import { REGEN_SLOW, createCombat } from '../engine/combat';
import { power } from '../engine/scaling';
import { ROOMS } from '../data/content';
import { combatMods, knownSpells } from '../data/talents';
import { drawDoll } from './sprites';

/** TEST: with the 3D view on, the paper doll is a turning 3D figure (src/ui/icons3d.ts). */
let dollIn3d: ((c: HTMLCanvasElement, gear: Equipped) => void) | null = null;
export const setDoll3d = (f: typeof dollIn3d) => { dollIn3d = f; };
import { ATTRS, ATTR_INFO, SLOTS, SLOT_INFO, attributes, emptyEquipped, gearAttrs, itemLevel, SETS, SET_IDS, setCounts, type Equipped } from '../data/items';
import { type Profile, equip, fromBank, toBank, unequip } from '../data/profile';
import { FUSE, breakDown, breaksInto, disenchant, fuse, fusesInto, isJunk, massDisenchant } from '../data/enchanting';
import { REAGENTS, REAGENT_IDS, enchantById, type ReagentId } from '../data/enchants';
import type { Attr, Item, Slot } from '../engine/types';

const esc = (v: unknown) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** An item's name in its rarity's colour. */
export const itemHtml = (i: Item) => `<span class="item r-${i.rarity}">${esc(i.name)}</span>`;

/** An item's attributes, short: "+2 Int +1 SP". */
export const statsLine = (i: Item) => ATTRS.filter(a => i.stats[a]).map(a => `+${i.stats[a]} ${ATTR_INFO[a].short}`).join(' ') + enchantTag(i);

/** " · ✦ +3 SP" for an enchanted item. */
export function enchantTag(i: Item) {
  const e = i.enchant ? enchantById(i.enchant) : undefined;
  return e ? ` <span class="ench">✦ +${e.points} ${ATTR_INFO[e.attr].short}</span>` : '';
}

/** "2 Faint Dust, 1 Lesser Essence". */
export const reagentText = (r: Partial<Record<ReagentId, number>>) =>
  REAGENT_IDS.filter(id => r[id]).map(id => `${r[id]} ${REAGENTS[id].name}`).join(', ');

/** Attribute changes if you wore this instead: "+1 SP −2 Int" (empty if identical). */
function diffLine(i: Item, worn: Item | null) {
  const parts = ATTRS.map(a => [a, (i.stats[a] ?? 0) - (worn?.stats[a] ?? 0)] as const).filter(([, d]) => d)
    .map(([a, d]) => `<b class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d)} ${ATTR_INFO[a].short}</b>`);
  return parts.length ? parts.join(' ') : 'same as worn';
}

/** "· Starward Regalia" after a set piece's stats. */
const setTag = (i: Item) => (i.set ? ` · <span class="set">${SETS[i.set].name}</span>` : '');

/** Each set you wear a piece of: pieces worn and its bonuses, lit when active. */
function setPanel(equipped: Equipped) {
  const counts = setCounts(equipped);
  return SET_IDS.filter(id => counts[id]).map(id => `<div class="setp"><b>${SETS[id].name} ${counts[id]}/${SLOTS.length}</b>${SETS[id].bonuses
    .map(b => `<div class="${counts[id]! >= b.pieces ? 'on' : ''}">(${b.pieces}) ${b.text}</div>`).join('')}</div>`).join('');
}

/** The Reagents tab: Dust and Essence you have, with counts. */
/** Reagents; tap one to fuse 5 into the next quality or break 1 into 5 of the one below. */
function reagentList(p: Profile, open: ReagentId | null) {
  const have = REAGENT_IDS.filter(id => p.reagents[id]);
  const actions = (id: ReagentId) => {
    const up = fusesInto(id), down = breaksInto(id);
    return `<div class="bactions">${up ? `<button class="btn main small" id="rfuse"${(p.reagents[id] ?? 0) < FUSE ? ' disabled' : ''}>Fuse ${FUSE} → 1</button>` : ''}${
      down ? `<button class="btn alt small" id="rbreak">Break 1 → ${FUSE}</button>` : ''}</div>`;
  };
  return have.length ? have.map(id => `<button class="irow reag${open === id ? ' held' : ''}" data-reag="${id}">${reagentIcon(id)}<span class="itx"><span class="item r-${REAGENTS[id].rarity}">${REAGENTS[id].name}</span>
    <small>${REAGENTS[id].kind === 'dust' ? 'Dust' : 'Essence'}</small></span><b class="rcount">${p.reagents[id]}</b></button>${open === id ? actions(id) : ''}`).join('')
    : '<p class="hint">Disenchant items to get Dust and Essence.</p>';
}

/** Slots down each side of the paper doll. */
const LEFT: Slot[] = ['head', 'shoulders', 'chest'];
const RIGHT: Slot[] = ['weapon', 'hands', 'feet'];


/** A list of items found, for end-of-room screens. */
export function lootHtml(items: Item[], title = 'Loot') {
  if (!items.length) return '';
  return `<div class="loot"><b>${title}</b>${items.map(i => `<div class="lrow">${itemIcon(i)}<span>${itemHtml(i)}<small>${statsLine(i)}</small></span></div>`).join('')}</div>`;
}

type Picked = { from: 'bag' | 'bank'; id: string } | { from: 'worn'; slot: Slot } | null;

export function openCharacter(get: () => Profile, set: (p: Profile) => void, level: number, onDone: () => void, note = '') {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let picked: Picked = null;
  /** Which tab shows below the attributes: the bag or the bank. */
  let tab: 'bag' | 'bank' | 'reagents' = 'bag';
  /** The reagent tapped in the Reagents tab. */
  let reag: ReagentId | null = null;

  const render = () => {
    const p = get();
    const mods = combatMods(p.equipped, p.talents, level);
    // What each attribute gives you, as real numbers (from a fight set up at your level with your gear and talents).
    const fight = createCombat(ROOMS[0], knownSpells(level, p.talents), 1, { party: level, room: 1, mods });
    // Healing and cast time are shown as what your gear adds, against wearing nothing.
    const bare = combatMods(emptyEquipped(), p.talents, level);
    const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
    const gives: Record<Attr, string> = {
      spr: `Regen ${(REGEN_SLOW * power(level) * mods.regen).toFixed(1)}/s`,
      int: `Max mana ${fmt(fight.maxMana)}`,
      sp: `Healing +${Math.round((mods.heal / bare.heal - 1) * 100)}%`,
      hst: `Cast time ${Math.round((1 - bare.haste / mods.haste) * 100) ? `−${Math.round((1 - bare.haste / mods.haste) * 100)}` : 0}%`,
      crt: `Crit chance ${(mods.crit * 100).toFixed(1).replace(/\.0$/, '')}%`,
    };
    const totals = attributes(p.equipped, level);
    const fromGear = gearAttrs(p.equipped);
    const pk = picked;
    const pickedItem = pk?.from === 'bag' ? p.bag.find(i => i.id === pk.id) ?? null : pk?.from === 'bank' ? p.bank.find(i => i.id === pk.id) ?? null : pk?.from === 'worn' ? p.equipped[pk.slot] : null;
    // Paper doll: you in the middle, three slots each side (as in WoW's character pane).
    const tile = (sl: Slot) => {
      const i = p.equipped[sl];
      const on = picked?.from === 'worn' && picked.slot === sl;
      const cmp = pickedItem && (picked?.from === 'bag' || picked?.from === 'bank') && pickedItem.slot === sl;
      return `<button class="dslot${on ? ' held' : ''}${cmp ? ' cmp' : ''}" data-slot="${sl}" aria-label="${SLOT_INFO[sl].label}">
        ${i ? itemIcon(i) : '<span class="icof empty"></span>'}<small>${SLOT_INFO[sl].label}</small></button>`;
    };
    const wornInfo = pickedItem && picked?.from === 'worn'
      ? `<div class="dinfo">${itemHtml(pickedItem)}<small>${statsLine(pickedItem)} · ilvl ${itemLevel(pickedItem)}${setTag(pickedItem)}</small>
        <button class="btn alt small" id="iunequip">Take off</button></div>` : '';
    // Bag and bank rows: tap one for Equip, Bank (or Take out) and Discard (red: it can't be undone).
    const list = (items: Item[], from: 'bag' | 'bank') => items.length ? items.map(i => {
      const on = picked?.from === from && picked.id === i.id;
      const cur = p.equipped[i.slot];
      return `<button class="irow${on ? ' held' : ''}" data-id="${esc(i.id)}" data-from="${from}">
        ${itemIcon(i)}<span class="itx"><span class="islot">${SLOT_INFO[i.slot].label}</span>${itemHtml(i)}
        <small>${statsLine(i)} · ilvl ${itemLevel(i)}${setTag(i)}${on ? `<br>${diffLine(i, cur)}` : ''}</small></span></button>
        ${on ? `<div class="bactions"><button class="btn main small" id="iequip">Equip</button>${from === 'bag'
          ? '<button class="btn alt small" id="ibank">Bank</button>' : '<button class="btn alt small" id="iunbank">Take out</button>'}<button class="btn danger small" id="idiscard">Disenchant</button></div>` : ''}`;
    }).join('') : '<p class="hint">Empty</p>';
    const junk = p.bag.filter(isJunk).length;
    const bag = list(p.bag, 'bag') + (junk ? `<button class="btn alt small mass" id="imass">Mass disenchant (${junk})</button>` : '');
    // Name and total on the first line; what it gives you, and the points from gear, on the second.
    const attrs = ATTRS.map(a => `<div class="attr"><b>${ATTR_INFO[a].name}</b><span class="n">${Math.round(totals[a])}</span>
      <small>${gives[a]}</small><span class="g${Math.round(fromGear[a]) ? '' : ' none'}">+${Math.round(fromGear[a])}</span></div>`).join('');
    ov.innerHTML = `<div class="card inv"><h2>Character</h2>
      <div class="doll"><div class="dcol">${LEFT.map(tile).join('')}</div>
        <canvas class="dfig" width="28" height="30"></canvas>
        <div class="dcol">${RIGHT.map(tile).join('')}</div></div>
      ${wornInfo}
      <h3>Attributes</h3>
      <div class="gear"><div class="attrs">${attrs}</div>${setPanel(p.equipped)}${note ? `<small>${note}</small>` : ''}</div>
      <div class="itabs" role="tablist"><button class="itab${tab === 'bag' ? ' on' : ''}" data-tab="bag" role="tab">Bag (${p.bag.length})</button><button class="itab${tab === 'bank' ? ' on' : ''}" data-tab="bank" role="tab">Bank (${p.bank.length})</button><button class="itab${tab === 'reagents' ? ' on' : ''}" data-tab="reagents" role="tab">Reagents</button></div>
      <div class="ilist">${tab === 'bag' ? bag : tab === 'bank' ? list(p.bank, 'bank') : reagentList(p, reag)}</div>
      <div class="btns"><button class="btn main withico" id="idone">${iconSvg('tick')}<span class="lbl">Done</span></button></div></div>`;
    ov.hidden = false;
    addTopBack('#idone');
    const dfig = ov.querySelector<HTMLCanvasElement>('.dfig')!;
    if (dollIn3d) dollIn3d(dfig, p.equipped);
    else drawDoll(dfig.getContext('2d')!, Object.fromEntries(SLOTS.map(sl => [sl, p.equipped[sl]?.rarity ?? null])));

    ov.querySelectorAll<HTMLButtonElement>('.itab').forEach(el => el.addEventListener('click', () => {
      tab = el.dataset.tab as typeof tab;
      if (picked && picked.from !== 'worn') picked = null;
      render();
    }));
    ov.querySelectorAll<HTMLButtonElement>('.dslot[data-slot]').forEach(el => el.addEventListener('click', () => {
      const s = el.dataset.slot as Slot;
      picked = picked?.from === 'worn' && picked.slot === s || !get().equipped[s] ? null : { from: 'worn', slot: s };
      render();
    }));
    ov.querySelectorAll<HTMLButtonElement>('.irow[data-reag]').forEach(el => el.addEventListener('click', () => {
      const id = el.dataset.reag as ReagentId;
      reag = reag === id ? null : id;
      render();
    }));
    ov.querySelectorAll<HTMLButtonElement>('.irow[data-id]').forEach(el => el.addEventListener('click', () => {
      const id = el.dataset.id!, from = el.dataset.from as 'bag' | 'bank';
      picked = picked?.from === from && picked.id === id ? null : { from, id };
      render();
    }));
    const on = (id: string, fn: () => void) => ov.querySelector(`#${id}`)?.addEventListener('click', fn);
    on('iequip', () => { if (picked && picked.from !== 'worn') set(equip(get(), picked.id)); picked = null; render(); });
    on('ibank', () => { if (picked?.from === 'bag') set(toBank(get(), picked.id)); picked = null; render(); });
    on('iunbank', () => { if (picked?.from === 'bank') set(fromBank(get(), picked.id)); picked = null; render(); });
    on('idiscard', () => {
      if (picked && picked.from !== 'worn') {
        const id = picked.id, item = [...get().bag, ...get().bank].find(i => i.id === id);
        const r = disenchant(get(), id);
        set(r.profile);
        // A toast listing each reagent made, with its icon.
        const rows = REAGENT_IDS.filter(id => r.got[id]).map(id =>
          `<div class="derow">${reagentIcon(id)}<b>${r.got[id]}×</b><span>${esc(REAGENTS[id].name)}</span></div>`).join('');
        banner(`<div class="detoast"><small>Disenchanted ${esc(item?.name ?? '')}</small>${rows}</div>`, 3200);
      }
      picked = null; render();
    });
    // Mass disenchant: every grey and white in the bag, after a check.
    const toast = (title: string, got: Partial<Record<ReagentId, number>>) => banner(`<div class="detoast"><small>${esc(title)}</small>${REAGENT_IDS.filter(id => got[id])
      .map(id => `<div class="derow">${reagentIcon(id)}<b>${got[id]}×</b><span>${esc(REAGENTS[id].name)}</span></div>`).join('')}</div>`, 3200);
    on('imass', () => {
      const n = get().bag.filter(isJunk).length;
      ov.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-modal="true"><div class="mbox"><h3>Disenchant ${n} item${n === 1 ? '' : 's'}?</h3>
        <p>Every grey and white item in your bag.</p>
        <div class="mbtns"><button class="btn danger" id="myes">Yes</button><button class="btn main" id="mno">No</button></div></div></div>`);
      ov.querySelector('#myes')!.addEventListener('click', () => {
        const r = massDisenchant(get());
        set(r.profile);
        toast(`Disenchanted ${r.count} item${r.count === 1 ? '' : 's'}`, r.got);
        picked = null; render();
      });
      ov.querySelector('#mno')!.addEventListener('click', () => ov.querySelector('.modal')?.remove());
    });
    // Fuse or break the tapped reagent, with a toast of what you got.
    const convert = (fn: typeof fuse, to: ReagentId | null, n: number) => {
      if (!reag || !to) return;
      const after = fn(get(), reag);
      if (after === get()) return;
      set(after);
      banner(`<div class="detoast"><small>${fn === fuse ? 'Fused' : 'Broke down'}</small><div class="derow">${reagentIcon(to)}<b>${n}×</b><span>${esc(REAGENTS[to].name)}</span></div></div>`);
      if (!get().reagents[reag]) reag = null;
      render();
    };
    on('rfuse', () => reag && convert(fuse, fusesInto(reag), 1));
    on('rbreak', () => reag && convert(breakDown, breaksInto(reag), FUSE));
    on('iunequip', () => { if (picked?.from === 'worn') set(unequip(get(), picked.slot)); picked = null; render(); });
    on('idone', () => { ov.hidden = true; onDone(); });
  };
  render();
  ov.scrollTop = 0;
}
