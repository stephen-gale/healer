// TEST: a 3D view of the dungeon scene (Three.js), switched on in Settings. Everything is built from simple shapes in
// code: no model files. It reads the same combat state and visual effects as the pixel scene (src/ui/scene.ts), so
// turning it off (or deleting this file and its toggle) leaves the game exactly as it was.
import {
  AmbientLight, BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group,
  HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, Object3D, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, PointLight, RepeatWrapping, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry,
  Vector3, WebGLRenderer, type BufferGeometry, type Material,
} from 'three';
import type { CombatState, GameEvent, Item, SceneTheme } from '../engine/types';
import type { Equipped } from '../data/items';
import { RARITY } from '../data/items';
import { ENEMY_SPRITES } from './sprites';
import { PARTY_POS, W, H, enemyPos, type Fx } from './scene';

/** The pixel scene's coordinates (feet, 240 × 150) on the 3D floor. */
const at = ([x, y]: [number, number]) => new Vector3((x - 129) / 19, 0, (y - 110) / 8);
/** Everyone is drawn a bit bigger than the spacing alone would give. */
const SIZE = 1.35;

// Shared geometry: everything is boxes, cones, cylinders and spheres.
const BOX = new BoxGeometry(1, 1, 1), SPHERE = new SphereGeometry(1, 16, 12), CONE = new ConeGeometry(1, 1, 12);
const CYL = new CylinderGeometry(1, 1, 1, 12), RING = new TorusGeometry(0.55, 0.05, 8, 32);

const mat = (c: string, rough = 0.85, metal = 0) => new MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, transparent: true });
function part(g: Object3D, geo: BufferGeometry, m: Material, [x, y, z]: number[], [sx, sy, sz]: number[], shadow = true) {
  const p = new Mesh(geo, m);
  p.position.set(x, y, z); p.scale.set(sx, sy, sz);
  p.castShadow = shadow;
  g.add(p);
  return p;
}

interface Figure { root: Group; body: Group; mats: MeshStandardMaterial[]; armL?: Object3D; armR?: Object3D; glow?: Mesh; hp?: Mesh; key: string }

/** A blocky humanoid facing +z: legs, body, arms, head with eyes. Returns the pieces to dress and animate. */
function humanoid(o: { skin: string; body: string; legs: string; scale?: number; robe?: boolean; arms?: string }) {
  const root = new Group(), body = new Group();
  root.add(body);
  const skin = mat(o.skin), bodyM = mat(o.body), legsM = mat(o.legs), armsM = o.arms ? mat(o.arms) : bodyM;
  if (o.robe) part(body, CYL, bodyM, [0, 0.36, 0], [0.26, 0.72, 0.22]).scale.set(0.27, 0.72, 0.24);
  else { part(body, BOX, legsM, [-0.1, 0.22, 0], [0.14, 0.44, 0.16]); part(body, BOX, legsM, [0.1, 0.22, 0], [0.14, 0.44, 0.16]); }
  part(body, BOX, bodyM, [0, 0.7, 0], [0.42, 0.46, 0.26]);
  const armL = new Group(), armR = new Group();
  armL.position.set(-0.27, 0.9, 0); armR.position.set(0.27, 0.9, 0);
  part(armL, BOX, armsM, [0, -0.18, 0], [0.12, 0.4, 0.14]); part(armR, BOX, armsM, [0, -0.18, 0], [0.12, 0.4, 0.14]);
  part(armL, BOX, skin, [0, -0.41, 0], [0.11, 0.08, 0.12]); part(armR, BOX, skin, [0, -0.41, 0], [0.11, 0.08, 0.12]);
  body.add(armL, armR);
  part(body, BOX, skin, [0, 1.13, 0], [0.32, 0.32, 0.3]);
  const eye = new MeshBasicMaterial({ color: '#111' });
  part(body, BOX, eye, [-0.07, 1.15, 0.155], [0.05, 0.06, 0.02], false); part(body, BOX, eye, [0.07, 1.15, 0.155], [0.05, 0.06, 0.02], false);
  root.scale.setScalar((o.scale ?? 1) * SIZE);
  return { root, body, armL, armR, mats: [skin, bodyM, legsM, armsM] };
}

const gearColour = (i: Item | null | undefined, plain: string) => (i ? RARITY[i.rarity].colour : plain);

/** Party members, by class; the healer is dressed in what you're wearing. */
function member(cls: string, gear: Equipped): Figure {
  const extra: MeshStandardMaterial[] = [];
  const m = (c: string, r?: number, mt?: number) => { const x = mat(c, r, mt); extra.push(x); return x; };
  let f: ReturnType<typeof humanoid>, glow: Mesh | undefined;
  switch (cls) {
    case 'tank': {
      f = humanoid({ skin: '#e0b48a', body: '#9aa4b0', legs: '#6d7480', scale: 1.15 });
      f.mats[1].metalness = 0.6; f.mats[1].roughness = 0.4;
      part(f.body, BOX, m('#8a929e', 0.4, 0.6), [0, 1.3, 0], [0.36, 0.14, 0.34]);              // helm
      part(f.body, BOX, m('#b8862e', 0.5, 0.3), [-0.36, 0.72, 0.1], [0.08, 0.5, 0.4]);       // shield
      part(f.armR, BOX, m('#ccd', 0.3, 0.8), [0, -0.45, 0.28], [0.05, 0.05, 0.6]);            // sword
      break;
    }
    case 'rogue': {
      f = humanoid({ skin: '#e8c09a', body: '#3b3542', legs: '#2a2630' });
      part(f.body, BOX, m('#2a2630'), [0, 1.24, -0.02], [0.36, 0.24, 0.34]);                  // hood
      part(f.armL, BOX, m('#ddd', 0.3, 0.8), [0, -0.45, 0.16], [0.04, 0.04, 0.3]);
      part(f.armR, BOX, m('#ddd', 0.3, 0.8), [0, -0.45, 0.16], [0.04, 0.04, 0.3]);
      break;
    }
    case 'mage': {
      f = humanoid({ skin: '#f0c8a0', body: '#3d6fc0', legs: '#2e4f8a', robe: true });
      part(f.body, CONE, m('#2e4f8a'), [0, 1.48, 0], [0.22, 0.4, 0.22]);                     // hat
      part(f.armR, CYL, m('#6b4a2a'), [0, -0.3, 0.05], [0.025, 1.0, 0.025]);
      glow = part(f.armR, SPHERE, new MeshBasicMaterial({ color: '#7fe0ff' }), [0, 0.22, 0.05], [0.07, 0.07, 0.07], false);
      break;
    }
    case 'hunter': {
      f = humanoid({ skin: '#d8a878', body: '#5e7a3a', legs: '#4a3a26' });
      const bow = new Mesh(new TorusGeometry(0.32, 0.025, 6, 16, Math.PI), m('#7a5230'));
      bow.position.set(0, -0.4, 0.12); bow.rotation.set(0, Math.PI / 2, Math.PI / 2); bow.castShadow = true;
      f.armL.add(bow);
      part(f.body, BOX, m('#7a5230'), [0.05, 0.8, -0.18], [0.12, 0.36, 0.08]);                // quiver
      break;
    }
    default: {
      // You: the robe is your chest piece, the rest only shows when worn.
      const robe = gearColour(gear.chest, '#8a7a62');
      f = humanoid({ skin: '#f0d0b0', body: robe, legs: robe, robe: true, arms: gearColour(gear.hands, robe) });
      if (gear.head) part(f.body, BOX, m(gearColour(gear.head, '')), [0, 1.25, -0.02], [0.36, 0.24, 0.34]);
      if (gear.shoulders) for (const x of [-0.29, 0.29]) part(f.body, SPHERE, m(gearColour(gear.shoulders, '')), [x, 0.93, 0], [0.13, 0.08, 0.13]);
      if (gear.feet) for (const x of [-0.1, 0.1]) part(f.body, BOX, m(gearColour(gear.feet, '')), [x, 0.04, 0.03], [0.13, 0.08, 0.2]);
      if (gear.weapon) {
        part(f.armR, CYL, m('#6b4a2a'), [0, -0.3, 0.05], [0.025, 1.1, 0.025]);
        glow = part(f.armR, SPHERE, new MeshBasicMaterial({ color: gearColour(gear.weapon, '#fff') }), [0, 0.26, 0.05], [0.07, 0.07, 0.07], false);
      }
      break;
    }
  }
  return { root: f.root, body: f.body, armL: f.armL, armR: f.armR, mats: [...f.mats, ...extra], glow, key: '' };
}

/** Enemies: goblins and an ogre get their own shapes; anything else is a tinted brute. */
function enemy(kind: string, boss: boolean): Figure {
  const pal = Object.values(ENEMY_SPRITES[kind as keyof typeof ENEMY_SPRITES]?.pal ?? { a: '#a05050' });
  const f = kind === 'goblin' ? humanoid({ skin: '#6fae3c', body: '#7a5230', legs: '#4a3020', scale: 0.8 })
    : kind === 'ogre' ? humanoid({ skin: '#8aa060', body: '#5a4030', legs: '#3a2a20', scale: 2.1 })
    : humanoid({ skin: pal[0], body: pal[2] ?? pal[0], legs: pal[3] ?? '#333', scale: boss ? 1.9 : 1 });
  const extra: MeshStandardMaterial[] = [];
  if (kind === 'goblin') {
    const ear = mat('#6fae3c'); extra.push(ear);
    for (const s of [-1, 1]) { const e = part(f.body, CONE, ear, [s * 0.22, 1.18, 0], [0.06, 0.22, 0.06]); e.rotation.z = -s * 1.2; }
    const red = new MeshBasicMaterial({ color: '#ff3b3b' });
    for (const x of [-0.07, 0.07]) part(f.body, BOX, red, [x, 1.15, 0.16], [0.055, 0.065, 0.02], false);
    part(f.armR, BOX, mat('#bbb', 0.3, 0.8), [0, -0.45, 0.14], [0.04, 0.04, 0.26]);
  }
  if (kind === 'ogre') {
    const club = mat('#5a4030'); extra.push(club);
    part(f.armR, CYL, club, [0, -0.5, 0.2], [0.06, 0.6, 0.06]).rotation.x = 1.2;
  }
  // A health bar over its head (flat, facing the camera).
  const bar = new Group();
  const hpBg = new Mesh(new PlaneGeometry(0.62, 0.09), new MeshBasicMaterial({ color: '#000' }));
  const hp = new Mesh(new PlaneGeometry(0.58, 0.06), new MeshBasicMaterial({ color: '#e04646' }));
  hp.position.z = 0.001;
  bar.add(hpBg, hp);
  bar.position.set(0, 1.6, 0); bar.rotation.y = 0.93;   // undo the enemy's turn so the bar faces the camera
  f.root.add(bar);
  return { root: f.root, body: f.body, armL: f.armL, armR: f.armR, mats: [...f.mats, ...extra], hp, key: '' };
}

/** A canvas texture of bricks or floor tiles in the dungeon's colours, nearest-filtered for a pixel feel. */
function tex(draw: (c: CanvasRenderingContext2D) => void, w: number, h: number, rx: number, ry: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = SRGBColorSpace;
  return t;
}

interface Bit { mesh: Mesh; v: Vector3; life: number; max: number }
interface Shot { mesh: Mesh; from: Vector3; to: Vector3; t: number; dur: number }
interface Label { pos: Vector3; text: string; life: number; col?: string }

export interface View3d {
  draw(cx: CanvasRenderingContext2D, s: CombatState, fx: Fx, dt: number, t: number, theme: SceneTheme, gear: Equipped): void;
  events(s: CombatState, events: GameEvent[]): void;
  hide(): void;
}

/** Make the 3D view: a WebGL canvas under the pixel canvas (which then only draws floating text). */
export function view3d(cv: HTMLCanvasElement): View3d {
  const renderer = new WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  const gl = renderer.domElement;
  gl.className = 'gl3d';
  cv.parentElement!.insertBefore(gl, cv);

  const scene = new Scene();
  scene.background = new Color('#0c0a12');
  const camera = new PerspectiveCamera(40, W / H, 0.1, 60);
  const CAM = new Vector3(0, 2.7, 9.2), LOOK = new Vector3(0, 1.25, -0.4);

  scene.add(new HemisphereLight('#9a8cc0', '#1a1222', 0.9), new AmbientLight('#ffffff', 0.25));
  const sun = new DirectionalLight('#fff0dd', 1.4);
  sun.position.set(-3, 8, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6 });
  scene.add(sun);

  // The room: floor, back wall, and three torches with flickering lights (made once; recoloured per dungeon).
  const floorM = new MeshStandardMaterial({ roughness: 0.95 }), wallM = new MeshStandardMaterial({ roughness: 0.95 });
  const floor = new Mesh(new PlaneGeometry(26, 14), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.z = 1; floor.receiveShadow = true;
  const wall = new Mesh(new PlaneGeometry(26, 7), wallM);
  wall.position.set(0, 3.5, -3.6); wall.receiveShadow = true;
  scene.add(floor, wall);
  const flameM = new MeshBasicMaterial({ color: '#f2a541' });
  const torches = [-5, 0, 5].map(x => {
    const g = new Group();
    part(g, BOX, mat('#5a3a1e'), [0, 0, 0], [0.1, 0.4, 0.1]);
    const flame = part(g, CONE, flameM, [0, 0.32, 0], [0.1, 0.24, 0.1], false);
    const light = new PointLight('#f2a541', 6, 7, 1.6);
    light.position.set(0, 0.4, 0.4);
    g.add(light);
    g.position.set(x, 2.4, -3.5);
    scene.add(g);
    return { flame, light, x };
  });
  let themeKey = '';
  const setTheme = (th: SceneTheme) => {
    const k = JSON.stringify(th);
    if (k === themeKey) return;
    themeKey = k;
    floorM.map = tex(c => { c.fillStyle = th.floorA; c.fillRect(0, 0, 24, 20); c.fillStyle = th.floorB; c.fillRect(0, 0, 12, 10); c.fillRect(12, 10, 12, 10); }, 24, 20, 13, 7);
    wallM.map = tex(c => {
      c.fillStyle = th.mortar; c.fillRect(0, 0, 32, 16);
      c.fillStyle = th.brick; c.fillRect(0, 0, 15, 7); c.fillRect(16, 0, 15, 7); c.fillRect(8, 8, 15, 7); c.fillRect(-8, 8, 15, 7); c.fillRect(24, 8, 15, 7);
    }, 32, 16, 13, 7);
    floorM.needsUpdate = wallM.needsUpdate = true;
    flameM.color.set(th.flame);
    torches.forEach(tc => tc.light.color.set(th.glow));
  };

  // Figures are rebuilt when the room (enemies) or your gear changes.
  let party: Figure[] = [], foes: Figure[] = [], partyKey = '', foeKey = '';
  const castRing = new Mesh(RING, new MeshBasicMaterial({ color: '#5ee08a', transparent: true, opacity: 0.8 }));
  castRing.rotation.x = -Math.PI / 2;
  const bubbles = PARTY_POS.map(() => {
    const b = new Mesh(SPHERE, new MeshBasicMaterial({ color: '#cfe3ff', transparent: true, opacity: 0.18, depthWrite: false }));
    b.scale.set(0.55, 0.8, 0.55);
    scene.add(b);
    return b;
  });
  const hotRings = PARTY_POS.map(() => {
    const r = new Mesh(new TorusGeometry(0.35, 0.025, 6, 24), new MeshBasicMaterial({ color: '#5ee08a', transparent: true, opacity: 0.7 }));
    r.rotation.x = -Math.PI / 2;
    scene.add(r);
    return r;
  });
  const windUp = new Mesh(SPHERE, new MeshBasicMaterial({ color: '#f2a541', transparent: true, opacity: 0.6 }));
  scene.add(castRing, windUp);

  const bits: Bit[] = [], shots: Shot[] = [], labels: Label[] = [];
  let shake = 0;
  const bitM = new Map<string, MeshBasicMaterial>();
  const bitMat = (c: string) => { let m = bitM.get(c); if (!m) { m = new MeshBasicMaterial({ color: c, transparent: true }); bitM.set(c, m); } return m; };
  const sparkle = (p: Vector3, c: string, n: number) => {
    for (let k = 0; k < n; k++) {
      const mesh = new Mesh(BOX, bitMat(c));
      mesh.scale.setScalar(0.06);
      mesh.position.set(p.x + (Math.random() - 0.5) * 0.6, p.y + Math.random() * 1.4, p.z + (Math.random() - 0.5) * 0.4);
      scene.add(mesh);
      bits.push({ mesh, v: new Vector3((Math.random() - 0.5) * 0.4, 0.8 + Math.random() * 0.8, 0), life: 0.9, max: 0.9 });
    }
  };
  const shoot = (from: Vector3, to: Vector3, c: string, dur: number) => {
    const mesh = new Mesh(SPHERE, bitMat(c));
    mesh.scale.setScalar(0.09);
    scene.add(mesh);
    shots.push({ mesh, from, to, t: 0, dur });
  };
  const DIRECT = ['lesserHeal', 'heal', 'flashHeal'];

  const placeFoe = (s: CombatState, i: number) => at(enemyPos(s, i));

  function rebuild(s: CombatState, gear: Equipped) {
    const pk = JSON.stringify(gear);
    if (pk !== partyKey) {
      party.forEach(f => scene.remove(f.root));
      party = s.party.map(m => member(m.def.cls, gear));
      party.forEach((f, i) => {
        f.root.position.copy(at(PARTY_POS[i]));
        f.root.rotation.y = 0.93;
        scene.add(f.root);
      });
      partyKey = pk;
    }
    const fk = `${s.room.id}:${s.enemies.map(e => e.def.kind).join(',')}`;
    if (fk !== foeKey) {
      foes.forEach(f => scene.remove(f.root));
      foes = s.enemies.map(e => enemy(e.def.kind, !!s.room.boss));
      foes.forEach((f, i) => { f.root.position.copy(placeFoe(s, i)); f.root.rotation.y = -0.93; scene.add(f.root); });
      foeKey = fk;
    }
  }

  /** Flash white, lunge, idle, fall when dead. */
  function animate(f: Figure, base: Vector3, t: number, i: number, flash: number, lunge: number, lungeDur: number, dir: number, dead: boolean, dt: number) {
    const swing = lunge > 0 ? Math.sin((lunge / lungeDur) * Math.PI) : 0;
    f.root.position.set(base.x + dir * swing * 0.6, 0, base.z);
    f.body.position.y = dead ? 0 : Math.abs(Math.sin(t * 2.2 + i)) * 0.03;
    const fall = dead ? Math.PI / 2 : 0;
    f.body.rotation.x += (fall - f.body.rotation.x) * Math.min(1, dt * 6);
    if (f.armR) f.armR.rotation.x = -swing * 1.6 + (dead ? 0 : Math.sin(t * 2 + i) * 0.08);
    if (f.armL) f.armL.rotation.x = dead ? 0 : -Math.sin(t * 2 + i) * 0.08;
    for (const m of f.mats) {
      m.emissive.set(flash > 0 ? '#ff6050' : '#000000');
      m.emissiveIntensity = flash > 0 ? 0.45 : 0;
      m.opacity = dead ? 0.45 : 1;
    }
  }

  return {
    events(s, events) {
      if (!party.length) return;
      for (const e of events) {
        switch (e.type) {
          case 'heal': if (DIRECT.includes(e.source)) sparkle(at(PARTY_POS[e.target]), '#5ee08a', 14); break;
          case 'instant': sparkle(at(PARTY_POS[e.target]), e.spell === 'shield' ? '#cfe3ff' : '#5ee08a', 10); break;
          case 'memberAttack': {
            const m = s.party[e.member];
            if (!m.def.melee) shoot(at(PARTY_POS[e.member]).add(new Vector3(0.3, 1, 0)), placeFoe(s, e.enemy).add(new Vector3(0, 0.9, 0)), m.def.cls === 'mage' ? '#7fe0ff' : '#e8d27a', 1 / 3);
            break;
          }
          case 'bigHit': shake = 0.3; break;
          case 'bolt': shoot(placeFoe(s, e.enemy).add(new Vector3(-0.3, 1.4, 0)), at(PARTY_POS[e.target]).add(new Vector3(0, 0.9, 0)), '#b04aff', e.travel); break;
          case 'aoe': for (let k = 0; k < 5; k++) sparkle(at(PARTY_POS[k]), '#d07aa0', 6); break;
          case 'loot': labels.push({ pos: placeFoe(s, e.enemy).add(new Vector3(0, -0.3, 0.6)), text: e.item.name, life: 2.6, col: RARITY[e.item.rarity].colour }); break;
          case 'enemyDied': labels.push({ pos: placeFoe(s, e.enemy).add(new Vector3(0, s.room.boss ? 4.2 : 1.9, 0)), text: `+${e.xp} XP`, life: 1.4 }); break;
        }
      }
    },

    draw(cx, s, fx, dt, t, theme, gear) {
      gl.style.display = '';
      // The pixel scene decays these as it draws; this view does it instead.
      for (const a of [fx.flash, fx.lunge, fx.enemyFlash, fx.enemyLunge]) a.forEach((v, i) => (a[i] = Math.max(0, v - dt)));
      setTheme(theme);
      rebuild(s, gear);
      // Size the WebGL canvas to the box the pixel canvas fills.
      const w = cv.clientWidth, h = cv.clientHeight;
      if (gl.width !== Math.round(w * renderer.getPixelRatio()) || gl.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

      for (const tc of torches) { const f = Math.sin(t * 12 + tc.x) * 0.5 + Math.sin(t * 7.3 + tc.x * 2) * 0.3; tc.light.intensity = 6 + f * 1.5; tc.flame.scale.y = 0.24 + f * 0.04; }
      s.party.forEach((m, i) => {
        const f = party[i]; if (!f) return;
        const base = at(PARTY_POS[i]);
        animate(f, base, t, i, fx.flash[i] ?? 0, fx.lunge[i] ?? 0, 0.18, 1, m.hp <= 0, dt);
        bubbles[i].visible = m.absorb > 0 && m.hp > 0;
        bubbles[i].position.set(f.root.position.x, 0.75 * f.root.scale.y, f.root.position.z);
        hotRings[i].visible = !!m.hot && m.hp > 0;
        hotRings[i].position.set(base.x, 0.2 + ((t * 0.6 + i * 0.3) % 1) * 1.2, base.z);
        if (f.glow) f.glow.scale.setScalar(0.07 + (m.def.cls === 'healer' && s.cast ? 0.03 + Math.sin(t * 14) * 0.015 : 0));
      });
      const me = party[party.length - 1];
      castRing.visible = !!s.cast && !!me && s.party[s.party.length - 1].hp > 0;
      if (me) { castRing.position.set(me.root.position.x, 0.03, me.root.position.z); castRing.rotation.z = t * 2; }
      windUp.visible = false;
      s.enemies.forEach((e, i) => {
        const f = foes[i]; if (!f) return;
        animate(f, placeFoe(s, i), t, i + 5, fx.enemyFlash[i] ?? 0, fx.enemyLunge[i] ?? 0, 0.2, -1, e.dead, dt);
        if (f.hp) { f.hp.parent!.visible = !e.dead; f.hp.scale.x = Math.max(0.001, e.hp / e.maxHp); f.hp.position.x = -0.29 * (1 - e.hp / e.maxHp); }
        if (e.casting && !e.dead) {
          windUp.visible = true;
          windUp.position.copy(f.root.position).add(new Vector3(-0.5 * f.root.scale.x, 0.6 * f.root.scale.y, 0.2));
          windUp.scale.setScalar(0.18 + Math.sin(t * 20) * 0.04);
          (windUp.material as MeshBasicMaterial).color.set(theme.glow);
        }
      });

      // Sparkles rise and fade; shots fly; text floats up.
      for (const b of bits) { b.life -= dt; b.mesh.position.addScaledVector(b.v, dt); (b.mesh.material as MeshBasicMaterial).opacity = 1; b.mesh.scale.setScalar(0.06 * Math.max(0, b.life / b.max)); if (b.life <= 0) scene.remove(b.mesh); }
      bits.splice(0, bits.length, ...bits.filter(b => b.life > 0));
      for (const sh of shots) { sh.t += dt / sh.dur; sh.mesh.position.lerpVectors(sh.from, sh.to, Math.min(1, sh.t)); sh.mesh.position.y += Math.sin(Math.min(1, sh.t) * Math.PI) * 0.4; if (sh.t >= 1) scene.remove(sh.mesh); }
      shots.splice(0, shots.length, ...shots.filter(sh => sh.t < 1));

      camera.position.copy(CAM);
      if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * 0.12; camera.position.y += (Math.random() - 0.5) * 0.12; }
      camera.lookAt(LOOK);
      renderer.render(scene, camera);

      // Floating text on the pixel canvas, which is otherwise see-through now.
      cx.clearRect(0, 0, W, H);
      cx.font = '11px "Jersey 10", monospace'; cx.textAlign = 'center';
      for (const l of labels) {
        l.life -= dt; l.pos.y += 0.5 * dt;
        const p = l.pos.clone().project(camera);
        const x = Math.min(W - cx.measureText(l.text).width / 2 - 2, ((p.x + 1) / 2) * W), y = ((1 - p.y) / 2) * H;
        cx.globalAlpha = Math.min(1, Math.max(0, l.life));
        cx.fillStyle = '#000'; cx.fillText(l.text, x + 1, y + 1);
        cx.fillStyle = l.col ?? '#f2a541'; cx.fillText(l.text, x, y);
      }
      cx.globalAlpha = 1;
      labels.splice(0, labels.length, ...labels.filter(l => l.life > 0));
    },

    hide() {
      gl.style.display = 'none';
    },
  };
}

