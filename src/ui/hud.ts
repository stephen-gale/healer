// The DOM around the scene: party frames, cast and mana bars, spell bar and the overlay screens.
import { SPELLS } from '../data/content';
import type { Hotbar, Slot } from '../data/hotbar';
import { iconFor, iconSvg, spellIcon } from './icons';
import { ROMAN, nextRank, rankAt, ranksLearned, spellAt } from '../engine/ranks';
import { MAX_LEVEL, levelFromXp } from '../data/levels';
import { aggroTarget, castTime, hotRemaining, isFocused, spellNow } from '../engine/combat';
import type { CombatState, CombatStats, SpellId } from '../engine/types';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const esc = (v: unknown) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function buildFrames(s: CombatState, onTap: (i: number) => void) {
  const root = $('#frames');
  root.innerHTML = s.party.map((m, i) => `<div class="fr" data-i="${i}" tabindex="0" role="button" aria-label="Target ${esc(m.def.name)}">
    <div class="nm" style="color:${m.def.colour}">${esc(m.def.name)}<small>${esc(m.def.role)}</small><small class="af"></small></div>
    <div class="hp"><div class="f"></div><div class="rn"></div><div class="ab"></div><span class="hot"></span><span class="deb" title="Frayed Soul: can't be warded"></span><span class="dbt"></span><span class="tx"></span></div></div>`).join('');
  root.querySelectorAll<HTMLElement>('.fr').forEach(el => {
    const i = Number(el.dataset.i);
    el.addEventListener('pointerdown', () => onTap(i));
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(i); } });
  });
}

/** The spell bar: your eight hotbar slots, each one rank of one spell (set up in the Spellbook). */
export function buildSpells(s: CombatState, bar: Hotbar, onPick: (slot: Slot) => void) {
  const root = $('#spells');
  const usable = (slot: Slot | null): slot is Slot => !!slot && s.known.includes(slot.spell) && slot.rank <= rankAt(slot.spell, s.level);
  root.innerHTML = bar.map((slot, i) => {
    if (!usable(slot)) return `<button class="sp empty" disabled data-i="${i}"><small>Empty</small></button>`;
    const sp = SPELLS[slot.spell], r = spellNow(s, slot.spell, slot.rank);
    return `<button class="sp" data-i="${i}" data-k="${slot.spell}" data-rank="${slot.rank}" aria-label="${sp.name} rank ${slot.rank}"><div class="cd"></div>
      ${spellIcon(slot.spell, slot.rank)}<span class="sptx"><b>${sp.short ?? sp.name}</b><small class="cost">${r.cost} mana</small></span></button>`;
  }).join('');
  root.querySelectorAll<HTMLButtonElement>('.sp:not(.empty)').forEach(b => b.addEventListener('pointerdown', () =>
    onPick({ spell: b.dataset.k as SpellId, rank: Number(b.dataset.rank) })));
}

/** A brief banner at the top of the screen (e.g. an achievement earned). */
export function banner(html: string, ms = 2500) {
  const t = document.createElement('div');
  t.className = 'banner'; t.innerHTML = html;
  t.style.animationDuration = `${ms}ms`;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

export function floatText(i: number, text: string, colour: string, big = false) {
  const fr = document.querySelectorAll('.fr')[i];
  if (!fr) return;
  const d = document.createElement('div');
  d.className = big ? 'ft crit' : 'ft'; d.textContent = text; d.style.color = colour;
  d.style.left = `${110 + Math.random() * 120}px`; d.style.top = '6px';
  fr.appendChild(d);
  setTimeout(() => d.remove(), 900);
}

/** Redraw the HUD. `tip` is shown in the line above the spell bar (empty hides it); `warn` styles it as a warning. */
export function updateHud(s: CombatState, target: number, tip: string, warn: boolean) {
  const frames = document.querySelectorAll<HTMLElement>('.fr');
  const aggro = aggroTarget(s);
  s.party.forEach((m, i) => {
    const el = frames[i];
    if (!el) return;
    el.classList.toggle('aggro', i === aggro && i !== 0 && m.hp > 0);
    const pct = (m.hp / m.def.maxHp) * 100;
    const ab = Math.min((m.absorb / m.def.maxHp) * 100, 100 - pct);
    const f = $('.f', el);
    f.style.width = `${pct}%`;
    f.style.background = pct > 50 ? 'linear-gradient(#5fd07a,#2f8a45)' : pct > 25 ? 'linear-gradient(#e2c34a,#a78a1d)' : 'linear-gradient(#ea6060,#a32a2a)';
    const a = $('.ab', el);
    a.style.left = `${pct}%`;
    a.style.width = `${m.absorb > 0 ? Math.max(ab, 2) : 0}%`;
    $('.tx', el).textContent = m.hp > 0 ? `${Math.ceil(m.hp)} / ${m.def.maxHp}` : 'DEAD';
    $('.hot', el).textContent = m.hot ? `❋ ${Math.ceil(hotRemaining(m))}` : '';
    $('.hp', el).classList.toggle('renewing', !!m.hot && m.hp > 0);
    $('.deb', el).textContent = m.weakenedSoul > 0 ? `⊘ ${Math.ceil(m.weakenedSoul)}` : '';
    // A disease or magic effect shows by name in its colour (in place of the role) and tints the frame.
    const d = m.hp > 0 ? m.debuffs[0] : undefined;
    $('.af', el).textContent = d ? d.name : '';
    // Its seconds left sit on the bar, on a chip in its colour.
    $('.dbt', el).textContent = d ? `${d.kind === 'disease' ? '☣' : '✦'} ${Math.ceil(d.left)}` : '';
    el.classList.toggle('disease', !!d && d.kind === 'disease');
    el.classList.toggle('magic', !!d && d.kind === 'magic');
    el.classList.toggle('dead', m.hp <= 0);
    el.classList.toggle('low', m.hp > 0 && pct < 30);
    el.classList.toggle('target', target === i);
    el.classList.toggle('casting', !!s.cast && s.cast.target === i);
  });

  const left = s.enemies.reduce((t, e) => t + e.hp, 0), max = s.enemies.reduce((t, e) => t + e.maxHp, 0);
  $('#enemyBar i').style.width = `${(left / max) * 100}%`;

  const caster = s.enemies.find(e => e.casting);
  const bc = $('#bossCast');
  if (caster?.casting && caster.def.big && !s.outcome) {
    bc.style.display = 'block';
    $('span', bc).textContent = caster.def.big.name;
    $('b', bc).style.width = `${(caster.casting.elapsed / caster.def.big.cast) * 100}%`;
  } else bc.style.display = 'none';

  const tipEl = $('#tip');
  tipEl.hidden = !tip;
  if (tipEl.textContent !== tip) tipEl.textContent = tip;
  tipEl.classList.toggle('warn', warn);

  const ci = $('#castbar i'), cs = $('#castbar span');
  if (s.cast) {
    const sp = SPELLS[s.cast.spell];
    ci.style.width = `${(s.cast.elapsed / castTime(s, s.cast.spell)) * 100}%`;
    cs.textContent = `${sp.name} → ${s.party[s.cast.target].def.name}`;
  } else { ci.style.width = '0'; cs.textContent = ''; }

  $('#mana i').style.width = `${(s.mana / s.maxMana) * 100}%`;
  const focus = isFocused(s) && s.mana < s.maxMana;
  $('#mana span').textContent = `${Math.floor(s.mana)} / ${s.maxMana}${focus ? ' · fast regen' : ''}`;
  $('#mana').classList.toggle('focus', focus);

  document.querySelectorAll<HTMLButtonElement>('.sp:not(.empty)').forEach(b => {
    const k = b.dataset.k as SpellId, sp = SPELLS[k];
    b.classList.toggle('oom', s.mana < spellNow(s, k, Number(b.dataset.rank)).cost);
    // Set bonus: glow spells with a cast time while the next cast is instant.
    b.classList.toggle('inst', (s.instant && SPELLS[k].cast > 0) || (!!s.empowered && !SPELLS[k].empowers));
    // A spell's sweep shows its cooldown, or the debuff that blocks it on your current target.
    const cd = $('.cd', b);
    const left = sp.lockout ? (s.party[target]?.weakenedSoul ?? 0) : (s.cooldowns[k] ?? 0);
    const total = sp.lockout?.seconds ?? sp.cooldown ?? 0;
    if (total && left > 0) { cd.style.display = 'block'; cd.style.transform = `scaleY(${left / total})`; }
    else cd.style.display = 'none';
  });
}

/** Your level with a bar towards the next one. `gained` = XP just earned; `from` = total XP before it (for level ups). */
export function levelHtml(totalXp: number, gained?: number, from?: number) {
  const l = levelFromXp(totalXp);
  const before = from === undefined ? l.level : levelFromXp(from).level;
  const learned = ranksLearned(before, l.level);
  const coming = nextRank(l.level);
  return `${l.level > before ? `<div class="levelup">Level up! You reached level ${l.level}</div>` : ''}
    ${learned.map(({ spell, rank, level }) => {
      const sp = SPELLS[spell];
      return rank === 1
        ? `<div class="newspell"><b>New spell: ${sp.name}</b><p>${sp.learnText}</p></div>`
        : `<div class="newspell"><b>${sp.name} Rank ${ROMAN[rank]}</b><p>${rankText(spell, level)}</p></div>`;
    }).join('')}
    <div class="lvl"><div class="lvtop"><b>Level ${l.level}</b>${gained !== undefined ? `<span>+${gained} XP</span>` : ''}</div>
    <div class="lvbar"><i style="width:${(l.progress * 100).toFixed(1)}%"></i></div>
    <small>${l.level >= MAX_LEVEL ? 'Maximum level' : `${l.into} / ${l.needed} XP to level ${l.level + 1}`}</small>
    ${from === undefined && coming ? `<small class="next">Next: ${SPELLS[coming.spell].name}${coming.rank > 1 ? ` Rank ${ROMAN[coming.rank]}` : ''} at level ${coming.level}</small>` : ''}</div>`;
}

/** "Heals 392 (was 280) for 154 mana (was 110)." */
function rankText(spell: SpellId, level: number) {
  const now = spellAt(spell, level), was = spellAt(spell, level - 1);
  const what = now.heal ? `Heals ${now.heal} (was ${was.heal})` : now.hot ? `Heals ${now.hot} over time (was ${was.hot})` : `Absorbs ${now.absorb} (was ${was.absorb})`;
  return `${what} for ${now.cost} mana (was ${was.cost}).`;
}

export function statsHtml(st: CombatStats) {
  const total = st.healing + st.overhealing;
  const oh = total ? Math.round((st.overhealing / total) * 100) : 0;
  const rows: [string, string][] = [
    ['Healing done', String(Math.round(st.healing))], ['Overhealing', `${oh}%`],
    ['Damage absorbed', String(Math.round(st.absorbed))], ['Mana spent', String(Math.round(st.manaSpent))], ['Time', `${Math.round(st.time)}s`],
  ];
  return `<div class="stats">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>`;
}

export interface MenuButton { id: string; label: string; onGo: () => void; kind?: 'main' | 'alt' | 'menu' | 'tile'; sub?: string; icon?: string;
  /** Put it at the top of the screen, away from the spell bar (for leaving, so a stray spell tap can't hit it). */
  top?: boolean;
  /** A red dot: something new behind it. */
  dot?: boolean }

/** Show a screen over the game: some content and a column of buttons. A button's onGo runs after the screen closes. */
/** A back arrow at the top left of the open page (it stays in view as the page scrolls) that presses the page's own
 * Back or Done button. */
export function addTopBack(closeSel: string) {
  const ov = $('#ov'), card = ov.querySelector('.card'), close = ov.querySelector<HTMLButtonElement>(closeSel);
  if (!card || !close) return;
  card.insertAdjacentHTML('afterbegin', `<button class="topback" aria-label="Back">${iconSvg('back')}</button>`);
  card.querySelector('.topback')!.addEventListener('click', () => close.click());
}

/** Milliseconds a new screen ignores taps for. */
const TAP_GUARD = 500;

/** Screens that appear by themselves (a fight ending) set `guard`, so a tap meant for a spell can't press a button. */
export function menu(html: string, buttons: MenuButton[], cls = '', guard = false) {
  const ov = $('#ov');
  const html_ = (b: MenuButton) =>
    `<button class="btn ${b.kind ?? 'main'} withico" id="${b.id}">${iconSvg(b.icon ?? iconFor(b.id, b.label))}<span class="lbl">${esc(b.label)}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</span></button>`;
  // Tiles: an icon with its label underneath, in a grid below the other buttons.
  const tile = (b: MenuButton) => `<button class="tile" id="${b.id}">${b.dot ? '<i class="dot" aria-label="New"></i>' : ''}${iconSvg(b.icon ?? iconFor(b.id, b.label))}<span>${esc(b.label)}</span></button>`;
  const top = buttons.filter(b => b.top), tiles = buttons.filter(b => b.kind === 'tile'), rest = buttons.filter(b => !b.top && b.kind !== 'tile');
  ov.innerHTML = `<div class="card ${cls}">${top.length ? `<div class="btns topbtns">${top.map(html_).join('')}</div>` : ''}${html}<div class="btns">${rest.map(html_).join('')}</div>${
    tiles.length ? `<div class="tiles">${tiles.map(tile).join('')}</div>` : ''}</div>`;
  ov.hidden = false;
  ov.scrollTop = 0;
  const shown = guard ? performance.now() : -Infinity;
  buttons.forEach(b => {
    const el = $<HTMLButtonElement>(`#${b.id}`, ov);
    if (b === rest[0]) el.focus({ preventScroll: true });
    const go = () => {
      if (performance.now() - shown < TAP_GUARD) return;
      el.removeEventListener('click', go);
      ov.hidden = true; b.onGo();
    };
    el.addEventListener('click', go);
  });
  if (buttons.some(b => b.id === 'back')) addTopBack('#back');
}

/** A screen with a main button and optionally a second, quieter one. */
export function overlay(html: string, button: string, onGo: () => void, alt?: { label: string; onGo: () => void }, guard = false) {
  menu(html, [{ id: 'go', label: button, onGo }, ...(alt ? [{ id: 'alt', label: alt.label, onGo: alt.onGo, kind: 'alt' as const }] : [])], '', guard);
}

export const overlayOpen = () => !$('#ov').hidden;
