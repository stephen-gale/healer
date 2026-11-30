// TEST (with the 3D view): icons, items, reagents and the paper doll as small 3D renders, made from shapes in code.
// Each icon is rendered once into a picture and cached; the paper doll turns slowly. Turned on by the same Settings
// toggle as the 3D scene; with it off (or this file gone) the pixel icons in src/ui/icons.ts are used.
import {
  AmbientLight, Box3, Vector3, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial,
  OctahedronGeometry, PerspectiveCamera, Scene, Shape, SphereGeometry, TorusGeometry, WebGLRenderer, type Object3D,
} from 'three';
import type { Item, Rarity, Slot } from '../engine/types';
import { RARITY, type Equipped } from '../data/items';
import { BOX, CYL, SIZE, build, mat, member, part, wizardHat } from './scene3d';
import { instance, modelsVersion, want, whenLoaded } from './models3d';
import { DYES } from './icons';

const SPHERE = new SphereGeometry(1, 20, 14), OCTA = new OctahedronGeometry(1), HALF = new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const CONE3 = new CylinderGeometry(0, 1, 1, 3);
const shine = (c: string, e = 0.6) => new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.4 });
const metal = (c: string) => mat(c, 0.35, 0.75);

function starShape(points = 5, outer = 0.5, inner = 0.22) {
  const s = new Shape();
  for (let k = 0; k <= points * 2; k++) {
    const r = k % 2 ? inner : outer, a = (k / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
}
function flat(points: [number, number][], m: MeshStandardMaterial) {
  const s = new Shape(); points.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
  const mesh = new Mesh(new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }), m);
  mesh.position.z = -0.06;
  return mesh;
}
const cross = (g: Object3D, m: MeshStandardMaterial, s = 1, [x, y] = [0, 0]) => {
  part(g, BOX, m, [x, y, 0], [0.22 * s, 0.7 * s, 0.18 * s]); part(g, BOX, m, [x, y, 0], [0.7 * s, 0.22 * s, 0.18 * s]);
};
const sparks = (g: Object3D, c: string, n = 5, r = 0.45) => {
  for (let k = 0; k < n; k++) { const a = k * 2.4; part(g, OCTA, shine(c, 1), [Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.15], [0.05, 0.05, 0.05], false); }
};

// Items: one shape per slot, dyed for its rarity (the same dyes as the pixel icons), gems in the rarity colour.
function itemModel(slot: Slot, rarity: Rarity): Object3D {
  const g = new Group(), dye = DYES[rarity], gem = RARITY[rarity].colour;
  const c = mat(dye.c, 0.8), d = mat(dye.d, 0.8), t = metal(dye.t);
  switch (slot) {
    case 'head': {
      // A wizard's hat.
      const hat = new Group(); wizardHat(hat, c, t, 0); hat.scale.setScalar(1.45); hat.position.y = -0.42; g.add(hat);
      part(g, OCTA, shine(gem), [0, -0.3, 0.27], [0.05, 0.06, 0.03]);
      g.rotation.set(0.2, -0.4, 0);
      break;
    }
    case 'shoulders':
      for (const s of [-1, 1]) {
        const pad = new Mesh(HALF, c); pad.scale.set(0.3, 0.26, 0.32); pad.position.set(s * 0.3, -0.05, 0); g.add(pad);
        const rim = new Mesh(new TorusGeometry(0.3, 0.035, 8, 24), t); rim.rotation.x = Math.PI / 2; rim.position.set(s * 0.3, -0.05, 0); g.add(rim);
        part(g, OCTA, shine(gem), [s * 0.3, 0.18, 0.14], [0.05, 0.06, 0.04]);
      }
      g.rotation.set(0.45, -0.35, 0);
      break;
    case 'chest': {
      const robe = new Mesh(new CylinderGeometry(0.22, 0.4, 0.9, 16), c); g.add(robe);
      for (const s of [-1, 1]) { const sl = part(g, BOX, c, [s * 0.32, 0.22, 0], [0.18, 0.42, 0.18]); sl.rotation.z = s * 0.5; }
      part(g, BOX, t, [0, 0, 0.29], [0.08, 0.88, 0.04]);
      part(g, CYL, d, [0, -0.44, 0], [0.4, 0.04, 0.4]);
      part(g, OCTA, shine(gem), [0, 0.32, 0.25], [0.06, 0.07, 0.04]);
      g.rotation.set(0.1, -0.4, 0);
      break;
    }
    case 'weapon': {
      part(g, CYL, mat('#7a4a22'), [0, -0.05, 0], [0.04, 1.0, 0.04]);
      const ring = new Mesh(new TorusGeometry(0.1, 0.03, 8, 20), t); ring.position.y = 0.4; ring.rotation.x = Math.PI / 2; g.add(ring);
      part(g, OCTA, shine(gem, 0.9), [0, 0.55, 0], [0.12, 0.17, 0.12]);
      sparks(g, gem, 3, 0.25);
      g.rotation.set(0, -0.3, -0.75);
      break;
    }
    case 'hands':
      part(g, BOX, c, [0, -0.05, 0], [0.42, 0.42, 0.16]);
      for (let k = 0; k < 4; k++) part(g, BOX, c, [-0.15 + k * 0.1, 0.27, 0], [0.08, 0.24, 0.12]);
      part(g, BOX, c, [-0.26, 0.02, 0.02], [0.1, 0.24, 0.12]).rotation.z = 0.6;
      part(g, BOX, t, [0, -0.3, 0], [0.46, 0.1, 0.2]);
      part(g, CYL, d, [0, -0.43, 0], [0.22, 0.16, 0.12]);
      g.rotation.set(0.1, -0.4, 0);
      break;
    case 'feet':
      part(g, BOX, c, [-0.08, 0.1, 0], [0.24, 0.5, 0.26]);
      part(g, BOX, c, [0.06, -0.2, 0], [0.5, 0.2, 0.28]);
      part(g, BOX, d, [0.06, -0.32, 0], [0.54, 0.05, 0.3]);
      part(g, BOX, t, [-0.08, 0.32, 0], [0.27, 0.07, 0.29]);
      g.rotation.set(0.2, -0.7, 0);
      break;
  }
  return g;
}

// Reagents: a heap of dust or a glowing crystal of essence.
const TINT: Record<string, [string, string]> = {
  faintDust: ['#8a8a9a', '#d8d8e8'], shimmerDust: ['#2f8a45', '#8ff0a0'], radiantDust: ['#1f5ab8', '#8fc8ff'],
  lesserEssence: ['#2f8a45', '#8ff0a0'], greaterEssence: ['#1f5ab8', '#8fc8ff'], prismaticEssence: ['#7a3ab8', '#e0b0ff'],
};
function reagentModel(id: string): Object3D {
  const g = new Group(), [dk, lt] = TINT[id] ?? TINT.faintDust;
  if (id.endsWith('Dust')) {
    const heap = new Mesh(new CylinderGeometry(0.05, 0.5, 0.4, 16), shine(dk, 0.25)); heap.position.y = -0.2; g.add(heap);
    for (let k = 0; k < 9; k++) { const a = k * 2.1, r = 0.1 + (k % 3) * 0.12; part(g, OCTA, shine(lt, 0.7), [Math.cos(a) * r, -0.12 + (2 - (k % 3)) * 0.08, Math.sin(a) * r * 0.6 + 0.1], [0.05, 0.05, 0.05], false); }
    sparks(g, lt, 3, 0.4);
    g.rotation.x = 0.35;
  } else {
    part(g, OCTA, shine(dk, 0.5), [0, 0, 0], [0.3, 0.44, 0.3]).rotation.y = 0.4;
    part(g, OCTA, shine(lt, 1), [0, 0, 0], [0.16, 0.24, 0.16], false);
    sparks(g, lt, 4, 0.42);
  }
  return g;
}

// Everything else: menu, spell and dungeon icons.
function iconModel(name: string): Object3D | null {
  const g = new Group();
  const steel = metal('#c8cfdc'), gold = metal('#f2c14a'), wood = mat('#7a4a22'), green = shine('#5ee08a', 0.7);
  switch (name) {
    case 'swords':
      for (const s of [-1, 1]) {
        const sw = new Group();
        part(sw, BOX, steel, [0, 0.12, 0], [0.08, 0.8, 0.03]); part(sw, BOX, gold, [0, -0.3, 0], [0.3, 0.06, 0.08]); part(sw, BOX, wood, [0, -0.42, 0], [0.07, 0.2, 0.07]);
        sw.rotation.z = s * 0.78; g.add(sw);
      }
      break;
    case 'hearth': part(g, SPHERE, mat('#8a8a9a', 0.9), [0, 0, 0], [0.42, 0.34, 0.25]); { const r = new Mesh(new TorusGeometry(0.15, 0.04, 8, 24), shine('#5ab0ff', 1)); r.position.z = 0.24; g.add(r); } break;
    case 'helm': case 'head': return itemModel('head', name === 'head' ? 'common' : 'rare');
    case 'character': {
      // A portrait: you, head and shoulders, in a plain robe and hat.
      const f = member('healer', { head: { id: '', slot: 'head', rarity: 'rare', level: 1, name: '', stats: {} }, shoulders: null, chest: { id: '', slot: 'chest', rarity: 'rare', level: 1, name: '', stats: {} }, weapon: null, hands: null, feet: null } as unknown as Equipped);
      // Fit the top half (hat to shoulders) to the frame.
      f.root.rotation.y = 0.35; f.root.updateMatrixWorld(true);
      const box = new Box3().setFromObject(f.root), k = 1.05 / ((box.max.y - box.min.y) * 0.5);
      f.root.scale.multiplyScalar(k); f.root.position.y = 0.52 - box.max.y * k; g.add(f.root);
      break;
    }
    case 'shoulders': case 'chest': case 'weapon': case 'hands': case 'feet': return itemModel(name, 'common');
    case 'bag': part(g, SPHERE, mat('#8a5a2a'), [0, -0.08, 0], [0.38, 0.36, 0.34]); part(g, CYL, mat('#6a4020'), [0, 0.3, 0], [0.12, 0.14, 0.12]); part(g, CYL, gold, [0, 0.22, 0], [0.15, 0.04, 0.15]); break;
    case 'book':
      part(g, BOX, mat('#5a3aa8'), [0, 0, -0.04], [0.62, 0.78, 0.1]); part(g, BOX, mat('#f0e6cc'), [0.03, 0, 0.04], [0.56, 0.72, 0.1]);
      part(g, BOX, mat('#5a3aa8'), [0, 0, 0.11], [0.62, 0.78, 0.04]); part(g, OCTA, shine('#f2c14a'), [0, 0, 0.15], [0.1, 0.12, 0.04]);
      g.rotation.set(0.15, -0.45, 0); break;
    case 'talent': case 'star': { const m = new Mesh(starShape(), shine('#f2c14a', name === 'star' ? 0.8 : 0.4)); m.position.z = -0.06; g.add(m); break; }
    case 'chart': ['#e04646', '#5ee08a', '#5ab0ff'].forEach((col, k) => part(g, BOX, shine(col, 0.3), [-0.24 + k * 0.24, -0.4 + (0.25 + k * 0.2) / 2, 0], [0.16, 0.25 + k * 0.2, 0.16])); part(g, BOX, mat('#555'), [0, -0.42, 0], [0.75, 0.04, 0.25]); g.rotation.y = -0.4; break;
    case 'cog': { part(g, CYL, steel, [0, 0, 0], [0.3, 0.14, 0.3]).rotation.x = Math.PI / 2; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; part(g, BOX, steel, [Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], [0.13, 0.13, 0.14]).rotation.z = a; } part(g, CYL, mat('#333'), [0, 0, 0.01], [0.1, 0.16, 0.1]).rotation.x = Math.PI / 2; g.rotation.x = -0.3; break; }
    case 'map': part(g, BOX, mat('#d8c090'), [0, 0, 0], [0.7, 0.55, 0.03]); for (const x of [-0.35, 0.35]) part(g, CYL, mat('#b89a60'), [x, 0, 0], [0.05, 0.6, 0.05]); part(g, BOX, mat('#c03030'), [0.1, 0.05, 0.02], [0.14, 0.03, 0.01]).rotation.z = 0.8; part(g, BOX, mat('#c03030'), [0.1, 0.05, 0.02], [0.14, 0.03, 0.01]).rotation.z = -0.8; g.rotation.set(-0.3, -0.3, 0); break;
    case 'play': g.add(flat([[-0.25, -0.35], [0.38, 0], [-0.25, 0.35]], shine('#5ee08a', 0.5))); break;
    case 'flag': part(g, CYL, wood, [-0.25, 0, 0], [0.03, 0.9, 0.03]); part(g, BOX, mat('#e8e8e8'), [0.02, 0.22, 0], [0.5, 0.34, 0.03]); break;
    case 'door': part(g, BOX, wood, [0, -0.05, 0], [0.5, 0.8, 0.08]); part(g, CYL, wood, [0, 0.35, 0], [0.25, 0.08, 0.25]).rotation.x = Math.PI / 2; part(g, SPHERE, gold, [0.15, -0.05, 0.06], [0.04, 0.04, 0.04]); g.rotation.y = -0.4; break;
    case 'back': g.add(flat([[-0.4, 0], [-0.05, 0.32], [-0.05, 0.12], [0.38, 0.12], [0.38, -0.12], [-0.05, -0.12], [-0.05, -0.32]], mat('#e8d8b0', 0.6))); break;
    case 'tick': { const a = part(g, BOX, green, [-0.15, -0.1, 0], [0.12, 0.38, 0.12]); a.rotation.z = 0.7; const b = part(g, BOX, green, [0.1, 0.02, 0], [0.12, 0.66, 0.12]); b.rotation.z = -0.6; break; }
    // Spells.
    case 'lesser': cross(g, green, 0.75); sparks(g, '#b8ffd0', 3); break;
    case 'mend': cross(g, green, 1.05); sparks(g, '#b8ffd0', 5); break;
    case 'rapid': cross(g, green, 0.85, [0.08, 0]); for (let k = 0; k < 3; k++) part(g, BOX, shine('#f2e14a', 0.8), [-0.32, -0.2 + k * 0.2, 0], [0.24, 0.04, 0.04]); break;
    case 'renewal': for (let k = 0; k < 3; k++) { const r = new Mesh(new TorusGeometry(0.2 + k * 0.1, 0.03, 8, 32, Math.PI * 1.5), green); r.rotation.z = k * 1.2; g.add(r); } part(g, SPHERE, shine('#b8ffd0', 1), [0, 0, 0], [0.08, 0.08, 0.08]); break;
    case 'warding': { const d = new Mesh(HALF, new MeshStandardMaterial({ color: '#cfe3ff', emissive: '#5a8ad8', emissiveIntensity: 0.6, transparent: true, opacity: 0.7 })); d.scale.set(0.45, 0.5, 0.45); d.position.y = -0.2; g.add(d); const r = new Mesh(new TorusGeometry(0.45, 0.04, 8, 32), gold); r.rotation.x = Math.PI / 2; r.position.y = -0.2; g.add(r); g.rotation.x = 0.35; break; }
    case 'plea': { const h = shine('#ff6a8a', 0.6); part(g, SPHERE, h, [-0.13, 0.08, 0], [0.18, 0.18, 0.14]); part(g, SPHERE, h, [0.13, 0.08, 0], [0.18, 0.18, 0.14]); part(g, CONE3, h, [0, -0.16, 0], [0.3, 0.38, 0.14]).rotation.set(Math.PI, 0, 0); sparks(g, '#ffd0dc', 3); break; }
    case 'clarity': part(g, SPHERE, mat('#f0f4ff', 0.3), [0, 0, 0], [0.4, 0.26, 0.2]); part(g, CYL, shine('#3ab0ff', 0.8), [0, 0, 0.14], [0.14, 0.06, 0.14]).rotation.x = Math.PI / 2; part(g, CYL, mat('#111'), [0, 0, 0.17], [0.06, 0.03, 0.06]).rotation.x = Math.PI / 2; break;
    case 'recede': { const f = build('wisp'); f.root.scale.setScalar(0.9); f.root.position.y = -0.45; const ghost = new MeshStandardMaterial({ color: '#a090d8', emissive: '#6a5ab0', emissiveIntensity: 0.5, transparent: true, opacity: 0.6 }); f.root.traverse(o => { if ((o as Mesh).isMesh) (o as Mesh).material = ghost; }); g.add(f.root); break; }
    case 'cleanse': case 'unravel': for (let k = 0; k < 8; k++) part(g, BOX, shine(k % 2 ? '#ffffff' : '#f2e14a', 0.9), [0, 0, 0], [0.05, k % 2 ? 0.55 : 0.85, 0.05]).rotation.z = (k / 8) * Math.PI; part(g, SPHERE, shine('#fff8d0', 1), [0, 0, 0], [0.12, 0.12, 0.12]); break;
    case 'litany': for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + Math.PI / 2; cross(g, green, 0.35, [Math.cos(a) * 0.32, Math.sin(a) * 0.32]); } part(g, SPHERE, shine('#f2e14a', 1), [0, 0, 0], [0.12, 0.12, 0.12]); break;
    case 'scroll': part(g, CYL, mat('#e8d8a8'), [0, 0, 0], [0.18, 0.8, 0.18]).rotation.z = Math.PI / 2.4; part(g, CYL, mat('#c03030'), [0, 0, 0.16], [0.08, 0.04, 0.08]).rotation.x = Math.PI / 2; break;
    case 'enchant': { const w = part(g, CYL, wood, [-0.1, -0.1, 0], [0.04, 0.75, 0.04]); w.rotation.z = -0.7; part(g, OCTA, shine('#b070ff', 1), [0.2, 0.22, 0], [0.13, 0.17, 0.13]); sparks(g, '#e0b0ff', 4, 0.38); break; }
    case 'trophy': { const cup = new Mesh(new CylinderGeometry(0.3, 0.12, 0.4, 20), gold); cup.position.y = 0.12; g.add(cup); for (const s of [-1, 1]) { const h = new Mesh(new TorusGeometry(0.11, 0.03, 8, 16), gold); h.position.set(s * 0.32, 0.14, 0); g.add(h); } part(g, CYL, gold, [0, -0.15, 0], [0.04, 0.18, 0.04]); part(g, BOX, mat('#5a3a1e'), [0, -0.3, 0], [0.34, 0.12, 0.24]); g.rotation.x = 0.2; break; }
    // Dungeons.
    case 'goblin': { const f = build('goblin'); f.root.scale.setScalar(1.15 * SIZE); f.root.position.y = -1.42; g.add(f.root); break; }
    case 'skull': { const b = mat('#e8e2cc', 0.6); part(g, SPHERE, b, [0, 0.06, 0], [0.34, 0.32, 0.32]); part(g, BOX, b, [0, -0.24, 0.05], [0.3, 0.14, 0.24]); for (const x of [-0.12, 0.12]) part(g, SPHERE, mat('#1a1420'), [x, 0.02, 0.26], [0.08, 0.09, 0.06]); g.rotation.y = -0.3; break; }
    case 'flame': part(g, SPHERE, shine('#ff6a1a', 0.9), [0, -0.18, 0], [0.3, 0.3, 0.3]); part(g, CONE3, shine('#ff8a2a', 0.9), [0, 0.12, 0], [0.3, 0.6, 0.3]); part(g, SPHERE, shine('#ffe14a', 1), [0, -0.15, 0.12], [0.15, 0.18, 0.15]); break;
    case 'leaf': part(g, SPHERE, mat('#4c8a3a'), [0, 0.05, 0], [0.24, 0.42, 0.06]).rotation.z = -0.6; part(g, CYL, mat('#3a6a2a'), [0.2, -0.32, 0], [0.025, 0.25, 0.025]).rotation.z = -0.6; break;
    case 'wave': for (let k = 0; k < 3; k++) { const r = new Mesh(new TorusGeometry(0.2, 0.06, 8, 24, Math.PI * 1.3), shine(['#2a7ad8', '#3a9ae8', '#7ac8ff'][k], 0.4)); r.position.set(-0.25 + k * 0.25, -0.1 + k * 0.05, k * 0.05); g.add(r); } break;
    case 'storm': { const cl = mat('#6a6488'); for (const [x, y, r] of [[-0.18, 0.15, 0.2], [0.12, 0.2, 0.24], [0, 0.05, 0.22], [0.28, 0.06, 0.16]]) part(g, SPHERE, cl, [x, y, 0], [r, r * 0.8, r]); const y = shine('#ffe14a', 1); part(g, BOX, y, [0, -0.2, 0.15], [0.07, 0.3, 0.05]).rotation.z = 0.4; part(g, BOX, y, [0.04, -0.38, 0.15], [0.07, 0.24, 0.05]).rotation.z = -0.4; break; }
    case 'snow': for (let k = 0; k < 3; k++) { const arm = new Group(); arm.rotation.z = (k / 3) * Math.PI; part(arm, BOX, shine('#cfe8ff', 0.6), [0, 0, 0], [0.06, 0.9, 0.06]); for (const s of [-1, 1]) for (const y of [-0.28, 0.28]) part(arm, BOX, shine('#cfe8ff', 0.6), [s * 0.06, y + Math.sign(y) * 0.05, 0], [0.04, 0.16, 0.04]).rotation.z = s * Math.sign(y) * -0.7; g.add(arm); } break;
    case 'poor': case 'common': case 'uncommon': case 'rare': case 'epic': case 'legendary': part(g, OCTA, shine(RARITY[name].colour, 0.6), [0, 0, 0], [0.3, 0.42, 0.3]).rotation.y = 0.5; break;
    case 'faintDust': case 'lesserEssence': return reagentModel(name);
    default: return null;
  }
  return g;
}

export interface Icons3d {
  icon(name: string): string | null;
  item(item: Pick<Item, 'slot' | 'rarity'>): string;
  reagent(id: string): string;
  doll(canvas: HTMLCanvasElement, gear: Equipped): void;
  /** A portrait of an enemy's model (for the Guide), once it has loaded. */
  enemy(kind: string): Promise<string | null>;
}

/** One small renderer makes every icon (cached as pictures); another turns the paper doll. */
export function makeIcons3d(): Icons3d {
  const SIZE_PX = 96;
  const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(SIZE_PX, SIZE_PX, false);
  const lights = () => {
    const key = new DirectionalLight('#fff4e0', 2.2); key.position.set(-1.5, 2, 3);
    const rim = new DirectionalLight('#8ab0ff', 1.2); rim.position.set(2, 1, -2);
    return [new AmbientLight('#ffffff', 0.7), key, rim];
  };
  const cam = new PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 0, 2.15); cam.lookAt(0, 0, 0);
  const cache = new Map<string, string>();
  const shot = (key: string, make: () => Object3D | null) => {
    if (cache.has(key)) return cache.get(key)!;
    const obj = make();
    if (!obj) return null;
    const scene = new Scene(); scene.add(...lights(), obj);
    r.render(scene, cam);
    const url = r.domElement.toDataURL();
    cache.set(key, url);
    return url;
  };

  // The paper doll: you in your gear, turning slowly. One loop for whichever doll canvas is on screen.
  const dr = new WebGLRenderer({ antialias: true, alpha: true });
  const dollCam = new PerspectiveCamera(28, 280 / 300, 0.1, 30); dollCam.position.set(0, 1.35, 4.4); dollCam.lookAt(0, 1.0, 0);
  let doll: { canvas: HTMLCanvasElement; scene: Scene; fig: Group; f: ReturnType<typeof member>; gear: Equipped; v: number } | null = null;
  let lastTs = 0;
  const spin = (ts: number) => {
    if (!doll || !doll.canvas.isConnected) { doll = null; return; }
    // Swap in the real model once it has loaded, and keep its idle animation going.
    if (!doll.f.model && modelsVersion() !== doll.v) { const d = doll; doll = null; api.doll(d.canvas, d.gear); return; }
    doll.f.model?.mixer.update(Math.min(0.1, (ts - (lastTs || ts)) / 1000)); lastTs = ts;
    doll.fig.rotation.y = Math.sin(ts / 2600) * 0.55;
    if (!doll.f.model) doll.fig.children[0].position.y = Math.abs(Math.sin(ts / 700)) * 0.02;
    dr.render(doll.scene, dollCam);
    const cx = doll.canvas.getContext('2d')!;
    cx.clearRect(0, 0, doll.canvas.width, doll.canvas.height);
    cx.drawImage(dr.domElement, 0, 0, doll.canvas.width, doll.canvas.height);
    requestAnimationFrame(spin);
  };

  want('mage');
  const portraits = new Map<string, Promise<string | null>>();
  const api: Icons3d = {
    enemy(kind) {
      if (!portraits.has(kind)) portraits.set(kind, whenLoaded(kind).then(ok => {
        const inst = ok ? instance(kind) : null;
        if (!inst) return null;
        // Full body, turned a little towards the camera, mid-idle.
        inst.mixer.update(0.4);
        inst.root.rotation.y = -0.45;
        inst.root.updateMatrixWorld(true);
        const box = new Box3().setFromObject(inst.root), size = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
        const k = 0.92 / Math.max(size.x, size.y, size.z);
        inst.root.scale.multiplyScalar(k); inst.root.position.sub(c.multiplyScalar(k));
        const scene = new Scene(); scene.add(...lights(), inst.root);
        r.render(scene, cam);
        return r.domElement.toDataURL();
      }));
      return portraits.get(kind)!;
    },
    icon: name => shot(`i:${name}`, () => iconModel(name)),
    item: it => shot(`it:${it.slot}:${it.rarity}`, () => itemModel(it.slot, it.rarity))!,
    reagent: id => shot(`r:${id}`, () => reagentModel(id))!,
    doll(canvas, gear) {
      canvas.width = 280; canvas.height = 300;
      canvas.style.imageRendering = 'auto';
      dr.setSize(280, 300, false);
      const scene = new Scene(); scene.add(...lights());
      const v = modelsVersion(), f = member('healer', gear);
      const fig = new Group(); fig.add(f.root); f.root.scale.setScalar(f.model ? 1.35 : 1.3);
      const shadow = new Mesh(new CylinderGeometry(0.5, 0.5, 0.01, 24), new MeshStandardMaterial({ color: '#000', transparent: true, opacity: 0.35 }));
      fig.add(shadow);
      scene.add(fig);
      const first = !doll;
      doll = { canvas, scene, fig, f, gear, v };
      if (first) requestAnimationFrame(spin);
    },
  };
  return api;
}
