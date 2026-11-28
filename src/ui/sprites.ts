// Pixel-art sprite maps, palettes and drawing helpers.
// Each map is a grid of characters: '.' is transparent, any other character indexes the palette.
import type { ClassId, EnemyKind } from '../engine/types';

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
  queen: { map: HUMAN, pal: { h: '#cfe8ff', s: '#d8e8f8', e: '#3ab0ff', b: '#5a8ad8', a: '#3a6ab0', l: '#3a6ab0', f: '#1a3a70' }, px: 4 },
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
