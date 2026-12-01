// TEST: a 3D view of the dungeon scene (Three.js), for every dungeon, switched on in Settings. Everything is built from simple shapes in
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
import { DYES } from './icons';
import { PARTY_POS, W, H, enemyPos, type Fx } from './scene';
import { CLASS_MODEL, instance, modelsVersion, play, settle, tint, want, type Inst } from './models3d';

/** The pixel scene's coordinates (feet, 240 × 150) on the 3D floor. */
const at = ([x, y]: [number, number]) => new Vector3((x - 129) / 19, 0, (y - 110) / 8);
/** Everyone is drawn a bit bigger than the spacing alone would give. */
export const SIZE = 1.35;

// Shared geometry: everything is boxes, cones, cylinders and spheres.
export const BOX = new BoxGeometry(1, 1, 1), SPHERE = new SphereGeometry(1, 16, 12), CONE = new ConeGeometry(1, 1, 12);
export const CYL = new CylinderGeometry(1, 1, 1, 12), RING = new TorusGeometry(0.55, 0.05, 8, 32);

export const mat = (c: string, rough = 0.85, metal = 0) => new MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, transparent: true });
export function part(g: Object3D, geo: BufferGeometry, m: Material, [x, y, z]: number[], [sx, sy, sz]: number[], shadow = true) {
  const p = new Mesh(geo, m);
  p.position.set(x, y, z); p.scale.set(sx, sy, sz);
  p.castShadow = shadow;
  g.add(p);
  return p;
}

interface Figure {
  root: Group; body: Group; mats: MeshStandardMaterial[]; armL?: Object3D; armR?: Object3D; glow?: Mesh; hp?: Mesh; key: string;
  /** Falls over sideways (four legs, blobs) rather than forwards. */
  side?: boolean;
  /** Hovers this high off the floor (wisps, imps, harpies). */
  float?: number;
  /** Arms held out at this angle (ghouls reach, casters raise a staff). */
  reach?: number;
  /** A loaded model (KayKit / Quaternius) with its animations, instead of the built-in shapes. */
  model?: Inst;
  prevFlash?: number;
}

/** A blocky humanoid facing +z: legs, body, arms, head with eyes. Returns the pieces to dress and animate. */
function humanoid(o: { skin: string; body: string; legs: string; scale?: number; robe?: boolean; arms?: string; eyes?: string }) {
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
  const eye = new MeshBasicMaterial({ color: o.eyes ?? '#111' });
  part(body, BOX, eye, [-0.07, 1.15, 0.155], [0.05, 0.06, 0.02], false); part(body, BOX, eye, [0.07, 1.15, 0.155], [0.05, 0.06, 0.02], false);
  root.scale.setScalar((o.scale ?? 1) * SIZE);
  return { root, body, armL, armR, mats: [skin, bodyM, legsM, armsM] };
}

// Gear uses the same cloth dyes as the item icons (softer than the bright rarity colours).
const gearColour = (i: Item | null | undefined, plain: string) => (i ? DYES[i.rarity].c : plain);

/** A wizard's hat: wide brim, tall bent cone, a band in the trim colour. */
export function wizardHat(g: Object3D, cloth: Material, trim: Material, y = 1.29) {
  part(g, CYL, cloth, [0, y, 0], [0.3, 0.03, 0.3]);
  part(g, CONE, cloth, [0, y + 0.17, 0], [0.19, 0.34, 0.19]);
  const tip = part(g, CONE, cloth, [0, y + 0.42, -0.06], [0.1, 0.22, 0.1]); tip.rotation.x = -0.5;
  part(g, CYL, trim, [0, y + 0.05, 0], [0.185, 0.05, 0.185]);
}

/** You on the KayKit mage: hat and staff only when worn, robe, gloves and boots tinted in your gear's dyes. */
function dress(inst: Inst, gear: Equipped) {
  const p = inst.parts, dye = (i: Item | null | undefined) => (i ? DYES[i.rarity].c : null);
  const hat = p.get('Mage_Hat'), staff = p.get('2H_Staff');
  if (hat) { hat.visible = !!gear.head; tint(hat, dye(gear.head)); }
  if (staff) staff.visible = !!gear.weapon;
  tint(p.get('Mage_Body'), dye(gear.chest)); tint(p.get('Mage_Cape'), dye(gear.chest));
  tint(p.get('Mage_ArmLeft'), dye(gear.hands) ?? dye(gear.chest), 0.85); tint(p.get('Mage_ArmRight'), dye(gear.hands) ?? dye(gear.chest), 0.85);
  tint(p.get('Mage_LegLeft'), dye(gear.feet), 0.8); tint(p.get('Mage_LegRight'), dye(gear.feet), 0.8);
}

/** Party members, by class; the healer is dressed in what you're wearing. */
export function member(cls: string, gear: Equipped): Figure {
  const inst = instance(CLASS_MODEL[cls] ?? 'mage');
  if (inst) {
    if (cls === 'healer') dress(inst, gear);
    return { root: inst.root, body: inst.body, mats: inst.mats, model: inst, key: '' };
  }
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
      if (gear.head) wizardHat(f.body, m(gearColour(gear.head, '')), m(DYES[gear.head.rarity].t, 0.4, 0.6));
      if (gear.shoulders) for (const x of [-0.29, 0.29]) part(f.body, SPHERE, m(gearColour(gear.shoulders, '')), [x, 0.93, 0], [0.13, 0.08, 0.13]);
      if (gear.feet) for (const x of [-0.1, 0.1]) part(f.body, BOX, m(gearColour(gear.feet, '')), [x, 0.04, 0.03], [0.13, 0.08, 0.2]);
      if (gear.weapon) {
        part(f.armR, CYL, m('#6b4a2a'), [0, -0.3, 0.05], [0.025, 1.1, 0.025]);
        glow = part(f.armR, SPHERE, new MeshBasicMaterial({ color: RARITY[gear.weapon.rarity].colour }), [0, 0.26, 0.05], [0.07, 0.07, 0.07], false);
      }
      break;
    }
  }
  return { root: f.root, body: f.body, armL: f.armL, armR: f.armR, mats: [...f.mats, ...extra], glow, key: '' };
}

// Enemies. Every kind has its own shape, coloured from its pixel sprite's palette.
type Built = Omit<Figure, 'key' | 'hp'> & { top: number };
export const glowM = (c: string) => new MeshBasicMaterial({ color: c });

/** A four-legged beast facing +z. */
function beast(o: { fur: string; dark: string; eyes: string; scale: number; spikes?: string }): Built {
  const root = new Group(), body = new Group(); root.add(body);
  const fur = mat(o.fur), dark = mat(o.dark);
  part(body, BOX, fur, [0, 0.5, -0.05], [0.42, 0.36, 0.85]);
  part(body, BOX, fur, [0, 0.72, 0.5], [0.32, 0.3, 0.32]);
  part(body, BOX, dark, [0, 0.64, 0.72], [0.16, 0.14, 0.2]);
  for (const x of [-0.11, 0.11]) { part(body, CONE, dark, [x, 0.94, 0.46], [0.06, 0.16, 0.06]); part(body, BOX, glowM(o.eyes), [x, 0.78, 0.665], [0.06, 0.05, 0.02], false); }
  for (const [x, z] of [[-0.14, 0.25], [0.14, 0.25], [-0.14, -0.35], [0.14, -0.35]]) part(body, BOX, dark, [x, 0.17, z], [0.11, 0.34, 0.11]);
  part(body, BOX, fur, [0, 0.6, -0.55], [0.08, 0.08, 0.3]).rotation.x = 0.6;
  if (o.spikes) { const sp = mat(o.spikes); for (let k = 0; k < 5; k++) part(body, CONE, sp, [0, 0.75, 0.3 - k * 0.17], [0.05, 0.22, 0.05]); }
  root.scale.setScalar(o.scale * SIZE);
  return { root, body, mats: [fur, dark], side: true, top: 1.25 };
}

/** A stone construct: blocky body, glowing core and cracks. */
function construct(o: { stone: string; core: string; cracks: string; scale: number; metal?: boolean }): Built {
  const root = new Group(), body = new Group(); root.add(body);
  const stone = mat(o.stone, o.metal ? 0.4 : 0.95, o.metal ? 0.7 : 0);
  part(body, BOX, stone, [-0.13, 0.22, 0], [0.2, 0.44, 0.22]); part(body, BOX, stone, [0.13, 0.22, 0], [0.2, 0.44, 0.22]);
  part(body, BOX, stone, [0, 0.72, 0], [0.62, 0.56, 0.4]);
  part(body, BOX, stone, [0, 1.1, 0.02], [0.3, 0.24, 0.28]);
  const armL = new Group(), armR = new Group(); armL.position.set(-0.42, 0.95, 0); armR.position.set(0.42, 0.95, 0);
  part(armL, BOX, stone, [0, -0.28, 0], [0.22, 0.6, 0.24]); part(armR, BOX, stone, [0, -0.28, 0], [0.22, 0.6, 0.24]);
  body.add(armL, armR);
  const glow = part(body, SPHERE, glowM(o.core), [0, 0.76, 0.2], [0.1, 0.1, 0.04], false);
  const crack = glowM(o.cracks);
  part(body, BOX, crack, [-0.15, 0.6, 0.205], [0.18, 0.03, 0.01], false); part(body, BOX, crack, [0.18, 0.88, 0.205], [0.14, 0.03, 0.01], false);
  for (const x of [-0.07, 0.07]) part(body, BOX, crack, [x, 1.13, 0.165], [0.06, 0.04, 0.01], false);
  root.scale.setScalar(o.scale * SIZE);
  return { root, body, armL, armR, mats: [stone], glow, top: 1.45 };
}

/** A floating ball of light (wisps, stormlings). */
function orb(o: { outer: string; inner: string; scale: number; cloud?: string }): Built {
  const root = new Group(), body = new Group(); root.add(body);
  const outer = new MeshStandardMaterial({ color: o.outer, emissive: o.outer, emissiveIntensity: 0.8, transparent: true, opacity: 0.85 });
  part(body, SPHERE, outer, [0, 0.5, 0], [0.32, 0.32, 0.32]);
  const glow = part(body, SPHERE, glowM(o.inner), [0, 0.5, 0], [0.16, 0.16, 0.16], false);
  if (o.cloud) { const c = mat(o.cloud); for (const [x, y, z] of [[-0.3, 0.6, 0], [0.3, 0.62, 0], [0, 0.8, -0.1], [-0.15, 0.35, 0.1], [0.18, 0.38, -0.1]]) part(body, SPHERE, c, [x, y, z], [0.2, 0.17, 0.2]); }
  for (let k = 0; k < 3; k++) part(body, SPHERE, glowM(o.inner), [Math.cos(k * 2.1) * 0.45, 0.4 + k * 0.1, Math.sin(k * 2.1) * 0.45], [0.04, 0.04, 0.04], false);
  part(body, BOX, glowM('#0a1a3a'), [-0.08, 0.55, 0.3], [0.05, 0.07, 0.02], false); part(body, BOX, glowM('#0a1a3a'), [0.08, 0.55, 0.3], [0.05, 0.07, 0.02], false);
  root.scale.setScalar(o.scale * SIZE);
  return { root, body, mats: [outer], glow, float: 0.6, side: true, top: 1.2 };
}

/** A crab: wide shell, claws, eye stalks. */
function crab(o: { shell: string; light: string; eyes: string; scale: number; barnacles?: boolean }): Built {
  const root = new Group(), body = new Group(); root.add(body);
  const shell = mat(o.shell, 0.6), light = mat(o.light, 0.6);
  part(body, SPHERE, shell, [0, 0.36, 0], [0.48, 0.2, 0.36]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const l = part(body, BOX, light, [s * 0.42, 0.18, -0.15 + k * 0.15], [0.32, 0.05, 0.05]); l.rotation.z = s * 0.6; }
    part(body, BOX, light, [s * 0.35, 0.42, 0.38], [0.1, 0.1, 0.3]);
    part(body, BOX, shell, [s * 0.4, 0.48, 0.6], [0.2, 0.18, 0.22]);
    part(body, BOX, shell, [s * 0.45, 0.6, 0.72], [0.07, 0.07, 0.18]);
    part(body, CYL, light, [s * 0.1, 0.62, 0.22], [0.02, 0.18, 0.02]);
    part(body, SPHERE, glowM(o.eyes), [s * 0.1, 0.72, 0.22], [0.045, 0.045, 0.045], false);
  }
  if (o.barnacles) { const b = mat('#d8d0b0'); for (const [x, z] of [[-0.2, -0.1], [0.15, 0.05], [0.05, -0.2], [-0.05, 0.15]]) part(body, CONE, b, [x, 0.55, z], [0.05, 0.08, 0.05]); }
  root.scale.setScalar(o.scale * SIZE);
  return { root, body, mats: [shell, light], side: true, top: 1.0 };
}

/** A walking tree. */
function tree(o: { bark: string; leaf: string; eyes: string; scale: number; thorns?: string }): Built {
  const root = new Group(), body = new Group(); root.add(body);
  const bark = mat(o.bark), leaf = mat(o.leaf);
  part(body, CYL, bark, [0, 0.55, 0], [0.2, 1.1, 0.2]);
  for (const x of [-0.12, 0.12]) part(body, BOX, bark, [x, 0.08, 0.05], [0.16, 0.16, 0.3]);
  const armL = new Group(), armR = new Group(); armL.position.set(-0.2, 0.85, 0); armR.position.set(0.2, 0.85, 0);
  const al = part(armL, CYL, bark, [-0.12, -0.15, 0], [0.06, 0.55, 0.06]); al.rotation.z = -0.6;
  const ar = part(armR, CYL, bark, [0.12, -0.15, 0], [0.06, 0.55, 0.06]); ar.rotation.z = 0.6;
  body.add(armL, armR);
  for (const [x, y, z, r] of [[0, 1.3, 0, 0.42], [-0.28, 1.15, 0, 0.28], [0.28, 1.18, -0.05, 0.3], [0, 1.55, -0.05, 0.28]]) part(body, SPHERE, leaf, [x, y, z], [r, r * 0.85, r]);
  for (const x of [-0.07, 0.07]) part(body, BOX, glowM(o.eyes), [x, 0.85, 0.2], [0.06, 0.04, 0.02], false);
  if (o.thorns) { const t = mat(o.thorns); for (let k = 0; k < 7; k++) { const a = k * 0.9; const c = part(body, CONE, t, [Math.cos(a) * 0.21, 0.3 + k * 0.1, Math.sin(a) * 0.21], [0.03, 0.14, 0.03]); c.rotation.set(Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4); } }
  root.scale.setScalar(o.scale * SIZE);
  return { root, body, armL, armR, mats: [bark, leaf], top: 1.95 };
}

/** A mushroom creature. */
function mushroom(o: { cap: string; spot: string; stem: string; scale: number }): Built {
  const root = new Group(), body = new Group(); root.add(body);
  const cap = mat(o.cap), stem = mat(o.stem), spot = mat(o.spot);
  part(body, CYL, stem, [0, 0.3, 0], [0.18, 0.6, 0.18]);
  const c = new Mesh(new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap);
  c.position.set(0, 0.55, 0); c.scale.set(0.42, 0.34, 0.42); c.castShadow = true; body.add(c);
  for (const [x, y, z] of [[0.2, 0.75, 0.2], [-0.22, 0.7, 0.15], [0, 0.86, -0.05], [0.25, 0.68, -0.15]]) part(body, SPHERE, spot, [x, y, z], [0.06, 0.03, 0.06]);
  for (const x of [-0.06, 0.06]) part(body, BOX, glowM('#2a0d14'), [x, 0.4, 0.18], [0.04, 0.06, 0.02], false);
  for (const x of [-0.1, 0.1]) part(body, BOX, stem, [x, 0.04, 0.03], [0.1, 0.08, 0.14]);
  root.scale.setScalar(o.scale * SIZE);
  return { root, body, mats: [cap, stem, spot], side: true, top: 1.15 };
}

/** A humanoid with optional extras. */
function person(o: Parameters<typeof humanoid>[0], dress: (f: ReturnType<typeof humanoid>, m: (c: string, r?: number, mt?: number) => MeshStandardMaterial) => Partial<Built> | void): Built {
  const f = humanoid(o);
  const extra: MeshStandardMaterial[] = [];
  const m = (c: string, r?: number, mt?: number) => { const x = mat(c, r, mt); extra.push(x); return x; };
  const more = dress(f, m) ?? {};
  return { root: f.root, body: f.body, armL: f.armL, armR: f.armR, mats: [...f.mats, ...extra], top: 1.6, ...more };
}

const staff = (arm: Object3D, wood: MeshStandardMaterial, tip: string) => {
  part(arm, CYL, wood, [0, -0.3, 0.05], [0.025, 1.0, 0.025]);
  return part(arm, SPHERE, glowM(tip), [0, 0.22, 0.05], [0.08, 0.08, 0.08], false);
};
const wings = (body: Object3D, m: MeshStandardMaterial, span = 0.55, y = 0.85) => {
  for (const s of [-1, 1]) { const w = part(body, BOX, m, [s * (span / 2 + 0.1), y, -0.18], [span, 0.36, 0.03]); w.rotation.set(0, s * 0.5, s * 0.35); }
};
const crown = (body: Object3D, m: Material, y = 1.32, n = 5) => {
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; part(body, CONE, m, [Math.cos(a) * 0.13, y, Math.sin(a) * 0.13], [0.04, 0.14, 0.04], false); }
};

export function build(kind: string): Built {
  const P = (ENEMY_SPRITES[kind as keyof typeof ENEMY_SPRITES]?.pal ?? {}) as Record<string, string>;
  switch (kind) {
    case 'goblin': return person({ skin: P.g, body: P.c, legs: P.m, scale: 0.8, eyes: P.e }, (f, m) => {
      for (const s of [-1, 1]) part(f.body, CONE, f.mats[0], [s * 0.22, 1.18, 0], [0.06, 0.22, 0.06]).rotation.z = -s * 1.2;
      part(f.armR, BOX, m('#bbb', 0.3, 0.8), [0, -0.45, 0.14], [0.04, 0.04, 0.26]);
    });
    case 'ogre': return person({ skin: P.s, body: P.b, legs: P.l, scale: 1.85, eyes: P.e }, (f, m) => {
      part(f.armR, CYL, m('#5a4030'), [0, -0.5, 0.2], [0.06, 0.6, 0.06]).rotation.x = 1.2;
      for (const x of [-0.08, 0.08]) part(f.body, CONE, m('#f0e8d0'), [x, 1.02, 0.16], [0.025, 0.08, 0.025]);
    });
    case 'shroom': return mushroom({ cap: P.r, spot: P.w, stem: P.t, scale: 0.85 });
    case 'skeleton': return person({ skin: P.w, body: P.m, legs: P.w, eyes: P.e }, (f, m) => {
      for (let k = 0; k < 3; k++) part(f.body, BOX, m(P.w), [0, 0.6 + k * 0.1, 0.135], [0.34, 0.03, 0.01], false);
      part(f.armR, BOX, m('#9aa', 0.4, 0.7), [0, -0.45, 0.24], [0.04, 0.04, 0.5]);
    });
    case 'ghoul': return person({ skin: P.s, body: P.b, legs: P.l, eyes: P.e }, () => ({ reach: -1.2 }));
    case 'lich': return person({ skin: P.s, body: P.b, legs: P.l, robe: true, arms: P.a, eyes: P.e, scale: 1.7 }, (f, m) => {
      crown(f.body, m('#e8c050', 0.4, 0.6));
      return { glow: staff(f.armR, m('#3a2a2a'), P.e) };
    });
    case 'imp': return person({ skin: P.r, body: P.r, legs: P.m, scale: 0.7, eyes: P.y }, (f, m) => {
      for (const s of [-1, 1]) part(f.body, CONE, m(P.y), [s * 0.1, 1.33, 0], [0.04, 0.14, 0.04]).rotation.z = -s * 0.3;
      wings(f.body, m(P.w), 0.45);
      part(f.body, CYL, f.mats[1], [0, 0.4, -0.22], [0.025, 0.4, 0.025]).rotation.x = 0.8;
      return { float: 0.35 };
    });
    case 'golem': return construct({ stone: P.g, core: P.o, cracks: P.l, scale: 1.15 });
    case 'overseer': return construct({ stone: P.g, core: P.o, cracks: P.l, scale: 1.45 });
    case 'wolf': return beast({ fur: P.g, dark: P.d, eyes: P.e, scale: 1 });
    case 'treant': return tree({ bark: P.b, leaf: P.l, eyes: P.e, scale: 1 });
    case 'thornback': return tree({ bark: P.b, leaf: P.l, eyes: P.e, scale: 1.45, thorns: '#c8b890' });
    case 'troll': return person({ skin: P.s, body: P.b, legs: P.l, scale: 1.3, eyes: P.e }, (f, m) => {
      part(f.body, BOX, m(P.h), [0, 1.33, -0.03], [0.3, 0.1, 0.28]);
      for (const x of [-0.08, 0.08]) part(f.body, CONE, m('#f0e8d0'), [x, 1.02, 0.16], [0.025, 0.08, 0.025]);
    });
    case 'wisp': return orb({ outer: P.c, inner: P.w, scale: 0.9 });
    case 'stormling': return orb({ outer: P.c, inner: P.w, scale: 0.9, cloud: '#5a5478' });
    case 'crab': return crab({ shell: P.r, light: P.R, eyes: P.e, scale: 1 });
    case 'brinescale': return crab({ shell: P.r, light: P.R, eyes: P.e, scale: 1.8, barnacles: true });
    case 'tidecaller': return person({ skin: P.s, body: P.b, legs: P.l, robe: true, arms: P.a, eyes: P.e }, (f, m) => {
      part(f.body, BOX, m(P.h), [0, 1.25, -0.02], [0.36, 0.24, 0.34]);
      const g = staff(f.armR, m('#c8b070', 0.4, 0.5), P.e);
      for (const x of [-0.06, 0, 0.06]) part(f.armR, CONE, m('#c8b070', 0.4, 0.5), [x, 0.3, 0.05], [0.02, 0.12, 0.02]);
      return { glow: g, reach: -0.3 };
    });
    case 'harpy': return person({ skin: P.s, body: P.b, legs: P.l, eyes: P.e }, (f, m) => {
      wings(f.body, m(P.w), 0.7, 0.9);
      part(f.body, BOX, m(P.h), [0, 1.3, -0.05], [0.34, 0.12, 0.32]);
      return { float: 0.3 };
    });
    case 'stormlord': return person({ skin: P.s, body: P.b, legs: P.l, robe: true, arms: P.b, eyes: P.e, scale: 1.7 }, (f) => {
      crown(f.body, glowM(P.a), 1.34, 6);
      for (const a of [f.armL, f.armR]) part(a, SPHERE, glowM(P.a), [0, -0.45, 0], [0.08, 0.08, 0.08], false);
      return { float: 0.25, reach: -0.5 };
    });
    case 'sentinel': return construct({ stone: P.g, core: P.o, cracks: P.l, scale: 1.2, metal: true });
    case 'acolyte': return person({ skin: P.s, body: P.b, legs: P.l, robe: true, arms: P.a, eyes: P.e }, (f, m) => {
      part(f.body, BOX, m(P.h), [0, 1.25, -0.02], [0.36, 0.26, 0.34]);
      for (const a of [f.armL, f.armR]) part(a, SPHERE, glowM(P.e), [0, -0.45, 0.05], [0.06, 0.06, 0.06], false);
      return { reach: -0.6 };
    });
    case 'queen': return person({ skin: P.s, body: P.b, legs: P.l, robe: true, arms: P.a, eyes: P.e, scale: 1.7 }, (f, m) => {
      crown(f.body, new MeshStandardMaterial({ color: '#cfe8ff', emissive: '#3ab0ff', emissiveIntensity: 0.5 }), 1.34, 7);
      return { glow: staff(f.armR, m('#cfe8ff', 0.2, 0.3), '#9fdcff') };
    });
    case 'vaelith': return person({ skin: P.s, body: P.b, legs: P.l, robe: true, arms: P.b, eyes: P.e, scale: 1.75 }, (f, m) => {
      part(f.body, BOX, m(P.h), [0, 1.25, -0.05], [0.36, 0.22, 0.36]);
      wings(f.body, new MeshStandardMaterial({ color: P.a, emissive: P.a, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }), 0.8, 0.95);
      const halo = new Mesh(RING, glowM(P.a)); halo.position.set(0, 1.5, 0); halo.scale.setScalar(0.35); halo.rotation.x = Math.PI / 2; f.body.add(halo);
      return { glow: staff(f.armR, m('#f2c14a', 0.3, 0.7), '#ffffff'), float: 0.2 };
    });
    default: return person({ skin: Object.values(P)[0] ?? '#a05050', body: '#444', legs: '#333' }, () => {});
  }
}

function enemy(kind: string): Figure {
  const inst = instance(kind);
  const b: Built = inst ? { root: inst.root, body: inst.body, mats: inst.mats, model: inst, float: inst.float, top: inst.height + 0.15 } : build(kind);
  // A health bar over its head (flat, facing the camera).
  const bar = new Group();
  const hpBg = new Mesh(new PlaneGeometry(0.62, 0.09), new MeshBasicMaterial({ color: '#000' }));
  const hp = new Mesh(new PlaneGeometry(0.58, 0.06), new MeshBasicMaterial({ color: '#e04646' }));
  hp.position.z = 0.001;
  bar.add(hpBg, hp);
  bar.position.set(0, b.top + (b.float ?? 0), 0); bar.rotation.y = 0.93;   // undo the enemy's turn so the bar faces the camera
  if (!inst) bar.scale.setScalar(1 / Math.max(1, b.root.scale.x / SIZE) ** 0.5);       // big bosses: don't let the bar balloon
  b.root.add(bar);
  return { ...b, hp, key: '' };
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
  draw(cx: CanvasRenderingContext2D, s: CombatState | null, fx: Fx, dt: number, t: number, theme: SceneTheme, gear: Equipped): void;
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
    s.party.forEach(m => want(CLASS_MODEL[m.def.cls]));
    s.enemies.forEach(e => want(e.def.kind));
    const pk = JSON.stringify(gear) + modelsVersion();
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
    const fk = `${s.room.id}:${s.enemies.map(e => e.def.kind).join(',')}:${modelsVersion()}`;
    if (fk !== foeKey) {
      foes.forEach(f => scene.remove(f.root));
      foes = s.enemies.map(e => enemy(e.def.kind));
      foes.forEach((f, i) => { f.root.position.copy(placeFoe(s, i)); f.root.rotation.y = -0.93; scene.add(f.root); });
      foeKey = fk;
    }
  }

  /** Flash white, lunge, idle, fall when dead. */
  function animate(f: Figure, base: Vector3, t: number, i: number, flash: number, lunge: number, lungeDur: number, dir: number, dead: boolean, dt: number, casting = false) {
    const swing = lunge > 0 ? Math.sin((lunge / lungeDur) * Math.PI) : 0;
    if (f.model) {
      // Models act out their own clips: a short step forward on a melee swing, a flinch when hit, death when dead.
      const m = f.model;
      f.root.position.set(base.x + dir * swing * 0.35, 0, base.z);
      f.body.position.y = dead ? 0 : m.float ? m.float + Math.sin(t * 2.4 + i) * 0.08 : 0;
      if (dead && m.actions.death) { if (m.current !== m.actions.death) play(m, 'death'); }
      else if (dead) {
        // No death clip (the adder): stop moving and roll over onto its side.
        m.mixer.timeScale = 0;
        f.body.rotation.z += (Math.PI / 2 - f.body.rotation.z) * Math.min(1, dt * 6);
      }
      else {
        if (flash > 0 && !(f.prevFlash! > 0) && m.current !== m.actions.attack) play(m, 'hit');
        settle(m, casting ? 'cast' : 'idle');
      }
      f.prevFlash = flash;
      m.mixer.update(dt);
      for (const mat of f.mats) { mat.emissive.set(flash > 0 ? '#ff6050' : m.glow); mat.emissiveIntensity = flash > 0 ? 0.18 : m.glow !== '#000000' ? 0.6 : 0; }
      return;
    }
    f.root.position.set(base.x + dir * swing * 0.6, 0, base.z);
    const hover = f.float ? f.float + Math.sin(t * 2.4 + i) * 0.08 : Math.abs(Math.sin(t * 2.2 + i)) * 0.03;
    f.body.position.y += ((dead ? 0 : hover) - f.body.position.y) * Math.min(1, dt * 8);
    const fall = dead ? Math.PI / 2 : 0;
    if (f.side) f.body.rotation.z += (fall - f.body.rotation.z) * Math.min(1, dt * 6);
    else f.body.rotation.x += (fall - f.body.rotation.x) * Math.min(1, dt * 6);
    const reach = dead ? 0 : f.reach ?? 0;
    if (f.armR) f.armR.rotation.x = reach - swing * 1.6 + (dead ? 0 : Math.sin(t * 2 + i) * 0.08);
    if (f.armL) f.armL.rotation.x = reach - (dead ? 0 : Math.sin(t * 2 + i) * 0.08);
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
            if (party[e.member]?.model) play(party[e.member].model!, 'attack');
            if (!m.def.melee) shoot(at(PARTY_POS[e.member]).add(new Vector3(0.3, 1, 0)), placeFoe(s, e.enemy).add(new Vector3(0, 0.9, 0)), m.def.cls === 'mage' ? '#7fe0ff' : '#e8d27a', 1 / 3);
            break;
          }
          case 'enemyAttack': if (foes[e.enemy]?.model) play(foes[e.enemy].model!, 'attack'); break;
          case 'bigHit': shake = 0.3; if (foes[e.enemy]?.model) play(foes[e.enemy].model!, 'attack'); break;
          case 'bolt': if (foes[e.enemy]?.model) play(foes[e.enemy].model!, 'attack');
            shoot(placeFoe(s, e.enemy).add(new Vector3(-0.3, 1.4, 0)), at(PARTY_POS[e.target]).add(new Vector3(0, 0.9, 0)), '#b04aff', e.travel); break;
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
      // Between fights (Home, menus) the room is empty.
      for (const f of [...party, ...foes]) f.root.visible = !!s;
      if (!s) { [castRing, windUp, ...bubbles, ...hotRings].forEach(o => (o.visible = false)); }
      else rebuild(s, gear);
      // Size the WebGL canvas to the box the pixel canvas fills.
      const w = cv.clientWidth, h = cv.clientHeight;
      if (gl.width !== Math.round(w * renderer.getPixelRatio()) || gl.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

      if (s) {
      for (const tc of torches) { const f = Math.sin(t * 12 + tc.x) * 0.5 + Math.sin(t * 7.3 + tc.x * 2) * 0.3; tc.light.intensity = 6 + f * 1.5; tc.flame.scale.y = 0.24 + f * 0.04; }
      s.party.forEach((m, i) => {
        const f = party[i]; if (!f) return;
        const base = at(PARTY_POS[i]);
        animate(f, base, t, i, fx.flash[i] ?? 0, fx.lunge[i] ?? 0, 0.18, 1, m.hp <= 0, dt, m.def.cls === 'healer' && !!s.cast);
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
        // Bosses have the big bar at the top instead.
        if (f.hp) { f.hp.parent!.visible = !e.dead && !s.room.boss; f.hp.scale.x = Math.max(0.001, e.hp / e.maxHp); f.hp.position.x = -0.29 * (1 - e.hp / e.maxHp); }
        if (e.casting && !e.dead) {
          windUp.visible = true;
          windUp.position.copy(f.root.position).add(new Vector3(-0.5 * f.root.scale.x, 0.6 * f.root.scale.y, 0.2));
          windUp.scale.setScalar(0.18 + Math.sin(t * 20) * 0.04);
          (windUp.material as MeshBasicMaterial).color.set(theme.glow);
        }
      });

      }
      else for (const tc of torches) tc.light.intensity = 6 + Math.sin(t * 12 + tc.x) * 0.8;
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

