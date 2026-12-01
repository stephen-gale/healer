// 3D models from the free CC0 packs (KayKit for the party and skeletons, Quaternius for the monsters), built into
// public/models/*.glb by scripts/build-models.mjs. Each has up to five clips: idle, attack, hit, death, cast.
// Models load in the background; until one arrives (or if it can't, e.g. the game opened as a file) the built-in
// shapes in scene3d.ts stand in.
import { AnimationMixer, Box3, Group, LoopOnce, Vector3, type AnimationAction, type Material, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Party classes → models. */
export const CLASS_MODEL: Record<string, string> = { tank: 'knight', rogue: 'rogue', mage: 'mage', hunter: 'hunter', healer: 'mage' };

/** How tall each model stands in the scene (world units). The party is about 1.9. */
const HEIGHT: Record<string, number> = {
  knight: 1.9, rogue: 1.8, hunter: 1.8, mage: 1.85,
  goblin: 1.5, shroom: 1.15, ogre: 3.1, skeleton: 1.85, ghoul: 1.9, lich: 3.0, imp: 1.3, golem: 2.2, overseer: 3.1,
  wolf: 1.6, treant: 2.2, thornback: 3.1, troll: 2.3, wisp: 1.4, queen: 3.0, crab: 1.4, tidecaller: 1.9, brinescale: 3.0,
  harpy: 1.9, stormling: 1.5, stormlord: 3.0, sentinel: 2.1, acolyte: 1.9, vaelith: 3.2,
  slinger: 1.5, bat: 1.1, fungalking: 2.6, skelwarrior: 1.95, drowned: 1.85, ossin: 3.1, slime: 1.1, gargoyle: 1.5,
  scorchwing: 2.8, spider: 1.2, adder: 1.0, gnarlfang: 2.9, raider: 2.0, wraith: 1.6, brann: 2.7, corsair: 1.9,
  urchin: 1.1, bloated: 2.8, wasp: 1.2, archer: 1.85, voltwing: 2.6, paladin: 2.0, stalker: 1.9, nyx: 3.0,
};
/** Colour fixes: the rat's black coat becomes wolf grey. */
const RECOLOUR: Record<string, [string, string][]> = { wolf: [['241f21', '#7d828c']] };
/** Skin tones for the character pack, which leaves skin near-black for you to set. */
const SKIN: Record<string, string> = { raider: '#e0b48f', brann: '#d9a57e', corsair: '#c98f68', archer: '#f0c9a6' };
/** A soft glow for models that would vanish in a dark room. */
const GLOW: Record<string, string> = { wisp: '#3b4f9a', stormling: '#4a3f8a', acolyte: '#3a2466', bat: '#4a3a5a', spider: '#7a5a48', wraith: '#2f4a6a', stalker: '#3a2a12', nyx: '#2a1f55' };

/** Flyers hover. */
const FLOAT: Record<string, number> = {
  imp: 0.5, wisp: 0.4, stormling: 0.5, brinescale: 0.3, bat: 0.7, gargoyle: 0.5, scorchwing: 0.4, wraith: 0.4, bloated: 0.3,
  wasp: 0.6, voltwing: 0.4,
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, GLTF | 'loading' | 'failed'>();
let version = 0;
/** Bumps whenever a model finishes loading, so the scene knows to swap it in. */
export const modelsVersion = () => version;

/** Resolves when a model has loaded (true) or can't be (false). */
export function whenLoaded(key: string): Promise<boolean> {
  want(key);
  return new Promise(res => {
    const check = () => { const g = cache.get(key); if (g === 'failed' || g === undefined) res(false); else if (g !== 'loading') res(true); else setTimeout(check, 100); };
    check();
  });
}

/** Start loading a model (once). */
export function want(key: string) {
  if (cache.has(key) || !(key in HEIGHT)) return;
  cache.set(key, 'loading');
  loader.loadAsync(`models/${key}.glb`).then(g => { cache.set(key, g); version++; }, () => cache.set(key, 'failed'));
}

export interface Inst {
  root: Group;
  /** Sways and hovers; the model sits inside. */
  body: Group;
  mixer: AnimationMixer;
  actions: Partial<Record<'idle' | 'attack' | 'hit' | 'death' | 'cast', AnimationAction>>;
  mats: MeshStandardMaterial[];
  /** Named parts (e.g. Mage_Hat) to show, hide or recolour. */
  parts: Map<string, Object3D>;
  height: number;
  float: number;
  /** Resting emissive colour (black unless the model glows). */
  glow: string;
  current?: AnimationAction;
}

/** A fresh copy of a loaded model, scaled and standing on the floor, facing +z. Null until it's loaded. */
export function instance(key: string): Inst | null {
  want(key);
  const g = cache.get(key);
  if (!g || typeof g === 'string') return null;
  const model = cloneSkinned(g.scene) as Group;
  const mats: MeshStandardMaterial[] = [];
  const parts = new Map<string, Object3D>();
  model.traverse(o => {
    if (o.name) parts.set(o.name, o);
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.frustumCulled = false; // skinned meshes' bounds don't follow their animation
    const own = (m: Material) => {
      const c = m.clone() as MeshStandardMaterial;
      c.transparent = true;
      for (const [from, to] of RECOLOUR[key] ?? []) if (c.color.getHexString() === from) c.color.set(to);
      if (SKIN[key] && c.name === 'Skin') c.color.set(SKIN[key]);
      mats.push(c);
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
  });
  // Scale to height and stand on the floor.
  const box = new Box3().setFromObject(model), size = box.getSize(new Vector3());
  const tall = Math.max(size.y, key === 'wolf' ? size.z * 0.6 : 0) || 1;
  const k = HEIGHT[key] / tall;
  model.scale.multiplyScalar(k);
  model.position.y = -box.min.y * k;
  const root = new Group(), body = new Group();
  body.add(model); root.add(body);
  const mixer = new AnimationMixer(model);
  const actions: Inst['actions'] = {};
  for (const clip of g.animations) {
    const a = mixer.clipAction(clip);
    if (clip.name !== 'idle' && clip.name !== 'cast') { a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; }
    actions[clip.name as keyof Inst['actions']] = a;
  }
  const inst: Inst = { root, body, mixer, actions, mats, parts, height: HEIGHT[key], float: FLOAT[key] ?? 0, glow: GLOW[key] ?? '#000000' };
  play(inst, 'idle');
  mixer.update(Math.random() * 2); // so a pack doesn't move in step
  return inst;
}

/** Switch to a clip (fading over a moment). One-shot clips return to idle when they finish, except death. */
export function play(inst: Inst, name: keyof Inst['actions'], fade = 0.15) {
  const next = inst.actions[name] ?? (name === 'cast' ? inst.actions.idle : undefined);
  if (!next || next === inst.current && name !== 'attack' && name !== 'hit') return;
  next.reset().play();
  if (inst.current && inst.current !== next) inst.current.crossFadeTo(next, fade, false);
  inst.current = next;
}

/** After a one-shot clip ends, go back to idle (or cast). */
export function settle(inst: Inst, base: 'idle' | 'cast') {
  const c = inst.current;
  if (!c || c === inst.actions.death) return;
  const oneShot = c !== inst.actions.idle && c !== inst.actions.cast;
  if (oneShot ? !c.isRunning() : c !== (inst.actions[base] ?? inst.actions.idle)) play(inst, base, 0.25);
}

/** Paint a part in a dye colour (null restores its own texture). The mage's robe texture is dark navy, so a
 * multiplied tint can't reach light colours: worn gear is painted flat in its dye instead. */
export function tint(part: Object3D | undefined, colour: string | null, shade = 1) {
  if (!part) return;
  part.traverse(o => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    for (const m of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as MeshStandardMaterial[]) {
      if (!('ownMap' in m.userData)) m.userData.ownMap = m.map;
      m.map = colour ? null : m.userData.ownMap;
      m.color.set(colour ?? '#ffffff');
      if (colour) m.color.multiplyScalar(shade);
      m.needsUpdate = true;
    }
  });
}
