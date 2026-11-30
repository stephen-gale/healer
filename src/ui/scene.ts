// The dungeon scene on the canvas: background, party, enemies, projectiles and particles.
// Purely visual state lives here (flashes, lunges, particles); game state comes from the engine.
import type { CombatState, GameEvent, SceneTheme } from '../engine/types';
import { ENEMY_SPRITES, drawMember, drawSprite, drawWeapon } from './sprites';
import { RARITY } from '../data/items';

export const W = 240, H = 150;

/** Where each party member stands (feet), by party index. */
export const PARTY_POS: [number, number][] = [[122, 112], [104, 96], [78, 124], [72, 94], [40, 110]];
const ENEMY_POS: [number, number][] = [[168, 112], [192, 96], [200, 124], [218, 108]];
const BOSS_POS: [number, number] = [186, 116];
export const enemyPos = (s: CombatState, i: number) => (s.room.boss ? BOSS_POS : ENEMY_POS[i % ENEMY_POS.length]);

interface Particle { x: number; y: number; vx: number; vy: number; life: number; col: string }
interface FloatText { x: number; y: number; text: string; life: number; col?: string }
interface Projectile { x: number; y: number; tx: number; ty: number; t: number; dur: number; col: string }

export interface Fx {
  flash: number[]; lunge: number[];
  enemyFlash: number[]; enemyLunge: number[];
  particles: Particle[]; projectiles: Projectile[]; texts: FloatText[];
  shake: number;
}

export const newFx = (): Fx => ({ flash: [], lunge: [], enemyFlash: [], enemyLunge: [], particles: [], projectiles: [], texts: [], shake: 0 });

const DIRECT_HEALS = ['lesserHeal', 'heal', 'flashHeal'];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function sparkle(fx: Fx, x: number, y: number, col: string, n: number) {
  for (let k = 0; k < n; k++) fx.particles.push({ x: x + rnd(-8, 8), y: y - rnd(4, 28), vx: rnd(-6, 6), vy: rnd(-22, -8), life: rnd(0.5, 0.9), col });
}

/** Turn engine events into visual effects. */
export function fxFromEvents(fx: Fx, s: CombatState, events: GameEvent[]) {
  for (const e of events) {
    switch (e.type) {
      case 'damage': if (e.amount > 0) fx.flash[e.target] = 0.12; break;
      case 'heal': if (DIRECT_HEALS.includes(e.source)) sparkle(fx, ...PARTY_POS[e.target], '#5ee08a', 12); break;
      case 'instant': {
        const [x, y] = PARTY_POS[e.target];
        sparkle(fx, x, y, e.spell === 'shield' ? '#cfe3ff' : '#5ee08a', e.spell === 'shield' ? 10 : 6);
        break;
      }
      case 'memberAttack': {
        const m = s.party[e.member];
        if (m.def.melee) fx.lunge[e.member] = 0.18;
        else {
          const [x, y] = PARTY_POS[e.member], [tx, ty] = enemyPos(s, e.enemy);
          fx.projectiles.push({ x: x + 6, y: y - 16, tx, ty: ty - 16, t: 0, dur: 1 / 3, col: m.def.cls === 'mage' ? '#7fe0ff' : '#e8d27a' });
        }
        break;
      }
      case 'enemyAttack': fx.enemyLunge[e.enemy] = 0.2; break;
      case 'bigHit': fx.enemyLunge[e.enemy] = 0.35; fx.shake = 0.3; break;
      case 'bolt': {
        const [x, y] = enemyPos(s, e.enemy), [tx, ty] = PARTY_POS[e.target];
        fx.projectiles.push({ x: x - 10, y: y - 40, tx, ty: ty - 14, t: 0, dur: e.travel, col: '#b04aff' });
        break;
      }
      case 'loot': {
        const [x, y] = enemyPos(s, e.enemy);
        fx.texts.push({ x, y: y + 12, text: e.item.name, life: 2.6, col: RARITY[e.item.rarity].colour }); // below the enemy, clear of the tip
        break;
      }
      case 'enemyDied': {
        const [x, y] = enemyPos(s, e.enemy);
        fx.texts.push({ x, y: y - (s.room.boss ? 60 : 32), text: `+${e.xp} XP`, life: 1.4 });
        break;
      }
      case 'aoe':
        for (let k = 0; k < 30; k++) fx.particles.push({ x: rnd(30, 140), y: rnd(70, 130), vx: rnd(-10, 10), vy: rnd(-20, -5), life: rnd(0.5, 1), col: '#d07aa0' });
        break;
    }
  }
}

const TORCHES: [number, number][] = [[30, 40], [120, 36], [210, 40]];

function background(cx: CanvasRenderingContext2D, t: number, th: SceneTheme) {
  cx.fillStyle = th.wall; cx.fillRect(0, 0, W, 72);
  for (let y = 0; y < 72; y += 8) for (let x = ((y / 8) % 2) * 8; x < W; x += 16) {
    cx.fillStyle = th.brick; cx.fillRect(x, y, 15, 7);
    cx.fillStyle = th.mortar; cx.fillRect(x, y + 7, 16, 1);
  }
  for (let y = 72; y < H; y += 10) for (let x = 0; x < W; x += 12) {
    cx.fillStyle = (x / 12 + y / 10) % 2 ? th.floorA : th.floorB; cx.fillRect(x, y, 12, 10);
  }
  cx.fillStyle = th.edge; cx.fillRect(0, 70, W, 3);
  for (const [tx, ty] of TORCHES) {
    const f = Math.sin(t * 12 + tx) * 1.2;
    const g = cx.createRadialGradient(tx, ty, 1, tx, ty, 34 + f * 2);
    g.addColorStop(0, `${th.glow}66`); g.addColorStop(1, `${th.glow}00`);
    cx.fillStyle = g; cx.fillRect(tx - 40, ty - 40, 80, 80);
    cx.fillStyle = '#5a3a1e'; cx.fillRect(tx - 1, ty, 3, 8);
    cx.fillStyle = th.flame; cx.fillRect(tx - 2, ty - 4 - f, 5, 5);
    cx.fillStyle = '#fff1a8'; cx.fillRect(tx - 1, ty - 3 - f, 2, 3);
  }
}

const decay = (a: number[], dt: number) => a.forEach((v, i) => (a[i] = Math.max(0, v - dt)));

export function drawScene(cx: CanvasRenderingContext2D, s: CombatState | null, fx: Fx, dt: number, t: number, theme: SceneTheme) {
  cx.save();
  if (fx.shake > 0) { fx.shake -= dt; cx.translate(rnd(-2, 2), rnd(-2, 2)); }
  background(cx, t, theme);
  if (!s) { cx.restore(); return; }
  [fx.flash, fx.lunge, fx.enemyFlash, fx.enemyLunge].forEach(a => decay(a, dt));

  type Ent = { y: number; draw: () => void };
  const ents: Ent[] = [];
  s.party.forEach((m, i) => {
    const [x, y] = PARTY_POS[i];
    ents.push({ y, draw: () => {
      const dead = m.hp <= 0;
      cx.globalAlpha = dead ? 0.3 : 1;
      cx.fillStyle = '#0006'; cx.beginPath(); cx.ellipse(x, y + 1, 9, 3, 0, 0, 7); cx.fill();
      const lunge = fx.lunge[i] ?? 0;
      const lx = x + (lunge > 0 ? Math.sin((lunge / 0.18) * Math.PI) * 6 : 0);
      if (m.def.cls === 'healer' && s.cast) { cx.fillStyle = '#5ee08a33'; cx.beginPath(); cx.ellipse(x, y, 14, 5, 0, 0, 7); cx.fill(); }
      if (m.absorb > 0) { cx.strokeStyle = '#cfe3ffaa'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(lx, y - 14, 12, 17, 0, 0, 7); cx.stroke(); }
      const box = drawMember(cx, m.def.cls, lx, y, (fx.flash[i] ?? 0) > 0 ? '#fff' : dead ? '#666' : undefined);
      drawWeapon(cx, m.def.cls, box);
      cx.globalAlpha = 1;
    } });
  });
  s.enemies.forEach((e, i) => {
    const [x, y] = enemyPos(s, i);
    const spr = ENEMY_SPRITES[e.def.kind];
    ents.push({ y, draw: () => {
      cx.globalAlpha = e.dead ? 0.25 : 1;
      cx.fillStyle = '#0006'; cx.beginPath(); cx.ellipse(x, y + 1, spr.px >= 4 ? 20 : 9, 3, 0, 0, 7); cx.fill();
      const lunge = fx.enemyLunge[i] ?? 0;
      const lx = x - (lunge > 0 ? Math.sin((lunge / 0.2) * Math.PI) * 8 : 0);
      const b = drawSprite(cx, spr.map, spr.pal, lx, y, spr.px, true, (fx.enemyFlash[i] ?? 0) > 0 ? '#fff' : undefined);
      if (e.def.kind === 'ogre') {
        cx.fillStyle = '#5a4030'; cx.fillRect(b.ox - 6, b.oy + 20, 6, 30);
        cx.fillStyle = '#8a8a8a'; cx.fillRect(b.ox - 12, b.oy + 12, 18, 12);
      }
      // Winding up a big hit: a pulsing glow in front of the caster.
      if (e.casting) { cx.fillStyle = `${theme.glow}66`; cx.beginPath(); cx.arc(b.ox - 3, b.oy + b.h * 0.35, 10 + Math.sin(t * 20) * 2, 0, 7); cx.fill(); }
      if (!e.dead) { cx.fillStyle = '#000'; cx.fillRect(lx - 10, b.oy - 5, 20, 3); cx.fillStyle = '#e04646'; cx.fillRect(lx - 10, b.oy - 5, (20 * e.hp) / e.maxHp, 3); }
      cx.globalAlpha = 1;
    } });
  });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());

  for (const p of fx.projectiles) {
    p.t += dt / p.dur;
    const x = p.x + (p.tx - p.x) * Math.min(1, p.t), y = p.y + (p.ty - p.y) * Math.min(1, p.t);
    cx.fillStyle = p.col; cx.fillRect(x - 2, y - 1, 4, 3);
  }
  fx.projectiles = fx.projectiles.filter(p => p.t < 1);
  for (const q of fx.particles) {
    q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    cx.globalAlpha = Math.max(0, q.life); cx.fillStyle = q.col; cx.fillRect(q.x, q.y, 2, 2);
  }
  cx.globalAlpha = 1;
  fx.particles = fx.particles.filter(q => q.life > 0);
  cx.font = '11px "Jersey 10", monospace';
  cx.textAlign = 'center';
  for (const ft of fx.texts) {
    ft.life -= dt; ft.y -= 14 * dt;
    cx.globalAlpha = Math.min(1, Math.max(0, ft.life));
    cx.fillStyle = '#000'; cx.fillText(ft.text, Math.min(W - cx.measureText(ft.text).width / 2 - 2, ft.x) + 1, ft.y + 1);
    cx.fillStyle = ft.col ?? '#f2a541'; cx.fillText(ft.text, Math.min(W - cx.measureText(ft.text).width / 2 - 2, ft.x), ft.y);
  }
  cx.globalAlpha = 1;
  fx.texts = fx.texts.filter(ft => ft.life > 0);
  cx.restore();
}
