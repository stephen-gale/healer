import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/jersey-10/latin-400.css';
import digitsFont from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2?url';
// Digits everywhere come from Jersey 10 (Pixelify's 2 and 5 read as S), scaled to sit with Pixelify's letters.
document.fonts.add(new FontFace('Digits', `url(${digitsFont})`, { unicodeRange: 'U+0030-0039', sizeAdjust: '125%' } as FontFaceDescriptors));
import './ui/style.css';
import { availableDungeons, dungeonById, dungeonForLevel, tipFor } from './data/content';
import type { DungeonDef } from './engine/types';
import { addDungeonTime, formatDuration, loadAccount, newSession, saveAccount } from './data/account';
import { CAST_RECOVERY, STEP, aggroTarget, cast, castTime, concede, step } from './engine/combat';
import { HEALER, TANK } from './data/content';
import { newSeed } from './engine/rng';
import { atLevel, enterRoom, finishRoom, leaveRun, newRun, runDungeon, type RunState } from './engine/run';
import { openSpellbook } from './ui/spellbook';
import type { Slot } from './data/hotbar';
import { addLoot, addXp, bossDefeated, loadProfile, runStarted, saveProfile, setHotbar, setLifetime } from './data/profile';
import { combatMods } from './data/talents';
import { ACHIEVEMENTS, checkAchievements } from './data/achievements';
import { openTalents } from './ui/talents';
import { lootHtml, openCharacter } from './ui/character';
import type { Item } from './engine/types';
import { emptyTally, foldRoom, foldRun, tallyEvents } from './data/tracking';
import { applyBundle, isNewer, markSaved, onSync, pullBundle } from './data/cloud';
import { getToken } from './data/github';
import { openSettings } from './ui/settings';
import { levelFromXp } from './data/levels';
import { clearRunSave, loadRunSave, saveRun } from './data/runSave';
import type { CombatState, GameEvent } from './engine/types';
import { banner, buildFrames, buildSpells, esc, floatText, levelHtml, menu, overlay, overlayOpen, statsHtml, updateHud } from './ui/hud';
import { iconSvg } from './ui/icons';
import { H, W, drawScene, fxFromEvents, newFx } from './ui/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#cv')!;
canvas.width = W; canvas.height = H;
const cx = canvas.getContext('2d')!;

/** A spell tapped while still busy, cast as soon as you're free (as in WoW, so a slightly early tap isn't lost). */
let queued: { slot: Slot; target: number } | null = null;
let run: RunState = newRun(newSeed());
let profile = loadProfile();
// Achievements already earned before they existed (bosses beaten, gear worn) are recorded quietly.
profile = checkAchievements(profile, Date.now()).profile;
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
  const entered = enterRoom(run, combatMods(profile.equipped, profile.talents, run.level));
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
  openCharacter(() => profile, p => { profile = p; keepProfile(); markSaved(); }, level, onDone, note);
}

/** Open the Spellbook; changes save as they're made and update the spell bar. */
function spellbook(level: number, onDone: () => void) {
  openSpellbook(profile.hotbar, level, bar => {
    profile = setHotbar(profile, bar);
    keepProfile(); markSaved();
    if (combat) buildSpells(combat, profile.hotbar, castOn);
  }, onDone);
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
      case 'buff': floatText(HEALER, e.buff === 'quick' ? 'Quickened' : 'Instant!', '#ffe48a', e.buff === 'instant'); break;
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
  if (run.ended) profile = setLifetime(profile, foldRun(profile.lifetime, run, runDeaths));
  if (done.outcome === 'clear' && done.room.boss) profile = bossDefeated(profile);
  keepProfile();
  account = addDungeonTime(account, done.stats.time);
  saveAccount(account); markSaved();
  const again = { label: 'Home', onGo: home };
  if (run.ended === 'wiped') {
    const gaveUp = done.party.some(m => m.hp > 0);
    overlay(`<h2>${gaveUp ? 'Run abandoned' : 'Party wiped'}</h2>${xpHtml()}${lootHtml(runLoot, 'Loot this run')}${statsHtml(done.stats)}`, 'Start a new run', startRun, again, true);
  } else if (run.ended === 'won') {
    const boss = done.enemies[0].def.name;
    overlay(`<h2>${boss} defeated!</h2>${xpHtml()}${lootHtml(runLoot, 'Loot this run')}${statsHtml(run.totals)}`, 'Home', home, undefined, true);
  } else {
    const next = runDungeon(run).rooms[run.room];
    menu(`<h2>Room cleared!</h2>${xpHtml()}${lootHtml(done.loot)}${statsHtml(done.stats)}`, [
      { id: 'leave', label: 'Leave with your XP and loot', onGo: leave, kind: 'alt', top: true },
      { id: 'go', label: `Enter ${next.name.split(' · ')[0]}`, onGo: startRoom },
    ], '', true);
  }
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
  const d = chosen ?? (profile.lastDungeon ? dungeonById(profile.lastDungeon) : dungeonForLevel(level));
  run = newRun(newSeed(), d, level);
  runDeaths = 0;
  runLoot = [];
  profile = runStarted(profile, d.id);
  keepProfile(); markSaved();
  startRoom();
}

const HOW_TO_PLAY = `<details class="how"><summary>How to play</summary><ul>
  <li>Tap a party member, then a spell.</li>
  <li>Mana comes back <b class="manaword">5× faster</b> after 4 seconds without casting.</li>
  <li>The run ends if the whole party falls.</li></ul></details>`;

function home() {
  combat = null;
  pauseBtn.hidden = true;
  document.querySelector('#roomName')!.textContent = '';
  document.querySelector('#xp')!.textContent = '';
  const level = levelFromXp(profile.xp).level;
  const last = profile.lastDungeon ? dungeonById(profile.lastDungeon) : null;
  const d = last ?? dungeonForLevel(level);
  const choices = availableDungeons(level);
  menu(`<h2 class="title">Dungeon Healer</h2>
    ${levelHtml(profile.xp)}`, [
    { id: 'start', label: last ? 'Run again' : 'Start run', sub: `${d.name} · levels ${d.minLevel}–${d.maxLevel}`, onGo: () => startRun(), kind: 'menu' },
    ...(choices.length > 1 ? [{ id: 'select', label: 'Dungeon select', onGo: dungeonSelect, kind: 'menu' as const }] : []),
    { id: 'inv', label: 'Character', onGo: () => character(levelFromXp(profile.xp).level, home), kind: 'menu' },
    { id: 'book', label: 'Spellbook', onGo: () => spellbook(levelFromXp(profile.xp).level, home), kind: 'menu' },
    { id: 'talents', label: 'Talents', onGo: talents, kind: 'menu' },
    { id: 'achievements', label: 'Achievements', icon: 'trophy', onGo: achievementsPage, kind: 'menu' },
    { id: 'stats', label: 'Stats', onGo: stats, kind: 'menu' },
    { id: 'settings', label: 'Settings', onGo: () => openSettings(home), kind: 'alt' },
  ], 'home');
  document.querySelector('#ov .card')!.insertAdjacentHTML('beforeend', `${HOW_TO_PLAY}<span id="built">${buildLine}</span>`);
}

/** Choose any dungeon open to you. */
function dungeonSelect() {
  const level = levelFromXp(profile.xp).level;
  const best = dungeonForLevel(level);
  menu(`<h2>Dungeon select</h2>`, [
    ...availableDungeons(level).reverse().map(dg => ({
      id: `dg-${dg.id}`,
      label: dg.name,
      sub: dg.endgame ? `Level ${dg.minLevel} · end game` : `Levels ${dg.minLevel}–${dg.maxLevel}${dg.id === best.id ? ' · suggested' : ''}`,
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

function achievementsPage() {
  const got = ACHIEVEMENTS.filter(a => profile.achievements[a.id]).length;
  const groups = (['Bosses', 'Gear', 'Sets'] as const).map(g => `<h3>${g}</h3>${ACHIEVEMENTS.filter(a => a.group === g).map(a => {
    const when = profile.achievements[a.id];
    return `<div class="ach${when ? ' got' : ''}">${iconSvg('trophy')}<span><b>${esc(a.name)}</b><small>${esc(a.sub)}${when ? ` · ${new Date(when).toLocaleDateString('en-GB')}` : ''}</small></span></div>`;
  }).join('')}`).join('');
  menu(`<h2>Achievements</h2><div class="achn"><b>${got}</b> of ${ACHIEVEMENTS.length}</div><div class="achs">${groups}</div>`,
    [{ id: 'back', label: 'Back', onGo: home, kind: 'alt' }], 'achcard');
}

function talents(back: () => void = home) {
  openTalents(() => profile, p => { profile = p; keepProfile(); markSaved(); }, levelFromXp(profile.xp).level, back);
}

function stats() {
  const rows: [string, string][] = [
    ['Runs started', String(profile.runsStarted)], ['Bosses defeated', String(profile.bossesDefeated)],
    ['Time in dungeons', formatDuration(account.timeInDungeons)],
  ];
  menu(`<h2>Stats</h2><div class="stats big">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>
`,
    [{ id: 'back', label: 'Back', onGo: home, kind: 'alt' }]);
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
  drawScene(cx, combat, fx, paused ? 0 : dt, ts / 1000, combat ? runDungeon(run).theme : dungeonForLevel(levelFromXp(profile.xp).level).theme);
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

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
