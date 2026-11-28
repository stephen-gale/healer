import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import './ui/style.css';
import { availableDungeons, dungeonById, dungeonForLevel, tipFor } from './data/content';
import type { DungeonDef } from './engine/types';
import { addDungeonTime, formatDuration, loadAccount, newSession, saveAccount } from './data/account';
import { STEP, aggroTarget, cast, concede, step } from './engine/combat';
import { HEALER, TANK } from './data/content';
import { newSeed } from './engine/rng';
import { atLevel, enterRoom, finishRoom, leaveRun, newRun, runDungeon, type RunState } from './engine/run';
import { openSpellbook } from './ui/spellbook';
import type { Slot } from './data/hotbar';
import { addLoot, addXp, bossDefeated, loadProfile, runStarted, saveProfile, setHotbar, setLifetime } from './data/profile';
import { healPower } from './data/items';
import { lootHtml, openInventory } from './ui/inventory';
import type { Item } from './engine/types';
import { emptyTally, foldRoom, foldRun, tallyEvents } from './data/tracking';
import { applyBundle, isNewer, markSaved, onSync, pullBundle } from './data/cloud';
import { getToken } from './data/github';
import { openSettings } from './ui/settings';
import { levelFromXp } from './data/levels';
import { clearRunSave, loadRunSave, saveRun } from './data/runSave';
import type { CombatState, GameEvent } from './engine/types';
import { buildFrames, buildSpells, floatText, levelHtml, menu, overlay, overlayOpen, statsHtml, updateHud } from './ui/hud';
import { H, W, drawScene, fxFromEvents, newFx } from './ui/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#cv')!;
canvas.width = W; canvas.height = H;
const cx = canvas.getContext('2d')!;

let run: RunState = newRun(newSeed());
let profile = loadProfile();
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
  const entered = enterRoom(run, healPower(profile.equipped, run.level));
  run = entered.run;
  mount(entered.combat, 0);
  const d = runDungeon(run);
  const tip = tipFor(entered.combat.room, entered.combat.known);
  roomTip = run.room === 0 ? `${d.name} (levels ${d.minLevel}–${d.maxLevel}). ${tip}` : tip;
  tipUntil = now() + (run.room === 0 ? 9 : 7);
  saveRun(run, combat, target); markSaved();
}

/** Show a fight (new, or restored from a save). */
function mount(c: CombatState, t: number) {
  combat = c;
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
  menu(`<h2>${title}</h2><p>${runDungeon(run).name}<br>${c.room.name}<br>${left} ${left === 1 ? 'enemy' : 'enemies'} left · ${run.totals.xp + c.stats.xp} XP this run</p>
    <p class="hint">The fight is frozen until you carry on.</p>`, [
    { id: 'go', label: 'Resume', onGo: () => { paused = false; } },
    { id: 'book', label: 'Spellbook', onGo: () => spellbook(c.level, () => { paused = false; pause(title); }), kind: 'alt' },
    { id: 'inv', label: 'Inventory', onGo: () => inventory(c.level, () => { paused = false; pause(title); }, 'Gear changes apply from the next room.'), kind: 'alt' },
    { id: 'alt', label: 'Give up the run', onGo: () => { paused = false; if (combat) { const r = concede(combat); combat = r.state; handle(r.events); } }, kind: 'alt' },
  ]);
}

/** Open the Inventory; changes save as they're made. */
function inventory(level: number, onDone: () => void, note = '') {
  openInventory(() => profile, p => { profile = p; saveProfile(profile); markSaved(); }, level, onDone, note);
}

/** Open the Spellbook; changes save as they're made and update the spell bar. */
function spellbook(level: number, onDone: () => void) {
  openSpellbook(profile.hotbar, level, bar => {
    profile = setHotbar(profile, bar);
    saveProfile(profile); markSaved();
    if (combat) buildSpells(combat, profile.hotbar, castOn);
  }, onDone);
}

function showXp() {
  const room = combat?.stats.xp ?? 0;
  document.querySelector('#xp')!.textContent = `Lv ${levelFromXp(profile.xp + room).level} · +${run.totals.xp + room} XP`;
}

function castOn(slot: Slot) {
  if (!combat || combat.outcome) return;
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
      case 'heal': floatText(e.target, e.amount > 0 ? `+${Math.round(e.amount)}` : 'overheal', e.amount > 0 ? '#5ee08a' : '#8a8f99'); break;
      case 'enemyDied': showXp(); break;
      case 'death': {
        floatText(e.target, 'DIED', '#ff4040');
        if (combat.party.every(m => m.hp <= 0)) break;
        const next = combat.party[aggroTarget(combat)].def.name;
        if (e.target === HEALER) warn('You have fallen. Your party fights on, but nobody can heal them now.', 9999);
        else if (e.target === TANK) warn(`${combat.party[TANK].def.name} has fallen! The enemies turn on ${next}, who has no armour.`, 4);
        else if (combat.party[TANK].hp <= 0 && combat.party[HEALER].hp > 0) warn(`The enemies turn on ${next}!`, 2.5);
        break;
      }
      case 'rejected':
        if (e.reason === 'fallen') warn("You've fallen and can't cast. Your party fights on without you.", 2);
        if (e.reason === 'dead') warn(`${combat.party[target].def.name} is dead. Tap someone else to target them.`, 1.5);
        if (e.reason === 'locked') warn(`${combat.party[target].def.name} has Frayed Soul and can't be warded yet. Heals still work.`, 1.5);
        if (e.reason === 'oom') warn('Not enough mana! Stop casting for a few seconds to regenerate faster.', 1.5); break;
      case 'enemyCastStart': {
        const on = combat.party[aggroTarget(combat)].def.name;
        warn(`⚠ ${combat.enemies[e.enemy].def.name} is winding up ${e.name} on ${on}!${combat.known.includes('shield') ? ' Ward them now.' : ''}`, e.duration);
        break;
      }
      // Warnings only suggest spells you know.
      case 'aoeWarning': warn(`${e.name} incoming! ${combat.known.includes('renew') ? 'Get Renewal on people now.' : 'Top people up now.'}`, e.in); break;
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
  saveProfile(profile);
  account = addDungeonTime(account, done.stats.time);
  saveAccount(account); markSaved();
  const again = { label: 'Home', onGo: home };
  if (run.ended === 'wiped') {
    const gaveUp = done.party.some(m => m.hp > 0);
    const who = gaveUp ? 'You gave up the run.' : 'The whole party has fallen.';
    overlay(`<h2>${gaveUp ? 'Run abandoned' : 'Party wiped'}</h2><p>${who} The run is over, but you keep the XP and loot you earned.</p>${xpHtml()}${lootHtml(runLoot, 'Loot this run')}${statsHtml(done.stats)}`, 'Start a new run', startRun, again);
  } else if (run.ended === 'won') {
    const boss = done.enemies[0].def.name;
    overlay(`<h2>${boss} defeated!</h2><p>${runDungeon(run).name} is cleared. Your party lives to loot another day.</p>${xpHtml()}${lootHtml(runLoot, 'Loot this run')}${statsHtml(run.totals)}`, 'Home', home);
  } else {
    const next = runDungeon(run).rooms[run.room];
    overlay(`<h2>Room cleared!</h2>${done.party.some(m => m.hp <= 0) ? '<p>The fallen are back on their feet: everyone starts the next room at full health.</p>' : ''}${xpHtml()}${lootHtml(done.loot)}${statsHtml(done.stats)}`,
      `Enter ${next.name.split(' · ')[0]}`, startRoom, { label: 'Leave with your XP', onGo: leave });
  }
}

/** Finish the run between rooms and keep everything earned so far. */
function leave() {
  run = leaveRun(run);
  clearRunSave();
  profile = setLifetime(profile, foldRun(profile.lifetime, run, runDeaths));
  saveProfile(profile); markSaved();
  overlay(`<h2>Run finished</h2><p>You lead the party out of ${runDungeon(run).name}. The XP you earned is yours to keep.</p>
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
  saveProfile(profile); markSaved();
  startRoom();
}

const HOW_TO_PLAY = `<details class="how"><summary>How to play</summary><ul>
  <li>Your party fights on its own. Your only job is to keep them alive.</li>
  <li><b>Tap a party member</b> to target them, then <b>tap a spell</b> to cast it on them. Your target stays selected.</li>
  <li>The run ends only if the <b>whole party</b> falls. Lose the tank and the enemies tear through the damage dealers; fall yourself and nobody heals them.</li>
  <li>Mana regenerates slowly while you're casting and <b class="manaword">5× faster</b> after 4 seconds without casting. Only heal when it counts.</li>
  <li>Each run is a dungeon: 2 rooms and a boss. Start run picks a dungeon for your level.</li>
  <li>You learn spells and higher ranks as you level up, like visiting your class trainer. Arrange them in the <b>Spellbook</b>: any rank in any of your six slots.</li>
  <li>Every kill earns XP, and <b>you always keep it</b>, win or wipe. Higher dungeons give more.</li>
  <li>Leaving the game pauses it. Your run is saved as you go.</li></ul></details>`;

function home() {
  combat = null;
  pauseBtn.hidden = true;
  document.querySelector('#roomName')!.textContent = '';
  document.querySelector('#xp')!.textContent = '';
  const level = levelFromXp(profile.xp).level;
  const last = profile.lastDungeon ? dungeonById(profile.lastDungeon) : null;
  const d = last ?? dungeonForLevel(level);
  const choices = availableDungeons(level);
  menu(`<h2 class="title">Dungeon Healer</h2><p>Five go in. You're the reason they come out.</p>
    ${levelHtml(profile.xp)}`, [
    { id: 'start', label: last ? 'Run again' : 'Start run', sub: `${d.name} · levels ${d.minLevel}–${d.maxLevel}`, onGo: () => startRun(), kind: 'menu' },
    ...(choices.length > 1 ? [{ id: 'select', label: 'Dungeon select', sub: `${choices.length} dungeons open to you`, onGo: dungeonSelect, kind: 'menu' as const }] : []),
    { id: 'inv', label: 'Inventory', sub: `${profile.bag.length} in your bag`, onGo: () => inventory(levelFromXp(profile.xp).level, home), kind: 'menu' },
    { id: 'book', label: 'Spellbook', sub: 'Set up your spell bar', onGo: () => spellbook(levelFromXp(profile.xp).level, home), kind: 'menu' },
    { id: 'talents', label: 'Talents', sub: 'Spend talent points', onGo: talents, kind: 'menu' },
    { id: 'stats', label: 'Stats', onGo: stats, kind: 'menu' },
    { id: 'settings', label: 'Settings', onGo: () => openSettings(home), kind: 'alt' },
  ], 'home');
  document.querySelector('#ov .card')!.insertAdjacentHTML('beforeend', `${HOW_TO_PLAY}<span id="built">${buildLine}</span>`);
}

/** Choose any dungeon open to you. */
function dungeonSelect() {
  const level = levelFromXp(profile.xp).level;
  const best = dungeonForLevel(level);
  menu(`<h2>Dungeon select</h2><p class="hint">Your level: ${level}. Out-levelled dungeons are easy on you, but the fights take as long as ever.</p>`, [
    ...availableDungeons(level).reverse().map(dg => ({
      id: `dg-${dg.id}`,
      label: dg.name,
      sub: `Levels ${dg.minLevel}–${dg.maxLevel}${dg.id === best.id ? ' · suggested' : level > dg.maxLevel ? ' · easy for you' : ''} · ${dg.blurb}`,
      onGo: () => startRun(dg), kind: 'menu' as const,
    })),
    { id: 'back', label: 'Back', onGo: home, kind: 'alt' },
  ], 'select');
}

function talents() {
  menu(`<h2>Talents</h2><p>Spend talent points, earned with XP, on permanent upgrades that make every run stronger.</p>
    <div class="soon">Coming soon</div>`, [{ id: 'back', label: 'Back', onGo: home, kind: 'alt' }]);
}

function stats() {
  const rows: [string, string][] = [
    ['Runs started', String(profile.runsStarted)], ['Bosses defeated', String(profile.bossesDefeated)],
    ['Time in dungeons', formatDuration(account.timeInDungeons)],
  ];
  menu(`<h2>Stats</h2><div class="stats big">${rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('')}</div>
    <p class="hint">Time in dungeons counts every character on this device.</p>`,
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
  menu(`<h2>Welcome back</h2><p>Your run is waiting in ${runDungeon(run).name}, at ${next.name}.</p>${levelHtml(profile.xp, run.totals.xp)}`, [
    { id: 'go', label: `Enter ${next.name.split(' · ')[0]}`, onGo: startRoom },
    { id: 'leave', label: 'Leave with your XP', onGo: leave, kind: 'alt' },
    { id: 'alt', label: 'Home', onGo: home, kind: 'alt' },
  ]);
} else home();
requestAnimationFrame(loop);

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
