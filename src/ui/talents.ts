// Talents screen: points to spend, the four tiers (locked until enough points are spent below), tap a talent to add
// a rank, Reset to get every point back (free). Changes save as you make them and apply from the next room.
import { iconSvg } from './icons';
import { type Profile, setTalents } from '../data/profile';
import { TALENTS, TIER_POINTS, FIRST_TALENT_LEVEL, canLearn, learn, spent, talentPoints, tierOpen } from '../data/talents';

export function openTalents(get: () => Profile, set: (p: Profile) => void, level: number, onDone: () => void) {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  const render = () => {
    const t = get().talents, total = talentPoints(level), left = total - spent(t);
    const tiers = TIER_POINTS.map((need, tier) => {
      const open = tierOpen(t, tier);
      const rows = TALENTS.filter(d => d.tier === tier).map(d => {
        const r = t[d.id] ?? 0, can = canLearn(t, d.id, level);
        return `<button class="trow${r ? ' has' : ''}${can || r === d.max ? '' : ' no'}" data-id="${d.id}"${can ? '' : ' aria-disabled="true"'}>
          <span class="tn">${d.name}</span><span class="tr">${r}/${d.max}</span>
          <small>${d.text(Math.max(1, r))}${r && r < d.max ? ` · next ${d.text(r + 1).replace(/^\D*/, '')}` : ''}</small></button>`;
      }).join('');
      return `<div class="tier${open ? '' : ' locked'}"><h3>${tier ? `Tier ${tier + 1}` : 'Tier 1'}${open ? '' : ` · ${need} points`}</h3>${rows}</div>`;
    }).join('');
    ov.innerHTML = `<div class="card tal"><h2>Talents</h2>
      <div class="tpts">${level < FIRST_TALENT_LEVEL ? `First point at level ${FIRST_TALENT_LEVEL}` : `<b>${left}</b> of ${total} points left`}</div>
      ${tiers}
      <div class="btns"><button class="btn main withico" id="tdone">${iconSvg('tick')}<span class="lbl">Done</span></button>
      ${spent(t) ? '<button class="btn alt small" id="treset">Reset</button>' : ''}</div></div>`;
    ov.hidden = false;
    ov.querySelectorAll<HTMLButtonElement>('.trow').forEach(el => el.addEventListener('click', () => {
      const p = get(), next = learn(p.talents, el.dataset.id as never, level);
      if (next !== p.talents) { set(setTalents(p, next)); render(); }
    }));
    ov.querySelector('#treset')?.addEventListener('click', () => { set(setTalents(get(), {})); render(); });
    ov.querySelector('#tdone')!.addEventListener('click', () => { ov.hidden = true; onDone(); });
  };
  render();
  ov.scrollTop = 0;
}
