// Enchanting page: your skill, your reagents, and the enchants you know. Tap an enchant to pick which item to put it
// on (what you wear in that slot, or a matching item in the bag or bank). The next enchants to unlock show at the end.
import { ATTR_INFO, SLOT_INFO } from '../data/items';
import { MAX_ENCHANTING, applyEnchant, canAfford, enchantTargets, enchantsKnown, nextEnchants } from '../data/enchanting';
import { ENCHANTS, REAGENTS, REAGENT_IDS, type EnchantDef } from '../data/enchants';
import type { Profile } from '../data/profile';
import { addTopBack, banner, esc } from './hud';
import { iconSvg, itemIcon, reagentIcon } from './icons';
import { itemHtml } from './character';

const cost = (p: Profile, e: EnchantDef) => REAGENT_IDS.filter(id => e.cost[id]).map(id =>
  `<span class="rc${(p.reagents[id] ?? 0) >= e.cost[id]! ? '' : ' short'}">${reagentIcon(id)}${p.reagents[id] ?? 0}/${e.cost[id]}</span>`).join('');

export function openEnchanting(get: () => Profile, set: (p: Profile) => void, onDone: () => void) {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let open: string | null = null;
  const render = () => {
    const p = get(), known = enchantsKnown(p.enchanting), nxt = nextEnchants(p.enchanting);
    const have = REAGENT_IDS.filter(id => p.reagents[id]);
    const rows = [...known].reverse().map(e => {
      const can = canAfford(p, e), targets = open === e.id ? enchantTargets(p, e) : [];
      return `<button class="erow${can ? '' : ' no'}${open === e.id ? ' held' : ''}" data-e="${e.id}">
        <span class="en"><b>${esc(e.name)}</b><small>+${e.points} ${ATTR_INFO[e.attr].name}</small></span><span class="ecost">${cost(p, e)}</span></button>
        ${open === e.id ? `<div class="etargets">${!can ? '<p class="hint">Not enough reagents.</p>' : targets.length
          ? targets.map(i => `<button class="etarget" data-i="${esc(i.id)}">${itemIcon(i)}<span>${itemHtml(i)}<small>${i === p.equipped[e.slot] ? 'Worn' : 'In your bag or bank'}${i.enchant ? ' · replaces its enchant' : ''}</small></span></button>`).join('')
          : `<p class="hint">No ${SLOT_INFO[e.slot].label.toLowerCase()} to enchant.</p>`}</div>` : ''}`;
    }).join('');
    ov.innerHTML = `<div class="card ench"><h2>Enchanting</h2>
      <div class="lvl eskill"><div class="lvtop"><b>Level ${p.enchanting}</b><span>of ${MAX_ENCHANTING}</span></div>
        <div class="lvbar"><i style="width:${(p.enchanting / MAX_ENCHANTING) * 100}%"></i></div>
        <small>Disenchant or enchant to level up${nxt ? ` · new at ${nxt.level}` : ''}</small></div>
      <div class="ereag">${have.length ? have.map(id => `<span title="${REAGENTS[id].name}">${reagentIcon(id)}<b>${p.reagents[id]}</b></span>`).join('') : '<small>No reagents yet: disenchant items from your bag.</small>'}</div>
      <div class="elist">${rows}</div>
      ${nxt ? `<div class="enext"><small>At Enchanting ${nxt.level}</small>${nxt.enchants.map(e => `<div>${esc(e.name)} · +${e.points} ${ATTR_INFO[e.attr].short}</div>`).join('')}</div>` : ''}
      <div class="btns"><button class="btn main withico" id="edone">${iconSvg('tick')}<span class="lbl">Done</span></button></div></div>`;
    ov.hidden = false;
    addTopBack('#edone');
    ov.querySelectorAll<HTMLButtonElement>('.erow').forEach(el => el.addEventListener('click', () => { open = open === el.dataset.e ? null : el.dataset.e!; render(); }));
    ov.querySelectorAll<HTMLButtonElement>('.etarget').forEach(el => el.addEventListener('click', () => {
      const e = ENCHANTS.find(x => x.id === open)!, before = get();
      const after = applyEnchant(before, e.id, el.dataset.i!);
      if (after !== before) { set(after); banner(`${iconSvg('enchant')}<span><small>Enchanted</small>${esc(e.name)}</span>`); }
      open = null; render();
    }));
    ov.querySelector('#edone')!.addEventListener('click', () => { ov.hidden = true; onDone(); });
  };
  render();
  ov.scrollTop = 0;
}
