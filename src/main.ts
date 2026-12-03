import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/jersey-10/latin-400.css';
import digitsFont from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2?url';
// Digits everywhere come from Jersey 10 (Pixelify's 2 and 5 read as S), scaled to sit with Pixelify's letters.
document.fonts.add(new FontFace('Digits', `url(${digitsFont})`, { unicodeRange: 'U+0030-0039', sizeAdjust: '125%' } as FontFaceDescriptors));
import './ui/style.css';
import { dungeonById, dungeonForLevel, previousDungeon, tipFor } from './data/content';
import type { DungeonDef } from './engine/types';
import { addDungeonTime, formatDuration, loadAccount, newSession, saveAccount } from './data/account';
import { CAST_RECOVERY, STEP, aggroTarget, cast, castTime, concede, step } from './engine/combat';
import { HEALER, TANK } from './data/content';
import { newSeed } from './engine/rng';
import { atLevel, enterRoom, finishRoom, leaveRun, newRun, runDungeon, type RunState } from './engine/run';
import { openSpellbook } from './ui/spellbook';
import { addToBar, type Slot } from './data/hotbar';
import { addLoot, addXp, bossDefeated, openDungeons, loadProfile, runStarted, saveProfile, sawEnemies, setHotbar, setLifetime } from './data/profile';
import { combatMods, knownSpells, talentSpells } from './data/talents';
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS, ACHIEVEMENT_POINTS, achievementPoints, checkAchievements } from './data/achievements';
import { catchUpMarks, homeDots, markSeen, seenKinds } from './data/discovery';
import { openTalents } from './ui/talents';
import { lootHtml, openCharacter } from './ui/character';
import type { Item } from './engine/types';
import { emptyTally, foldRoom, foldRun, tallyEvents } from './data/tracking';
import { applyBundle, isNewer, markSaved, onSync, pullBundle } from './data/cloud';
import { getToken } from './data/github';
import { openSettings } from './ui/settings';
import { use3d } from './ui/prefs';
import { setIcons3d } from './ui/icons';
import { setDoll3d } from './ui/character';
import { levelFromXp } from './data/levels';
import { clearRunSave, loadRunSave, saveRun } from './data/runSave';
import type { CombatState, GameEvent } from './engine/types';
import { banner, buildFrames, buildSpells, esc, floatText, levelHtml, menu, overlay, overlayOpen, statsHtml, updateHud } from './ui/hud';
import { iconSvg, itemIcon } from './ui/icons';
import { guide } from './ui/guide';
import { openEnchanting } from './ui/enchanting';
import { H, W, drawScene, fxFromEvents, newFx } from './ui/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#cv')!;
canvas.width = W; canvas.height = H;
const cx = canvas.getContext('2d')!;
/** TEST: switch the icons and paper doll to 3D (or back to pixels). */
async function load3dIcons() {
  // A phone without WebGL keeps the pixel art.
  try { const m = await import('./ui/icons3d'); const h = m.makeIcons3d(); setIcons3d(h); setDoll3d(h.doll); } catch { unload3dIcons(); }
}
function unload3dIcons() { setIcons3d(null); setDoll3d(null); }
/** TEST: the 3D view, loaded the first time it's needed. */
let view: import('./ui/scene3d').View3d | null = null, viewLoading = false;

/** A spell tapped while still busy, cast as soon as you're free (as in WoW, so a slightly early tap isn't lost). */
let queued: { slot: Slot; target: number } | null = null;
let run: RunState = newRun(newSeed());
let profile = loadProfile();
// Achievements already earned before they existed (bosses beaten, gear worn) are recorded quietly.
profile = checkAchievements(profile, Date.now()).profile;
profile = catchUpMarks(profile, levelFromXp(profile.xp).level);
let account = newSession(loadAccount());
saveAccount(account);
/** This fight's events, counted for the lifetime records; and party deaths across the run. */
let tally = emptyTally();
let runDeaths = 0;
/** Everything found this run, for the end-of-run screens. */
let runLoot: Item[] = [];
/** The current room's tip, shown over the scene for its first few seconds. */
let roomTip = '';
let combat: CombatState | null = null;
/** Your current target (party index). Tap a party member to target them, then a spell to cast on them. */
let target = 0;
let fx = newFx();
let acc = 0;
/** The fight is frozen: by the pause button, or automatically when the game is hidden. */
let paused = false;
const pauseBtn = document.querySelector<HTMLButtonElement>('#pauseBtn')!;
let warnText = '', warnUntil = 0, tipUntil = 0;
const now = () => performance.now() / 1000;
const warn = (text: string, seconds: number) => { warnText = text; warnUntil = now() + seconds; };

function startRoom() {
  run = atLevel(run, levelFromXp(profile.xp).level);
  // Spells from talents too.
  run = { ...run, known: knownSpells(run.level, profile.talents) };
  const entered = enterRoom(run, combatMods(profile.equipped, profile.talents, run.level));
  // Enemies met go in the Guide.
  profile = sawEnemies(profile, entered.combat.room.enemies.map(e => e.kind));
  run = entered.run;
  mount(entered.combat, 0);
  const tip = tipFor(entered.combat.room, entered.combat.known);
  roomTip = tip;
  tipUntil = now() + 6;
  saveRun(run, combat, target); markSaved();
}

/** Show a fight (new, or restored from a save). */
function mount(c: CombatState, t: number) {
  combat = c; queued = null;
  target = t;
  paused = false;
  fx = newFx();
  tally = emptyTally();
  acc = 0;
  warnUntil = 0;
  document.querySelector('#roomName')!.textContent = combat.room.name;
  showXp();
  buildFrames(combat, i => (target = i));
  buildSpells(combat, profile.hotbar, castOn);
  pauseBtn.hidden = false;
}

const fighting = () => !!combat && !combat.outcome;

function pause(title = 'Paused') {
  if (!fighting() || paused) return;
  paused = true;
  acc = 0;
  saveRun(run, combat, target); markSaved();
  const c = combat!;
  const left = c.enemies.filter(e => !e.dead).length;
  menu(`<h2>${title}</h2><p>${c.room.name} · ${left} left</p>`, [
    { id: 'go', label: 'Resume', onGo: () => { paused = false; } },
    { id: 'book', label: 'Spellbook', onGo: () => spellbook(c.level, () => { paused = false; pause(title); }), kind: 'alt' },
    { id: 'inv', label: 'Character', onGo: () => character(c.level, () => { paused = false; pause(title); }, 'Changes apply next room.'), kind: 'alt' },
    { id: 'tal', label: 'Talents', icon: 'talent', onGo: () => talents(() => { paused = false; pause(title); }), kind: 'alt' },
    { id: 'alt', label: 'Give up the run', onGo: () => { paused = false; if (combat) { const r = concede(combat); combat = r.state; handle(r.events); } }, kind: 'alt', top: true },
  ]);
}

/** Open the Character screen; changes save as they're made. */
function character(level: number, onDone: () => void, note = '') {
  profile = markSeen(profile, 'inv', levelFromXp(profile.xp).level); keepProfile();
  openCharacter(() => profile, p => { profile = p; keepProfile(); markSaved(); }, level, onDone, note);
}

/** Open the Spellbook; changes save as they're made and update the spell bar. */
function spellbook(level: number, onDone: () => void) {
  profile = markSeen(profile, 'book', levelFromXp(profile.xp).level); keepProfile();
  openSpellbook(profile.hotbar, level, bar => {
    profile = setHotbar(profile, bar);
    keepProfile(); markSaved();
    if (combat) buildSpells(combat, profile.hotbar, castOn);
  }, onDone, talentSpells(profile.talents));
}

function showXp() {
  const room = combat?.stats.xp ?? 0;
  document.querySelector('#xp')!.textContent = `Lv ${levelFromXp(profile.xp + room).level} · +${run.totals.xp + room} XP`;
}

/** Seconds until you can cast again. */
const busyFor = (s: CombatState) => (s.cast ? castTime(s, s.cast.spell) - s.cast.elapsed + CAST_RECOVERY : s.gcd);
/** How early a tap can be and still be queued. */
const QUEUE_WINDOW = 1;

function castOn(slot: Slot) {
  if (!combat || combat.outcome) return;
  const wait = busyFor(combat);
  if (wait > 0) { if (wait <= QUEUE_WINDOW) queued = { slot, target }; return; }
  queued = null;
  const r = cast(combat, slot.spell, target, slot.rank);
  combat = r.state;
  handle(r.events);
}

function handle(events: GameEvent[]) {
  if (!combat) return;
  fxFromEvents(fx, combat, events);
  view?.events(combat, events);
  tallyEvents(tally, events, combat);
  for (const e of events) {
    switch (e.type) {
      case 'damage':
        if (e.absorbed) floatText(e.target, `absorb ${e.absorbed}`, '#cfe3ff');
        if (e.amount) floatText(e.target, `-${e.amount}`, '#ff7070');
        break;
      case 'aggro':
        if (e.on === HEALER) warn(combat.known.includes('fade') && !(combat.cooldowns.fade ?? 0) ? 'The enemies turn on you! Recede!' : 'The enemies turn on you!', 3);
        else warn(`Back on ${combat.party[TANK].def.name}.`, 1.5);
        break;
      case 'taunt': warn(`${combat.party[TANK].def.name} taunts them back.`, 2); break;
      case 'afflict': floatText(e.target, e.name, e.kind === 'disease' ? '#9fdc5a' : '#d8a0ff'); break;
      case 'cleansed': if (e.byYou) floatText(e.target, 'Cleansed', '#cfe3ff'); break;
      case 'buff': floatText(HEALER, e.buff === 'quick' ? 'Quickened' : e.buff === 'empowered' ? 'Clarity' : 'Instant!', '#ffe48a', e.buff !== 'quick'); break;
      case 'heal': floatText(e.target, e.amount > 0 ? `+${Math.round(e.amount)}${e.crit ? '!' : ''}` : 'overheal', e.amount > 0 ? '#5ee08a' : '#8a8f99', e.crit); break;
      case 'enemyDied': showXp(); break;
      case 'death': {
        floatText(e.target, 'DIED', '#ff4040');
        if (combat.party.every(m => m.hp <= 0)) break;
        const next = combat.party[aggroTarget(combat)].def.name;
        if (e.target === HEALER) warn('You have fallen.', 9999);
        else if (e.target === TANK) warn(`${combat.party[TANK].def.name} has fallen! The enemies turn on ${next}.`, 4);
        else if (combat.party[TANK].hp <= 0 && combat.party[HEALER].hp > 0) warn(`The enemies turn on ${next}!`, 2.5);
        break;
      }
      case 'rejected':
        if (e.reason === 'fallen') warn("You've fallen.", 2);
        if (e.reason === 'dead') warn(`${combat.party[target].def.name} is dead.`, 1.5);
        if (e.reason === 'locked') warn(`${combat.party[target].def.name} has Frayed Soul.`, 1.5);
        if (e.reason === 'nothing') warn('Nothing to remove.', 1.5);
        if (e.reason === 'oom') warn('Not enough mana.', 1.5); break;
      case 'enemyCastStart': {
        const on = combat.party[aggroTarget(combat)].def.name;
        warn(`⚠ ${e.name} on ${on}!`, e.duration);
        break;
      }
      // Warnings only suggest spells you know.
      case 'aoeWarning': warn(`${e.name} incoming!`, e.in); break;
      case 'outcome': { const done = combat; setTimeout(() => finish(done), 400); break; }
    }
  }
}

/** XP banked by the room that just ended, so the level box can announce a level up. */
let banked = 0;
const xpHtml = () => levelHtml(profile.xp, run.totals.xp, profile.xp - banked);

function finish(done: CombatState) {
  pauseBtn.hidden = true;
  run = finishRoom(run, done);
  if (run.ended) clearRunSave(); else saveRun(run, null, 0);
  // Bank XP as each room ends, so it's kept whatever happens next.
  banked = done.stats.xp;
  profile = addXp(profile, banked);
  // Loot is kept whatever happens, like XP.
  profile = addLoot(profile, done.loot);
  runLoot = [...runLoot, ...done.loot];
  profile = setLifetime(profile, foldRoom(profile.lifetime, tally, done, run.dungeon));
  runDeaths += Object.values(tally.deaths).reduce((a, b) => a + b, 0);
  tally = emptyTally();
  const openBefore = openDungeons(profile).length;
  if (run.ended) profile = setLifetime(profile, foldRun(profile.lifetime, run, runDeaths));
  // Clearing your furthest dungeon opens the next: announce it, and make it Home's Start run.
  const opened = openDungeons(profile).slice(openBefore);
  if (opened.length) profile = { ...profile, lastDungeon: opened[0].id };
  if (done.outcome === 'clear' && done.room.boss && !done.room.sub) profile = bossDefeated(profile);
  keepProfile();
  account = addDungeonTime(account, done.stats.time);
  saveAccount(account); markSaved();
  const again = { label: 'Home', onGo: home };
  if (run.ended === 'wiped') {
    const gaveUp = done.party.some(m => m.hp > 0);
    const prev = previousDungeon(runDungeon(run));
    const tip = !gaveUp && prev ? `<p class="geartip">Tip: gear up in ${esc(prev.name)} first.</p>` : '';
    overlay(`<h2>${gaveUp ? 'Run abandoned' : 'Party wiped'}</h2>${tip}${xpHtml()}${lootHtml(runLoot, 'Loot this run')}${statsHtml(done.stats)}`, 'Start a new run', startRun, again, true);
  } else if (run.ended === 'won') {
    const boss = done.enemies[0].def.name;
    const unlocked = opened.length ? `<p class="unlocked">New dungeon unlocked: <b>${esc(opened[0].name)}</b></p>` : '';
    overlay(`<h2>${boss} defeated!</h2>${unlocked}${xpHtml()}${lootHtml(runLoot, 'Loot this run')}${statsHtml(run.totals)}`, 'Home', home, undefined, true);
  } else roomCleared(done, true);
}

/** Between rooms: what you got, then on to the next room (or Character to change gear first). */
function roomCleared(done: CombatState, guard: boolean) {
  const next = runDungeon(run).rooms[run.room];
  // Mana carries through the packs; the boss starts full.
  const carry = next.boss ? `<p class="carry boss">${next.sub ? 'Sub-boss' : 'Boss'} next · full mana</p>`
    : `<p class="carry">Mana <b>${Math.round((run.carry?.mana ?? 1) * 100)}%</b> · carries over</p>`;
  menu(`<h2>Room cleared!</h2>${carry}${xpHtml()}${lootHtml(done.loot)}${statsHtml(done.stats)}`, [
    { id: 'leave', label: 'Leave with your XP and loot', onGo: leave, kind: 'alt', top: true },
    { id: 'go', label: `Enter ${next.name.split(' · ')[0]}`, onGo: startRoom },
    { id: 'inv', label: 'Character', onGo: () => character(levelFromXp(profile.xp).level, () => roomCleared(done, false)), kind: 'alt' },
  ], '', guard);
}

/** Finish the run between rooms and keep everything earned so far. */
function leave() {
  run = leaveRun(run);
  clearRunSave();
  profile = setLifetime(profile, foldRun(profile.lifetime, run, runDeaths));
  keepProfile(); markSaved();
  overlay(`<h2>Run finished</h2>
    ${levelHtml(profile.xp, run.totals.xp)}${lootHtml(runLoot, 'Loot this run')}${statsHtml(run.totals)}`, 'Home', home);
}

/** Start a fresh run from Room 1. */
/** Start a fresh run: in the dungeon you chose, or else your last one, or else the one for your level. */
function startRun(chosen?: DungeonDef) {
  const level = levelFromXp(profile.xp).level;
  const d = chosen ?? homeDungeon(level);
  run = newRun(newSeed(), d, level);
  runDeaths = 0;
  runLoot = [];
  profile = runStarted(profile, d.id);
  keepProfile(); markSaved();
  startRoom();
}


function home() {
  combat = null;
  pauseBtn.hidden = true;
  document.querySelector('#roomName')!.textContent = '';
  document.querySelector('#xp')!.textContent = '';
  const level = levelFromXp(profile.xp).level;
  const last = profile.lastDungeon ? dungeonById(profile.lastDungeon) : null;
  const d = homeDungeon(level);
  const choices = openDungeons(profile);
  const dots = homeDots(profile, levelFromXp(profile.xp).level);
  menu(`<h2 class="title">Dungeon Healer</h2>
    ${levelHtml(profile.xp)}`, [
    { id: 'start', label: last && profile.lifetime.dungeons[d.id]?.runs ? 'Run again' : 'Start run', sub: `${d.name} · levels ${d.minLevel}–${d.maxLevel}`, onGo: () => startRun(), kind: 'menu' },
    // Everything else as a grid of icon tiles.
    // A dot while an open dungeon has never been run.
    ...(choices.length > 1 ? [{ id: 'select', label: 'Dungeons', onGo: dungeonSelect, kind: 'tile' as const, dot: choices.some(c => !profile.lifetime.dungeons[c.id]?.runs) }] : []),
    { id: 'inv', label: 'Character', onGo: () => character(levelFromXp(profile.xp).level, home), kind: 'tile', dot: dots.inv },
    { id: 'book', label: 'Spellbook', onGo: () => spellbook(levelFromXp(profile.xp).level, home), kind: 'tile', dot: dots.book },
    ...(level >= 10 ? [{ id: 'talents', label: 'Talents', onGo: talents, kind: 'tile' as const, dot: dots.talents }] : []),
    { id: 'guide', label: 'Guide', icon: 'scroll', onGo: () => { profile = markSeen(profile, 'guide', levelFromXp(profile.xp).level); keepProfile(); guide(home, levelFromXp(profile.xp).level, seenKinds(profile)); }, kind: 'tile', dot: dots.guide },
    ...(profile.disenchanted > 0 ? [{ id: 'enchanting', label: 'Enchanting', icon: 'enchant', onGo: enchanting, kind: 'tile' as const, dot: dots.ench }] : []),
    { id: 'achievements', label: 'Achievements', icon: 'trophy', onGo: achievementsPage, kind: 'tile', dot: dots.achievements },
    { id: 'stats', label: 'Stats', onGo: stats, kind: 'tile' },
    { id: 'settings', label: 'Settings', onGo: () => openSettings(home, buildLine, on => (on ? load3dIcons() : Promise.resolve(unload3dIcons()))), kind: 'tile' },
  ], 'home');
}

/** Your last dungeon if it's still open, else the best open one for your level. */
function homeDungeon(level: number) {
  const open = openDungeons(profile);
  return open.find(d => d.id === profile.lastDungeon) ?? dungeonForLevel(level, open);
}

/** Choose any dungeon open to you. */
function dungeonSelect() {
  const level = levelFromXp(profile.xp).level;
  const open = openDungeons(profile);
  const best = dungeonForLevel(level, open);
  menu(`<h2>Dungeon select</h2>`, [
    ...open.map(dg => ({
      id: `dg-${dg.id}`,
      label: dg.name,
      sub: (dg.endgame ? `Level ${dg.minLevel} · end game` : `Levels ${dg.minLevel}–${dg.maxLevel}${dg.id === best.id ? ' · suggested' : ''}`) + (profile.lifetime.dungeons[dg.id]?.runs ? '' : ' · new'),
      onGo: () => startRun(dg), kind: 'menu' as const,
    })),
    { id: 'back', label: 'Back', onGo: home, kind: 'alt' },
  ], 'select');
}

/** Save the profile, recording any achievements just earned (each pops up briefly). */
function keepProfile() {
  const r = checkAchievements(profile, Date.now());
  profile = r.profile;
  saveProfile(profile);
  r.earned.forEach((a, k) => setTimeout(() => banner(`${iconSvg('trophy')}<span><small>Achievement</small>${esc(a.name)}</span>`), k * 2600));
}

function enchanting() {
  profile = markSeen(profile, 'ench', levelFromXp(profile.xp).level); keepProfile();
  openEnchanting(() => profile, p => { profile = p; profile = markSeen(profile, 'ench', levelFromXp(profile.xp).level); keepProfile(); markSaved(); }, home);
}

function achievementsPage() {
  profile = markSeen(profile, 'achievements', levelFromXp(profile.xp).level); keepProfile();
  const groups = ACHIEVEMENT_GROUPS.map(g => `<h3>${g}</h3>${ACHIEVEMENTS.filter(a => a.group === g).map(a => {
    const when = profile.achievements[a.id];
    return `<button class="ach${when ? ' got' : ''}" data-ach="${a.id}">${iconSvg('trophy')}<span><b>${esc(a.name)}</b><small>${esc(a.sub)}${when ? ` · ${new Date(when).toLocaleDateString('en-GB')}` : ''}</small></span><em class="apts">${ACHIEVEMENT_POINTS}</em></button>`;
  }).join('')}`).join('');
  menu(`<h2>Achievements</h2><div class="achn"><b>${achievementPoints(profile)}</b> points</div><div class="achs">${groups}</div>`,
    [{ id: 'back', label: 'Back', onGo: home, kind: 'alt' }], 'achcard');
  // Tap one for more: a progress bar for counts, a checklist for gear and sets.
  for (const el of document.querySelectorAll<HTMLElement>('[data-ach]')) el.addEventListener('click', () => achievementDetail(el.dataset.ach!));
}

function achievementDetail(id: string) {
  const a = ACHIEVEMENTS.find(x => x.id === id)!, when = profile.achievements[id], d = a.detail?.(profile) ?? {};
  const n = (x: number) => Math.round(x).toLocaleString('en-GB');
  let body = '';
  if (d.progress) {
    const [have, need] = when ? [d.progress[1], d.progress[1]] : d.progress;
    body = `<div class="achbar"><i style="width:${(100 * have / need).toFixed(1)}%"></i></div><div class="achcount">${n(have)} / ${n(need)}</div>`;
  } else if (d.list) {
    const got = d.list.filter(e => e.got).length;
    body = `<div class="achcount">${got} / ${d.list.length}</div><div class="achlist">${d.list.map(e =>
      `<div class="achrow${e.got ? ' got' : ''}">${e.item ? itemIcon(e.item) : `<span class="achtick">${e.got ? '✓' : ''}</span>`}<span>${esc(e.name)}</span></div>`).join('')}</div>`;
  }
  const box = document.createElement('div');
  box.className = 'modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = `<div class="mbox achbox${when ? ' got' : ''}">${iconSvg('trophy')}<h3>${esc(a.name)}</h3><p>${esc(a.sub)}</p>
    ${when ? `<div class="achwhen">Earned ${new Date(when).toLocaleDateString('en-GB')}</div>` : ''}${body}
    <div class="mbtns"><button class="btn alt" id="achclose">Close</button></div></div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector('#achclose')!.addEventListener('click', close);
  box.addEventListener('click', e => { if (e.target === box) close(); });
}

function talents(back: () => void = home) {
  openTalents(() => profile, p => {
    // A talent that teaches a spell puts it on the bar if there's room.
    for (const sp of talentSpells(p.talents)) p = setHotbar(p, addToBar(p.hotbar, sp));
    profile = p; keepProfile(); markSaved();
  }, levelFromXp(profile.xp).level, back);
}

function stats() {
  const lt = profile.lifetime, n = (x: number) => Math.round(x).toLocaleString('en-GB');
  const sum = (c: Record<string, number>) => Object.values(c).reduce((t, x) => t + x, 0);
  const top = (c: Record<string, number>) => Object.entries(c).sort((x, y) => y[1] - x[1])[0];
  // Only the good stuff is shown: wipes, deaths, overhealing and casts are still recorded, just not listed.
  const mostHealed = top(lt.healingReceived);
  const groups: [string, [string, string][]][] = [
    ['Runs', [
      ['Runs won', n(lt.runsWon)],
      ['Bosses defeated', n(profile.bossesDefeated)], ['Enemies defeated', n(sum(lt.kills))], ['Rooms cleared', n(lt.roomsCleared)],
      ['Time in dungeons', formatDuration(account.timeInDungeons)], ['Time in combat', formatDuration(lt.timeInCombat)],
    ]],
    ['Healing', [
      ['Total healed', n(lt.healing)], ['Biggest heal', n(lt.biggestHeal)], ['Critical heals', n(lt.crits)],
      ['Damage absorbed', n(lt.absorbed)],
      ['Mana spent', n(lt.manaSpent)], ['Healing per mana', lt.manaSpent ? (lt.healing / lt.manaSpent).toFixed(1) : '0'],
      ...(mostHealed ? [['Most healed', mostHealed[0]] as [string, string]] : []),
    ]],
    ['Loot', [
      ['Items found', n(sum(lt.loot))], ['Blues found', n(lt.loot.rare ?? 0)], ['Epics found', n(lt.loot.epic ?? 0)],
      ['Legendaries found', n(lt.loot.legendary ?? 0)], ['Disenchanted', n(profile.disenchanted)], ['Enchants applied', n(profile.enchanted)],
    ]],
  ];
  menu(`<h2>Stats</h2>${groups.map(([g, rows]) => `<h3 class="sthead">${g}</h3><div class="stats big">${rows.map(([k, v]) => `<span>${k}</span><span>${esc(v)}</span>`).join('')}</div>`).join('')}`,
    [{ id: 'back', label: 'Back', onGo: home, kind: 'alt' }], 'statscard');
}

let last = 0;
function loop(ts: number) {
  const dt = Math.min(0.1, (ts - last) / 1000 || 0);
  last = ts;
  if (combat && !combat.outcome && !paused && !overlayOpen()) {
    acc += dt;
    while (acc >= STEP && !combat.outcome) {
      const r = step(combat);
      combat = r.state;
      handle(r.events);
      acc -= STEP;
      if (queued && !combat.outcome && busyFor(combat) <= 0) {
        const q = queued; queued = null;
        const c = cast(combat, q.slot.spell, q.target, q.slot.rank);
        combat = c.state;
        handle(c.events);
      }
    }
  }
  // TEST: the 3D view (Settings) draws the scene instead of the pixel art.
  const theme = combat ? runDungeon(run).theme : dungeonForLevel(levelFromXp(profile.xp).level).theme;
  if (use3d()) {
    if (!view && !viewLoading) { viewLoading = true; void import('./ui/scene3d').then(m => { try { view = m.view3d(canvas); } catch { /* no WebGL: stay pixel */ } }); }
    if (view) view.draw(cx, combat, fx, paused ? 0 : dt, ts / 1000, theme, profile.equipped);
    else drawScene(cx, combat, fx, paused ? 0 : dt, ts / 1000, theme);
  } else {
    view?.hide();
    drawScene(cx, combat, fx, paused ? 0 : dt, ts / 1000, theme);
  }
  if (combat) {
    // A warning beats the room's tip, which shows for the first few seconds of each room.
    const warning = now() < warnUntil;
    document.body.classList.toggle('fallen', combat.party[HEALER].hp <= 0 && !combat.outcome);
    updateHud(combat, target, warning ? warnText : now() < tipUntil ? roomTip : '', warning);
  }
  requestAnimationFrame(loop);
}

const built = new Date(__BUILT_AT__);
const buildLine = `Build ${built.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;

// Test hooks for scripts/shot.py (only with #autotest in the URL).
if (location.hash === '#autotest') Object.assign(globalThis, {
  __combat: () => combat, __run: () => run, __profile: () => profile, __account: () => account,
  /** Jump straight into a dungeon's room, e.g. __play('forge', 2, 9) for Overseer Kragg at level 9. */
  __play: (id: string, room = 0, level = 1) => { document.querySelector<HTMLElement>('#ov')!.hidden = true; run = { ...newRun(newSeed(), dungeonById(id), level), room }; startRoom(); },
  /** Change the fight for a test, e.g. __set(c => c.enemies.forEach(e => (e.hp = 1))). */
  __set: (fn: (c: CombatState) => void) => { if (combat) { const c = structuredClone(combat); fn(c); combat = c; } },
});

// Pick up and play: leaving the game (swiping away, locking the phone, switching tabs) pauses it and saves the run.
pauseBtn.addEventListener('click', () => pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (!fighting()) persist(); } });
window.addEventListener('pagehide', persist);
/** Set while the game reloads itself to load a save from GitHub, so the old state isn't saved over it on the way out. */
let reloading = false;
window.addEventListener('healer-reloading', () => (reloading = true));
function persist() { if (reloading) return; if (!run.ended && (combat || run.room > 0)) { saveRun(run, fighting() ? combat : null, target); markSaved(); } }

// Saving to GitHub: say so if an upload fails, and when the game opens, load GitHub's copy if it's newer.
onSync(r => {
  if (r === 'bad-token') toast('GitHub rejected your token. Link a new one in Settings.');
  else if (r === 'failed') toast("Couldn't save to GitHub. It will try again after your next room.");
});
if (getToken()) {
  pullBundle().then(remote => {
    if (remote && isNewer(remote) && (!combat || paused)) { applyBundle(remote); reloading = true; location.reload(); }
  }).catch(() => {});
}

function toast(text: string) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

// Coming back after the phone unloaded the game: carry on exactly where the run was.
function start() {
const saved = loadRunSave();
if (saved?.combat) {
  run = saved.run;
  mount(saved.combat, saved.target);
  pause('Welcome back');
} else if (saved) {
  run = saved.run;
  const next = runDungeon(run).rooms[run.room];
  menu(`<h2>Welcome back</h2><p>${runDungeon(run).name} · ${next.name}</p>${levelHtml(profile.xp, run.totals.xp)}`, [
    { id: 'go', label: `Enter ${next.name.split(' · ')[0]}`, onGo: startRoom },
    { id: 'leave', label: 'Leave with your XP and loot', onGo: leave, kind: 'alt', top: true },
    { id: 'alt', label: 'Home', onGo: home, kind: 'alt' },
  ]);
} else home();
requestAnimationFrame(loop);
}
// TEST: with the 3D view on, load the 3D icons and paper doll before the first screen.
if (use3d()) void load3dIcons().then(start, start); else start();

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
