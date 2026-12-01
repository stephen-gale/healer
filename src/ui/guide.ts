// Guide: a mini Wowhead. Every dungeon with its rooms, enemies (health, attacks, abilities, XP) and drops with their
// chances, all at the dungeon's own level. Numbers come straight from the content and the loot rules, so it stays true.
import { DUNGEONS } from '../data/content';
import { SETS, SLOTS, SLOT_INFO, UNIQUES, ilvlFor, itemLevel, setForDungeon, uniqueItem } from '../data/items';
import { statsLine } from './character';
import { EPIC_CHANCE, MOB_DROP_CHANCE, MOB_ODDS } from '../engine/loot';
import { power, scaleRoom } from '../engine/scaling';
import type { DungeonDef, EnemyDef, RoomDef } from '../engine/types';
import { DUNGEON_ICON, enemyPortrait, iconSvg, itemIcon } from './icons';
import { ENEMY_SPRITES, drawSprite } from './sprites';
import { esc, menu } from './hud';

const pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0).replace(/\.0$/, '')}%`;
const rng = ([a, b]: readonly [number, number]) => (a === b ? `${a}` : `${a}–${b}`);
const KIND = { disease: 'Disease', magic: 'Magic' } as const;

/** The list of dungeons you've met enemies in (the Guide only shows what you've found). */
export function guide(onBack: () => void, level: number, seen: Set<string>) {
  const found = DUNGEONS.filter(d => d.rooms.some(r => r.enemies.some(e => seen.has(e.kind))));
  menu(`<h2>Guide</h2>${found.length < DUNGEONS.length ? `<p class="gsub">${found.length} of ${DUNGEONS.length} dungeons found</p>` : ''}`, [
    ...found.map(d => ({
      id: `dg-${d.id}`, label: d.name,
      sub: `${d.endgame ? `Level ${d.minLevel} · end game` : `Levels ${d.minLevel}–${d.maxLevel}`}`,
      onGo: () => dungeonPage(d, () => guide(onBack, level, seen), seen), kind: 'menu' as const,
    })),
    { id: 'back', label: 'Back', onGo: onBack, kind: 'alt' },
  ], 'select guide');
}

function moves(e: EnemyDef): string {
  const out = [`<li><b>Attack</b> ${rng(e.hit)} every ${e.every}s <i>tank</i></li>`];
  if (e.big) out.push(`<li><b>${esc(e.big.name)}</b> ${e.big.damage} after a ${e.big.cast}s wind-up, every ${e.big.every}s <i>tank</i></li>`);
  if (e.bolt) out.push(`<li><b>${esc(e.bolt.name)}</b> ${rng(e.bolt.damage)} every ${e.bolt.every}s <i>random</i></li>`);
  if (e.afflict) {
    const a = e.afflict;
    out.push(`<li class="${a.kind}"><b>${esc(a.name)}</b> ${KIND[a.kind]}: ${Math.round(a.perTick)}/s for ${a.seconds}s, every ${a.every}s <i>anyone</i></li>`);
  }
  return `<ul class="mv">${out.join('')}</ul>`;
}

/** Enemies in a room you've met, alike ones grouped ("×3"). */
function enemies(room: RoomDef, seen: Set<string>) {
  const groups: { e: EnemyDef; n: number }[] = [];
  for (const e of room.enemies.filter(x => seen.has(x.kind))) {
    const key = JSON.stringify({ ...e, every: 0, bolt: e.bolt && { ...e.bolt, first: 0 }, big: e.big && { ...e.big, first: 0 } });
    const g = groups.find(x => JSON.stringify({ ...x.e, every: 0, bolt: x.e.bolt && { ...x.e.bolt, first: 0 }, big: x.e.big && { ...x.e.big, first: 0 } }) === key);
    if (g) g.n++; else groups.push({ e, n: 1 });
  }
  return groups.map(({ e, n }) => `<div class="gmob"><canvas class="gspr" data-kind="${e.kind}" width="40" height="40"></canvas>
    <div><b>${esc(e.name)}${n > 1 ? ` ×${n}` : ''}</b><small>${e.hp} health · ${e.xp} XP</small>${moves(e)}</div></div>`).join('');
}

function drops(d: DungeonDef, room: RoomDef): string {
  const [lo, hi] = [d.minLevel, d.maxLevel];
  if (!room.boss) {
    const names = ['Grey', 'White', 'Green', 'Blue'];
    return `<div class="gdrop"><b>Drops</b> ${pct(MOB_DROP_CHANCE)} a kill: ${names.map((n, k) => `<span class="r-${['poor', 'common', 'uncommon', 'rare'][k]}">${n} ${pct(MOB_DROP_CHANCE * MOB_ODDS[k])}</span>`).join(' · ')}</div>`;
  }
  const rows: string[] = [];
  const greyWhite = `<div class="gitem">${itemIcon({ slot: 'feet', rarity: 'common' })}<span><b class="r-common">A grey or white</b><small>Any slot · ilvl ${rng([ilvlFor('poor', lo), ilvlFor('common', hi)])}</small></span><em>100%</em></div>`;
  if (room.sub) {
    rows.push(`<div class="gitem">${itemIcon({ slot: 'hands', rarity: 'rare' })}<span><b class="r-rare">A random blue</b><small>Any slot · ilvl ${rng([ilvlFor('rare', lo), ilvlFor('rare', hi)])}</small></span><em>100%</em></div>`, greyWhite);
    return `<div class="gdrop"><b>Drops</b> a blue and a grey or white</div>${rows.join('')}`;
  }
  if (room.epic) {
    const u = uniqueItem(room.epic, hi, 'g');
    rows.push(`<div class="gitem">${itemIcon(u)}<span><b class="r-${u.rarity}">${esc(UNIQUES[room.epic].name)}</b><small>${SLOT_INFO[u.slot].label} · ${statsLine(u)} · ilvl ${itemLevel(u)}</small></span><em>${pct(EPIC_CHANCE)}</em></div>`);
  }
  const set = setForDungeon(d.id);
  if (set) {
    const s = SETS[set];
    rows.push(`<div class="gset"><b class="r-${s.rarity}">${esc(s.name)}</b> <small>a piece every kill</small></div>`);
    for (const sl of SLOTS) {
      const it = { slot: sl, rarity: s.rarity, level: lo, set };
      const ilvl = [itemLevel(it), itemLevel({ ...it, level: hi })];
      rows.push(`<div class="gitem">${itemIcon(it)}<span><b class="r-${s.rarity}">${esc(s.pieces[sl].name)}</b><small>${SLOT_INFO[sl].label} · ilvl ${rng(ilvl as [number, number])}</small></span><em>${pct(1 / SLOTS.length)}</em></div>`);
    }
    rows.push(`<div class="gbon">${s.bonuses.map(b => `(${b.pieces}) ${esc(b.text)}`).join('<br>')}</div>`);
  }
  rows.push(greyWhite);
  return `<div class="gdrop"><b>Drops</b> a set piece and a grey or white</div>${rows.join('')}`;
}

/** One dungeon: each room you've reached, with the enemies you've met and their drops. */
function dungeonPage(d: DungeonDef, onBack: () => void, seen: Set<string>) {
  const reached = d.rooms.filter(r => r.enemies.some(e => seen.has(e.kind)));
  const rooms = reached.map(r0 => {
    const r = scaleRoom(r0, power(d.level));
    const aoe = r.aoe ? `<ul class="mv"><li><b>${esc(r.aoe.name)}</b> ${rng(r.aoe.damage)} to everyone, every ${r.aoe.every}s</li></ul>` : '';
    return `<section class="groom${r.boss ? ' boss' : ''}"><h3>${esc(r.name)}</h3>${aoe}${enemies(r, seen)}${drops(d, r0)}</section>`;
  }).join('') + (reached.length < d.rooms.length ? `<p class="gsub gmore">${d.rooms.length - reached.length} more ${d.rooms.length - reached.length === 1 ? 'room' : 'rooms'} to find</p>` : '');
  menu(`<h2 class="gh">${iconSvg(DUNGEON_ICON[d.id] ?? 'swords')}${esc(d.name)}</h2>
    <p class="gsub">${d.endgame ? `Level ${d.minLevel} · end game` : `Levels ${d.minLevel}–${d.maxLevel}`} · numbers at level ${d.level}</p>
    <p class="gblurb">${esc(d.blurb)}</p>${rooms}`, [{ id: 'back', label: 'Back', onGo: onBack, kind: 'alt' }], 'guidepage');
  // Each enemy's sprite, small.
  document.querySelectorAll<HTMLCanvasElement>('#ov .gspr').forEach(c => {
    const sp = ENEMY_SPRITES[c.dataset.kind as keyof typeof ENEMY_SPRITES];
    const cx = c.getContext('2d')!, px = Math.max(1, Math.min(2, Math.floor(38 / Math.max(sp.map[0].length, sp.map.length))));
    drawSprite(cx, sp.map, sp.pal, 20, 39, px);
    // With 3D on, swap in a portrait of the enemy's model once it's ready.
    void enemyPortrait(c.dataset.kind!).then(url => {
      if (!url || !c.isConnected) return;
      const img = new Image();
      img.onload = () => { c.width = c.height = 96; const g = c.getContext('2d')!; g.clearRect(0, 0, 96, 96); g.drawImage(img, 0, 0, 96, 96); c.style.imageRendering = 'auto'; };
      img.src = url;
    });
  });
}
