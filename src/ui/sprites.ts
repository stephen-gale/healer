// Pixel-art sprite maps, palettes and drawing helpers.
// Each map is a grid of characters: '.' is transparent, any other character indexes the palette.
import type { ClassId, EnemyKind } from '../engine/types';

type SpriteMap = readonly string[];
type Palette = Record<string, string>;

const HUMAN: SpriteMap = ['....hhhh....', '...hhhhhh...', '...hsssss...', '...sesses...', '....ssss....', '...bbbbbb...', '..abbbbbba..', '..abbbbbba..', '..s.bbbb.s..', '....bbbb....', '....l..l....', '....l..l....', '....l..l....', '...ff..ff...'];
const GOBLIN: SpriteMap = ['............', '............', 'g..gggg..g..', 'gggggggggg..', '...geggeg...', '....gmmg....', '...cccccc...', '..gccccccg..', '..g.cccc.g..', '....cccc....', '....g..g....', '....g..g....', '...gg..gg...', '............'];
const SHROOM: SpriteMap = ['............', '...rrrrrr...', '..rrwrrrwr..', '.rrrrrrrrrr.', '.rwrrrrrwrr.', 'rrrrrwrrrrrr', '..tttttttt..', '...tettet...', '...tttttt...', '...tmmmmt...', '...tttttt...', '..tt.tt.tt..', '..t..tt..t..', '............'];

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
