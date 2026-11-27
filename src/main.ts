import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import './ui/style.css';
import { ROOMS, SPELLS } from './data/content';
import { STEP, cast, concede, step } from './engine/combat';
import { newSeed } from './engine/rng';
import { enterRoom, finishRoom, maxRunXp, newRun, type RunState } from './engine/run';
import { addXp, loadProfile, recordRun, saveProfile } from './data/profile';
import { clearRunSave, loadRunSave, saveRun } from './data/runSave';
import type { CombatState, GameEvent, SpellId } from './engine/types';
import { buildFrames, buildSpells, floatText, overlay, overlayOpen, statsHtml, updateHud } from './ui/hud';
import { H, W, drawScene, fxFromEvents, newFx } from './ui/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#cv')!;
canvas.width = W; canvas.height = H;
const cx = canvas.getContext('2d')!;

let run: RunState = newRun(newSeed());
let profile = loadProfile();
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
  const entered = enterRoom(run);
  run = entered.run;
  mount(entered.combat, 0);
  tipUntil = now() + 7;
  saveRun(run, combat, target);
}

/** Show a fight (new, or restored from a save). */
function mount(c: CombatState, t: number) {
  combat = c;
  target = t;
  paused = false;
  fx = newFx();
  acc = 0;
  warnUntil = 0;
  document.querySelector('#roomName')!.textContent = combat.room.name;
  showXp();
  buildFrames(combat, i => (target = i));
  buildSpells(combat.known, castOn);
  pauseBtn.hidden = false;
}

const fighting = () => !!combat && !combat.outcome;

function pause(title = 'Paused') {
  if (!fighting() || paused) return;
  paused = true;
  acc = 0;
  saveRun(run, combat, target);
  const c = combat!;
  const left = c.enemies.filter(e => !e.dead).length;
  overlay(`<h2>${title}</h2><p>${c.room.name}<br>${left} ${left === 1 ? 'enemy' : 'enemies'} left · ${run.totals.xp + c.stats.xp} XP this run</p>
    <p class="hint">The fight is frozen until you carry on.</p>`, 'Resume', () => { paused = false; },
    { label: 'Give up the run', onGo: () => { paused = false; if (combat) { const r = concede(combat); combat = r.state; handle(r.events); } } });
}

function showXp() {
  document.querySelector('#xp')!.textContent = `${run.totals.xp + (combat?.stats.xp ?? 0)} XP this run`;
}

function castOn(spell: SpellId) {
  if (!combat || combat.outcome) return;
  const r = cast(combat, spell, target);
  combat = r.state;
  handle(r.events);
}

function handle(events: GameEvent[]) {
  if (!combat) return;
  fxFromEvents(fx, combat, events);
  for (const e of events) {
    switch (e.type) {
      case 'damage':
        if (e.absorbed) floatText(e.target, `absorb ${e.absorbed}`, '#cfe3ff');
        if (e.amount) floatText(e.target, `-${e.amount}`, '#ff7070');
        break;
      case 'heal': floatText(e.target, e.amount > 0 ? `+${Math.round(e.amount)}` : 'overheal', e.amount > 0 ? '#5ee08a' : '#8a8f99'); break;
      case 'enemyDied': showXp(); break;
      case 'death': floatText(e.target, 'DIED', '#ff4040'); break;
      case 'rejected':
        if (e.reason === 'dead') warn(`${combat.party[target].def.name} is dead. Tap someone else to target them.`, 1.5);
        if (e.reason === 'locked') warn(`${combat.party[target].def.name} has Weakened Soul and can't be shielded yet. Heals still work.`, 1.5);
        if (e.reason === 'oom') warn('Not enough mana! Stop casting for a few seconds to regenerate faster.', 1.5); break;
      case 'enemyCastStart': warn(`⚠ ${combat.enemies[e.enemy].def.name} is winding up ${e.name} on ${combat.party[0].def.name}!`, e.duration); break;
      case 'aoeWarning': warn(`${e.name} incoming! Get Renew on people now.`, e.in); break;
      case 'outcome': { const done = combat; setTimeout(() => finish(done), 400); break; }
    }
  }
}

const xpHtml = () => `<div class="xpbox"><b>+${run.totals.xp} XP</b> this run<span>${profile.xp} XP in total</span></div>`;

function finish(done: CombatState) {
  pauseBtn.hidden = true;
  run = finishRoom(run, done);
  if (run.ended) clearRunSave(); else saveRun(run, null, 0);
  // Bank XP as each room ends, so it's kept whatever happens next.
  profile = addXp(profile, done.stats.xp);
  if (run.ended) profile = recordRun(profile, run.ended === 'won');
  saveProfile(profile);
  const fresh = () => { run = newRun(newSeed()); startRoom(); };
  if (run.ended === 'wiped') {
    const who = done.party[0].hp <= 0 ? `${done.party[0].def.name}, your tank, has fallen.`
      : done.party[4].hp <= 0 ? 'You died, and nobody heals the healer.' : 'You gave up the run.';
    overlay(`<h2>${who === 'You gave up the run.' ? 'Run abandoned' : 'Party wiped'}</h2><p>${who} The run is over, but you keep the XP you earned.</p>${xpHtml()}${statsHtml(done.stats)}`, 'Start a new run', fresh);
  } else if (run.ended === 'won') {
    const boss = done.enemies[0].def.name;
    overlay(`<h2>${boss} defeated!</h2><p>The dungeon is cleared. Your party lives to loot another day.</p>${xpHtml()}${statsHtml(run.totals)}`, 'Start a new run', fresh);
  } else {
    const next = ROOMS[run.room];
    const learn = next.unlock && !run.known.includes(next.unlock) ? SPELLS[next.unlock] : null;
    overlay(`<h2>Room cleared!</h2>${xpHtml()}${statsHtml(done.stats)}${learn ? `<div class="newspell"><b>New spell: ${learn.name}</b><p>${learn.learnText}</p></div>` : ''}`,
      `Enter ${next.name.split(' · ')[0]}`, startRoom);
  }
}

function intro() {
  overlay(`<h2>Dungeon Healer</h2><p>Five go in. You're the reason they come out.</p>
    <ul><li>Your party fights on its own. Your only job is to keep them alive.</li>
    <li><b>Tap a party member</b> to target them, then <b>tap a spell</b> to cast it on them. Your target stays selected.</li>
    <li>If the <b>tank</b> or <b>you</b> die, the party wipes.</li>
    <li>Mana regenerates slowly while you're casting and <b class="manaword">5× faster</b> after 4 seconds without casting. Only heal when it counts.</li>
    <li>Clear 2 rooms and a boss, and learn a new spell after each room.</li>
    <li>Earn XP for every kill (up to ${maxRunXp()} a run). A wipe ends the run, but <b>you always keep your XP</b>.</li></ul>
    ${profile.xp ? `<div class="xpbox"><b>${profile.xp} XP</b> earned so far<span>${profile.runs} run${profile.runs === 1 ? '' : 's'} · ${profile.wins} cleared</span></div>` : ''}
    <span id="built">${buildLine}</span>`, 'Enter the dungeon', startRoom);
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
  drawScene(cx, combat, fx, paused ? 0 : dt, ts / 1000);
  if (combat) {
    // A warning beats the room's tip, which shows for the first few seconds of each room.
    const warning = now() < warnUntil;
    updateHud(combat, target, warning ? warnText : now() < tipUntil ? combat.room.tip : '', warning);
  }
  requestAnimationFrame(loop);
}

const built = new Date(__BUILT_AT__);
const buildLine = `Build ${built.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;

// Test hooks for scripts/shot.py (only with #autotest in the URL).
if (location.hash === '#autotest') Object.assign(globalThis, {
  __combat: () => combat, __run: () => run, __profile: () => profile,
  /** Change the fight for a test, e.g. __set(c => c.enemies.forEach(e => (e.hp = 1))). */
  __set: (fn: (c: CombatState) => void) => { if (combat) { const c = structuredClone(combat); fn(c); combat = c; } },
});

// Pick up and play: leaving the game (swiping away, locking the phone, switching tabs) pauses it and saves the run.
pauseBtn.addEventListener('click', () => pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (!fighting()) persist(); } });
window.addEventListener('pagehide', persist);
function persist() { if (!run.ended && (combat || run.room > 0)) saveRun(run, fighting() ? combat : null, target); }

// Coming back after the phone unloaded the game: carry on exactly where the run was.
const saved = loadRunSave();
if (saved?.combat) {
  run = saved.run;
  mount(saved.combat, saved.target);
  pause('Welcome back');
} else if (saved) {
  run = saved.run;
  const next = ROOMS[run.room];
  overlay(`<h2>Welcome back</h2><p>Your run is waiting at ${next.name}.</p><div class="xpbox"><b>${run.totals.xp} XP</b> this run<span>${profile.xp} XP in total</span></div>`,
    `Enter ${next.name.split(' · ')[0]}`, startRoom);
} else intro();
requestAnimationFrame(loop);

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
