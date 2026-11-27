import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import './ui/style.css';
import { ROOMS, SPELLS } from './data/content';
import { STEP, cast, step } from './engine/combat';
import { newSeed } from './engine/rng';
import { enterRoom, finishRoom, isComplete, newRun, type RunState } from './engine/run';
import type { CombatState, GameEvent, SpellId } from './engine/types';
import { buildFrames, buildSpells, floatText, overlay, statsHtml, updateHud } from './ui/hud';
import { H, W, drawScene, fxFromEvents, newFx } from './ui/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#cv')!;
canvas.width = W; canvas.height = H;
const cx = canvas.getContext('2d')!;

let run: RunState = newRun(newSeed());
let combat: CombatState | null = null;
let active: SpellId = 'mend';
let fx = newFx();
let acc = 0;
let warnText = '', warnUntil = 0;
const now = () => performance.now() / 1000;
const warn = (text: string, seconds: number) => { warnText = text; warnUntil = now() + seconds; };

function startRoom() {
  const entered = enterRoom(run);
  run = entered.run;
  combat = entered.combat;
  active = 'mend';
  fx = newFx();
  acc = 0;
  warnUntil = 0;
  document.querySelector('#roomName')!.textContent = combat.room.name;
  buildFrames(combat, tap);
  buildSpells(combat.known, k => (active = k));
}

function tap(i: number) {
  if (!combat || combat.outcome) return;
  const r = cast(combat, active, i);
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
      case 'death': floatText(e.target, 'DIED', '#ff4040'); break;
      case 'rejected': if (e.reason === 'oom') warn('Not enough mana! Stop casting for a few seconds to regenerate faster.', 1.5); break;
      case 'enemyCastStart': warn(`⚠ ${combat.enemies[e.enemy].def.name} is winding up ${e.name} on ${combat.party[0].def.name}!`, e.duration); break;
      case 'aoeWarning': warn(`${e.name} incoming! Get Rejuvenate on people now.`, e.in); break;
      case 'outcome': { const done = combat; setTimeout(() => finish(done), 400); break; }
    }
  }
}

function finish(done: CombatState) {
  run = finishRoom(run, done);
  if (done.outcome === 'wipe') {
    const who = done.party[0].hp <= 0 ? `${done.party[0].def.name}, your tank, has fallen.` : 'You died, and nobody heals the healer.';
    overlay(`<h2>Party wiped</h2><p>${who}</p>${statsHtml(done.stats)}<p>Tip: keep mana in reserve for the big hits. Casting keeps you on slow regen.</p>`, 'Try the room again', startRoom);
  } else if (isComplete(run)) {
    const boss = done.enemies[0].def.name;
    overlay(`<h2>${boss} defeated!</h2><p>The dungeon is cleared. Your party lives to loot another day.</p>${statsHtml(run.totals)}`, 'Run it again', () => { run = newRun(newSeed()); startRoom(); });
  } else {
    const next = ROOMS[run.room];
    const learn = next.unlock && !run.known.includes(next.unlock) ? SPELLS[next.unlock] : null;
    overlay(`<h2>Room cleared!</h2>${statsHtml(done.stats)}${learn ? `<div class="newspell"><b>New spell: ${learn.name}</b><p>${learn.learnText}</p></div>` : ''}`,
      `Enter ${next.name.split(' · ')[0]}`, startRoom);
  }
}

function intro() {
  overlay(`<h2>Dungeon Healer</h2><p>Five go in. You're the reason they come out.</p>
    <ul><li>Your party fights on its own. Your only job is to keep them alive.</li>
    <li>If the <b>tank</b> or <b>you</b> die, the party wipes.</li>
    <li>Mana regenerates slowly while you're casting and <b class="manaword">5× faster</b> after 4 seconds without casting. Only heal when it counts.</li>
    <li>Clear 2 rooms and a boss, and learn a new spell after each room.</li></ul>`, 'Enter the dungeon', startRoom);
}

let last = 0;
function loop(ts: number) {
  const dt = Math.min(0.1, (ts - last) / 1000 || 0);
  last = ts;
  if (combat && !combat.outcome) {
    acc += dt;
    while (acc >= STEP && !combat.outcome) {
      const r = step(combat);
      combat = r.state;
      handle(r.events);
      acc -= STEP;
    }
  }
  drawScene(cx, combat, fx, dt, ts / 1000);
  if (combat) {
    const warning = now() < warnUntil;
    updateHud(combat, active, warning ? warnText : combat.room.tip, warning);
  }
  requestAnimationFrame(loop);
}

const built = new Date(__BUILT_AT__);
document.querySelector('#built')!.textContent = `Build ${built.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;

// Test hooks for scripts/shot.py (only with #autotest in the URL).
if (location.hash === '#autotest') Object.assign(globalThis, { __combat: () => combat, __run: () => run });

intro();
requestAnimationFrame(loop);

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && import.meta.env.PROD) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
