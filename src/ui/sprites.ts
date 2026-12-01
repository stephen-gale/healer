// Pixel-art sprite maps, palettes and drawing helpers.
// Each map is a grid of characters: '.' is transparent, any other character indexes the palette.
import type { ClassId, EnemyKind, Rarity, Slot } from '../engine/types';
import { RARITY, SLOTS } from '../data/items';
import { DYES } from './icons';

type SpriteMap = readonly string[];
type Palette = Record<string, string>;

const HUMAN: SpriteMap = ['....hhhh....', '...hhhhhh...', '...hsssss...', '...sesses...', '....ssss....', '...bbbbbb...', '..abbbbbba..', '..abbbbbba..', '..s.bbbb.s..', '....bbbb....', '....l..l....', '....l..l....', '....l..l....', '...ff..ff...'];
const GOBLIN: SpriteMap = ['............', '............', 'g..gggg..g..', 'gggggggggg..', '...geggeg...', '....gmmg....', '...cccccc...', '..gccccccg..', '..g.cccc.g..', '....cccc....', '....g..g....', '....g..g....', '...gg..gg...', '............'];
const SHROOM: SpriteMap = ['............', '...rrrrrr...', '..rrwrrrwr..', '.rrrrrrrrrr.', '.rwrrrrrwrr.', 'rrrrrwrrrrrr', '..tttttttt..', '...tettet...', '...tttttt...', '...tmmmmt...', '...tttttt...', '..tt.tt.tt..', '..t..tt..t..', '............'];

const SKELETON: SpriteMap = ['....wwww....', '...wwwwww...', '...wewwew...', '....wwww....', '.....mm.....', '...wwwwww...', '..w.w..w.w..', '..w.wwww.w..', '..w.w..w.w..', '....wwww....', '....w..w....', '....w..w....', '....w..w....', '...ww..ww...'];
const IMP: SpriteMap = ['............', '............', '..h......h..', '..hrrrrrrh..', '...ryrryr...', '...rrmmrr...', 'w..rrrrrr..w', 'ww.rrrrrr.ww', '.wwrrrrrrww.', '...rrrrrr...', '....r..r....', '....r..r....', '...rr..rr...', '............'];
const GOLEM: SpriteMap = ['............', '...gggggg...', '..ggoggogg..', '..gggggggg..', 'gggggggggggg', 'gglggggglggg', 'gglgggggglgg', 'gg.gggggg.gg', 'gg.glllgg.gg', '...gggggg...', '..ggg..ggg..', '..ggg..ggg..', '..ggg..ggg..', '..lll..lll..'];
const WOLF: SpriteMap = ['............', '............', '............', '............', '..........gg', '.........ggg', 'g.......gegg', '.gggggggggmm', '..gggggggggg', '..gdgggggdg.', '..g.g...g.g.', '..g.g...g.g.', '..g.g...g.g.', '............'];
const TREANT: SpriteMap = ['..ll.ll.ll..', '.llllllllll.', '..llbbbbll..', '...bebbeb...', '...bbbbbb...', '..bbbmmbbb..', 'b.bbbbbbbb.b', 'bbbbbbbbbbbb', '..bbbbbbbb..', '...bbbbbb...', '...bb..bb...', '...bb..bb...', '..bbb..bbb..', '.rr......rr.'];
const CRAB: SpriteMap = ['............', '............', '............', 'rr........rr', 'r.r......r.r', '.rr.e..e.rr.', '..rrrrrrrr..', '.rrRRRRRRrr.', 'rrRRRRRRRRrr', '.rrrrrrrrrr.', '.r.r.rr.r.r.', 'r..r....r..r', '............', '............'];
const HARPY: SpriteMap = ['....hhhh....', '...hhhhhh...', '...hsssss...', 'w..sesses..w', 'ww..ssss..ww', 'www.bbbb.www', 'wwwwbbbbwwww', '.wwwbbbbwww.', '..w.bbbb.w..', '....bbbb....', '....l..l....', '....l..l....', '...ll..ll...', '..l.l..l.l..'];
const WISP: SpriteMap = ['............', '.....cc.....', '....cwwc....', '...cwwwwc...', '..cwwewewc..', '..cwwwwwwc..', '..cwwwwwwc..', '...cwwwwc...', '....cwwc....', '...c.cc.c...', '....c..c....', '.....cc.....', '......c.....', '............'];

const CLASS_PAL: Record<ClassId, Palette> = {
  tank: { h: '#7a4a22', s: '#e2b48a', e: '#222', b: '#8f9bb0', a: '#5f6a80', l: '#4a5164', f: '#2a2a33' },
  rogue: { h: '#2b2b2b', s: '#d9a77c', e: '#222', b: '#3d3a32', a: '#2a2822', l: '#2a2822', f: '#141414' },
  mage: { h: '#e9e2ff', s: '#f0c9a8', e: '#222', b: '#4a5bd8', a: '#3443a8', l: '#3443a8', f: '#1d2266' },
  hunter: { h: '#a9652b', s: '#d9a77c', e: '#222', b: '#4f7a36', a: '#3a5c26', l: '#5a4127', f: '#2e2014' },
  healer: { h: '#f2d26b', s: '#f0c9a8', e: '#222', b: '#f2efe6', a: '#cfc8b4', l: '#cfc8b4', f: '#8a7a55' },
};

export const ENEMY_SPRITES: Record<EnemyKind, { map: SpriteMap; pal: Palette; px: number }> = {
  goblin: { map: GOBLIN, pal: { g: '#6fae3c', e: '#ff3b3b', c: '#7a5230', m: '#2b1a10' }, px: 2 },
  shroom: { map: SHROOM, pal: { r: '#c23b5a', w: '#f7e7d2', t: '#e8d3b0', e: '#2a0d14', m: '#7a3348' }, px: 2 },
  ogre: { map: HUMAN, pal: { h: '#2a1d14', s: '#7f9a62', e: '#ff4a2a', b: '#6b4a2e', a: '#7f9a62', l: '#4a3220', f: '#2a1a10' }, px: 4 },
  skeleton: { map: SKELETON, pal: { w: '#e8e2cc', e: '#ff4040', m: '#5a5650' }, px: 2 },
  ghoul: { map: HUMAN, pal: { h: '#3a3a2a', s: '#8aa07a', e: '#ffef60', b: '#4a4a3a', a: '#8aa07a', l: '#3a3a2e', f: '#2a2a20' }, px: 2 },
  lich: { map: HUMAN, pal: { h: '#e8e8f0', s: '#b8c8c0', e: '#7dffb0', b: '#3a2a5a', a: '#2a1f45', l: '#2a1f45', f: '#1a1230' }, px: 4 },
  imp: { map: IMP, pal: { h: '#2b1a10', r: '#d8432a', y: '#ffe14a', m: '#401010', w: '#8a2a1a' }, px: 2 },
  golem: { map: GOLEM, pal: { g: '#4a3a36', o: '#ffb020', l: '#ff6a1a' }, px: 2 },
  overseer: { map: GOLEM, pal: { g: '#2e2422', o: '#ffe04a', l: '#ff4a10' }, px: 4 },
  wolf: { map: WOLF, pal: { g: '#7a7f88', d: '#50545c', e: '#ffd040', m: '#b8bcc4' }, px: 2 },
  treant: { map: TREANT, pal: { l: '#4c8a3a', b: '#6a4a2a', e: '#ffe060', m: '#2a180a', r: '#4a3018' }, px: 2 },
  thornback: { map: TREANT, pal: { l: '#2f6a3a', b: '#4a3a24', e: '#ff8040', m: '#1a1008', r: '#3a2814' }, px: 4 },
  troll: { map: HUMAN, pal: { h: '#d8e8f0', s: '#6aa0b8', e: '#ff5040', b: '#5a4a3a', a: '#6aa0b8', l: '#4a3a2a', f: '#2a2018' }, px: 2 },
  wisp: { map: WISP, pal: { c: '#7fc8ff', w: '#e8f6ff', e: '#1a3a6a' }, px: 2 },
  crab: { map: CRAB, pal: { r: '#c8502a', R: '#e8784a', e: '#111' }, px: 2 },
  tidecaller: { map: HUMAN, pal: { h: '#2a6a6a', s: '#7ab8a8', e: '#e8fff8', b: '#1f5a6a', a: '#2a7a7a', l: '#1a4a5a', f: '#0a2a30' }, px: 2 },
  brinescale: { map: CRAB, pal: { r: '#2a6a5a', R: '#4aa08a', e: '#ffe060' }, px: 4 },
  harpy: { map: HARPY, pal: { h: '#5a3a2a', s: '#d8b090', e: '#ff3030', b: '#6a5a8a', w: '#8a7aa8', l: '#c8a040' }, px: 2 },
  stormling: { map: WISP, pal: { c: '#b0a0ff', w: '#fff8c0', e: '#3a2a8a' }, px: 2 },
  stormlord: { map: HUMAN, pal: { h: '#e8e8ff', s: '#9aa8d8', e: '#fff8a0', b: '#3a3a8a', a: '#fff0a0', l: '#2a2a6a', f: '#14143a' }, px: 4 },
  sentinel: { map: GOLEM, pal: { g: '#3a3f6a', o: '#ffe48a', l: '#9fb4ff' }, px: 2 },
  acolyte: { map: HUMAN, pal: { h: '#1a1030', s: '#8a7ab8', e: '#d8b0ff', b: '#2a1850', a: '#1a1030', l: '#1a1030', f: '#0a0618' }, px: 2 },
  vaelith: { map: HUMAN, pal: { h: '#ffe48a', s: '#c8d0ff', e: '#ffffff', b: '#1e2460', a: '#f2c14a', l: '#141a48', f: '#0a0e2a' }, px: 4 },
  queen: { map: HUMAN, pal: { h: '#cfe8ff', s: '#d8e8f8', e: '#3ab0ff', b: '#5a8ad8', a: '#3a6ab0', l: '#3a6ab0', f: '#1a3a70' }, px: 4 },
  // The longer-run enemies reuse a similar sprite in their own colours (the 3D models are their real look).
  slinger: { map: GOBLIN, pal: { g: '#8ab84a', e: '#ffd040', c: '#5a4a30', m: '#2b1a10' }, px: 2 },
  bat: { map: IMP, pal: { h: '#1a1418', r: '#4a3a44', y: '#ff5040', m: '#1a1014', w: '#2e2430' }, px: 2 },
  fungalking: { map: SHROOM, pal: { r: '#d8a040', w: '#fff0c0', t: '#e8d3b0', e: '#2a0d14', m: '#8a5a20' }, px: 4 },
  skelwarrior: { map: SKELETON, pal: { w: '#d8d0b8', e: '#ffa040', m: '#6a6458' }, px: 2 },
  drowned: { map: HUMAN, pal: { h: '#3a5a50', s: '#7aa098', e: '#c8fff0', b: '#2a4a48', a: '#7aa098', l: '#2a3a38', f: '#1a2a28' }, px: 2 },
  ossin: { map: HUMAN, pal: { h: '#e8e2cc', s: '#8a9a7a', e: '#ff4040', b: '#3a3a30', a: '#8a9a7a', l: '#2a2a22', f: '#1a1a14' }, px: 4 },
  slime: { map: WISP, pal: { c: '#ff7a2a', w: '#ffd060', e: '#401008' }, px: 2 },
  gargoyle: { map: IMP, pal: { h: '#2a2422', r: '#5a4a46', y: '#ffb020', m: '#2a1a14', w: '#3a302c' }, px: 2 },
  scorchwing: { map: IMP, pal: { h: '#2b1a10', r: '#e8602a', y: '#ffe060', m: '#401010', w: '#b03a1a' }, px: 4 },
  spider: { map: CRAB, pal: { r: '#3a2e2a', R: '#5a4a3e', e: '#ff4040' }, px: 2 },
  adder: { map: WOLF, pal: { g: '#5a8a3a', d: '#3a5a2a', e: '#ffe040', m: '#a8c880' }, px: 2 },
  gnarlfang: { map: WOLF, pal: { g: '#8a6a4a', d: '#5a4030', e: '#ff6040', m: '#c8a880' }, px: 4 },
  raider: { map: HUMAN, pal: { h: '#e0c080', s: '#e8c8a8', e: '#2a4a8a', b: '#6a7a8a', a: '#8a6a4a', l: '#4a3a2a', f: '#2a2018' }, px: 2 },
  wraith: { map: WISP, pal: { c: '#a8c8e8', w: '#f0f8ff', e: '#1a2a4a' }, px: 2 },
  brann: { map: HUMAN, pal: { h: '#c8a060', s: '#e8c8a8', e: '#2a4a8a', b: '#5a6a7a', a: '#a8b8c8', l: '#3a3a4a', f: '#1a1a24' }, px: 4 },
  corsair: { map: HUMAN, pal: { h: '#2a1a14', s: '#9ab8a8', e: '#fff0a0', b: '#6a2a2a', a: '#9ab8a8', l: '#2a2a3a', f: '#1a1414' }, px: 2 },
  urchin: { map: SHROOM, pal: { r: '#3a8a4a', w: '#c8f0a0', t: '#5aa060', e: '#102a14', m: '#2a5a30' }, px: 2 },
  bloated: { map: CRAB, pal: { r: '#6a8a5a', R: '#9ab87a', e: '#ffe060' }, px: 4 },
  wasp: { map: IMP, pal: { h: '#1a1a10', r: '#e8c040', y: '#ffffff', m: '#2a2410', w: '#d8d8f0' }, px: 2 },
  archer: { map: HUMAN, pal: { h: '#e8e0a0', s: '#e8d0b0', e: '#3a8a5a', b: '#3a6a4a', a: '#5a8a5a', l: '#2a3a2a', f: '#1a2418' }, px: 2 },
  voltwing: { map: IMP, pal: { h: '#1a1a10', r: '#ffd040', y: '#a8e8ff', m: '#2a2410', w: '#c8d8ff' }, px: 4 },
  paladin: { map: GOLEM, pal: { g: '#8a7a3a', o: '#fff0a0', l: '#ffd060' }, px: 2 },
  stalker: { map: HUMAN, pal: { h: '#1a1020', s: '#5a4a6a', e: '#ff60d0', b: '#2a1838', a: '#1a1020', l: '#1a1020', f: '#0a0610' }, px: 2 },
  nyx: { map: HUMAN, pal: { h: '#2a1848', s: '#6a5a9a', e: '#ffffff', b: '#1a1038', a: '#c8a0ff', l: '#140c2a', f: '#0a0618' }, px: 4 },
};

export interface Box { ox: number; oy: number; w: number; h: number }

/** Draw a sprite with its feet at (x, y). `over` paints every pixel one colour (hit flash, dead grey). */
export function drawSprite(cx: CanvasRenderingContext2D, map: SpriteMap, pal: Palette, x: number, y: number, px: number, flip = false, over?: string): Box {
  const w = map[0].length, h = map.length;
  const ox = Math.round(x - (w * px) / 2), oy = Math.round(y - h * px);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const ch = map[r][c];
    if (ch === '.') continue;
    cx.fillStyle = over ?? pal[ch] ?? '#f0f';
    cx.fillRect(ox + (flip ? w - 1 - c : c) * px, oy + r * px, px, px);
  }
  return { ox, oy, w: w * px, h: h * px };
}

export const drawMember = (cx: CanvasRenderingContext2D, cls: ClassId, x: number, y: number, over?: string) =>
  drawSprite(cx, HUMAN, CLASS_PAL[cls], x, y, 2, false, over);

/** Where each worn item shows on the healer's 12 × 14 sprite: [column, row, palette key] (c cloth, d shade, t trim). */
const GEAR_PIXELS: Record<Slot, [number, number, string][]> = {
  head: [[3, 0, 't'], [4, 0, 'c'], [5, 0, 'c'], [6, 0, 'c'], [7, 0, 'c'], [8, 0, 't'], ...[2, 3, 4, 5, 6, 7, 8, 9].map(c => [c, 1, 'c'] as [number, number, string]),
    [2, 2, 'c'], [3, 2, 'd'], [8, 2, 'd'], [9, 2, 'c'], [2, 3, 'c'], [9, 3, 'c'], [2, 4, 'd'], [3, 4, 'd'], [8, 4, 'd'], [9, 4, 'd']],
  shoulders: [[1, 5, 't'], [2, 5, 'c'], [3, 5, 'c'], [8, 5, 'c'], [9, 5, 'c'], [10, 5, 't'], [1, 6, 'd'], [10, 6, 'd'], [2, 4, 'c'], [9, 4, 'c']],
  chest: [...[5, 6, 7, 8, 9].flatMap(r => [[5, r, 't'], [6, r, 't']] as [number, number, string][]),
    ...[9, 10, 11, 12].flatMap(r => [3, 4, 5, 6, 7, 8].map(c => [c, r, c === 3 || c === 8 ? 'd' : r === 12 ? 't' : 'c'] as [number, number, string]))],
  hands: [[2, 8, 'c'], [9, 8, 'c'], [2, 7, 't'], [9, 7, 't']],
  feet: [[3, 13, 'c'], [4, 13, 'c'], [7, 13, 'c'], [8, 13, 'c'], [3, 12, 'd'], [4, 12, 't'], [7, 12, 't'], [8, 12, 'd']],
  weapon: [],
};

/** You, for the Character screen, wearing your gear in its rarity colours (on a 28 × 30 canvas). */
export function drawDoll(cx: CanvasRenderingContext2D, worn: Partial<Record<Slot, Rarity | null>>) {
  cx.clearRect(0, 0, cx.canvas.width, cx.canvas.height);
  const robe = worn.chest ? DYES[worn.chest] : null;
  // Without a robe you're in a plain undyed tunic.
  const pal = robe ? { ...CLASS_PAL.healer, b: robe.c, a: robe.d, l: robe.d } : { ...CLASS_PAL.healer, b: '#9a8e78', a: '#7a705e', l: '#6a604e' };
  const box = drawSprite(cx, HUMAN, pal, 13, 30, 2);
  for (const slot of SLOTS) {
    const r = worn[slot];
    if (!r || slot === 'weapon') continue;
    const dye = DYES[r];
    for (const [c, row, k] of GEAR_PIXELS[slot]) { cx.fillStyle = dye[k as 'c' | 'd' | 't']; cx.fillRect(box.ox + c * 2, box.oy + row * 2, 2, 2); }
  }
  // A staff only if you carry one: wood, with a gem in its rarity colour.
  if (worn.weapon) {
    const rect = (col: string, x: number, y: number, w: number, h: number) => { cx.fillStyle = col; cx.fillRect(box.ox + x, box.oy + y, w, h); };
    rect('#7a4a22', 21, 4, 2, 24); rect(DYES[worn.weapon].t, 20, 4, 4, 1); rect(RARITY[worn.weapon].colour, 20, 0, 4, 4); rect('#ffffffaa', 21, 1, 1, 1);
  }
}

/** Each class's weapon, drawn over its sprite box. */
export function drawWeapon(cx: CanvasRenderingContext2D, cls: ClassId, { ox, oy }: Box) {
  const rect = (c: string, x: number, y: number, w: number, h: number) => { cx.fillStyle = c; cx.fillRect(ox + x, oy + y, w, h); };
  switch (cls) {
    case 'tank': rect('#b8862e', 19, 12, 5, 9); rect('#e0b850', 20, 13, 3, 7); rect('#ccd', 2, 6, 2, 12); break;
    case 'rogue': rect('#dde', 20, 14, 5, 1); rect('#dde', 0, 14, 4, 1); break;
    case 'mage': rect('#7a5230', 21, 4, 2, 22); rect('#7fe0ff', 20, 2, 4, 4); break;
    case 'hunter': cx.strokeStyle = '#8a5a2a'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(ox + 21, oy + 15, 7, -1.3, 1.3); cx.stroke(); break;
    case 'healer': rect('#c9a24a', 21, 3, 2, 24); rect('#5ee08a', 19, 1, 6, 5); break;
  }
}
