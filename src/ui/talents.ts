// Talents screen, laid out like a WoW talent tree: a row per tier (opening at 0, 5, 10 and 15 points spent), talents
// as square icons with their rank on them, arrows where one talent needs another maxed. Tap a talent to see what it
// does and Learn a rank. Reset gets every point back (free). Changes save at once and apply from the next room.
import { addTopBack } from './hud';
import { iconSvg } from './icons';
import { type Profile, setTalents } from '../data/profile';
import { TALENTS, TIER_POINTS, FIRST_TALENT_LEVEL, canLearn, learn, spent, talentById, talentPoints, tierOpen, whyNot, type TalentId } from '../data/talents';

export function openTalents(get: () => Profile, set: (p: Profile) => void, level: number, onDone: () => void) {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let picked: TalentId = TALENTS[0].id;
  const render = () => {
    const t = get().talents, total = talentPoints(level), left = total - spent(t);
    const node = (id: TalentId) => {
      const d = talentById(id)!, r = t[id] ?? 0;
      const state = r >= d.max ? 'max' : canLearn(t, id, level) ? 'can' : r ? 'part' : 'no';
      return `<button class="tnode ${state}${picked === id ? ' picked' : ''}" data-id="${id}" style="grid-row:${d.tier + 1};grid-column:${d.col + 2}" aria-label="${d.name} ${r} of ${d.max}">
        ${iconSvg(d.icon)}<i>${r}/${d.max}</i></button>`;
    };
    // Arrows from a talent down to the one that needs it.
    const arrows = TALENTS.filter(d => d.req).map(d => {
      const from = talentById(d.req!)!, met = (t[d.req!] ?? 0) >= from.max;
      return `<span class="tarrow${met ? ' met' : ''}" style="grid-column:${d.col + 2};grid-row:${from.tier + 1} / ${d.tier + 2}"></span>`;
    }).join('');
    const labels = TIER_POINTS.map((need, tier) =>
      `<span class="tlabel${tierOpen(t, tier) ? ' open' : ''}" style="grid-row:${tier + 1}">${need}</span>`).join('');
    const d = talentById(picked)!, r = t[picked] ?? 0, why = whyNot(t, picked, level);
    ov.innerHTML = `<div class="card tal"><h2>Talents</h2>
      <div class="tpts">${level < FIRST_TALENT_LEVEL ? `First point at level ${FIRST_TALENT_LEVEL}` : `<b>${left}</b> of ${total} points left`}</div>
      <div class="ttree">${labels}${arrows}${TALENTS.map(x => node(x.id)).join('')}</div>
      <div class="tinfo"><b>${d.name}</b> <span class="tr">${r}/${d.max}</span>
        <small>${r ? d.text(r) : `Rank 1: ${d.text(1)}`}${r && r < d.max ? `<br>Next: ${d.text(r + 1)}` : ''}</small>
        <button class="btn main small" id="tlearn"${why ? ' disabled' : ''}>${why || 'Learn'}</button></div>
      <div class="btns"><button class="btn main withico" id="tdone">${iconSvg('tick')}<span class="lbl">Done</span></button>
      ${spent(t) ? '<button class="btn alt small" id="treset">Reset</button>' : ''}</div></div>`;
    ov.hidden = false;
    addTopBack('#tdone');
    ov.querySelectorAll<HTMLButtonElement>('.tnode').forEach(el => el.addEventListener('click', () => { picked = el.dataset.id as TalentId; render(); }));
    ov.querySelector('#tlearn')!.addEventListener('click', () => {
      const p = get(), next = learn(p.talents, picked, level);
      if (next !== p.talents) { set(setTalents(p, next)); render(); }
    });
    ov.querySelector('#treset')?.addEventListener('click', () => { set(setTalents(get(), {})); render(); });
    ov.querySelector('#tdone')!.addEventListener('click', () => { ov.hidden = true; onDone(); });
  };
  render();
  ov.scrollTop = 0;
}
