import { RARITY } from '../data/items';
import { REAGENTS } from '../data/enchants';
import type { Item, Rarity, Slot } from '../engine/types';

// Pixel-art icons for buttons, WoW-inspired (a hearthstone for Home, a bag for Inventory, a purple spellbook…).
// Each is a 12 × 12 grid: '.' is transparent, other characters index the icon's palette. Drawn as crisp SVG.

type Icon = { map: string[]; pal: Record<string, string> };

const STEEL = { S: '#d8dde8', s: '#9aa3b5', G: '#f2c14a', b: '#7a4a22', o: '#c9861e' };

export const ICONS: Record<string, Icon> = {
  // Crossed swords: into the dungeon
  swords: {
    map: ['S..........S', 'SS........SS', '.SS......SS.', '..SS....SS..', '...SS..SS...', '....SSSS....', '....SSSS....', '...GG..GG...', '..GGb..bGG..', '...b....b...', '..o......o..', '............'],
    pal: STEEL,
  },
  // Hearthstone: home
  hearth: {
    map: ['............', '....ssss....', '..ssssssss..', '.sssssssssS.', '.ssbbbbbbsS.', '.ssb.cc.bsS.', '.ssb.cc.bsS.', '.ssbbbbbbsS.', '.sssssssssS.', '..sssssssS..', '....SSSS....', '............'],
    pal: { s: '#9aa3b5', S: '#5a6070', b: '#3ab0ff', c: '#cfefff' },
  },
  // Helm: character
  helm: {
    map: ['............', '....kkkk....', '...kKKKKk...', '..kKKKKKKk..', '..kKkkkkKk..', '..kKk..kKk..', '..kKk..kKk..', '..kKKKKKKk..', '...kKyyKk...', '....kyyk....', '............', '............'],
    pal: { k: '#4a5164', K: '#a8b0c0', y: '#f2c14a' },
  },
  // Backpack: inventory
  bag: {
    map: ['............', '....dddd....', '...d....d...', '....yyyy....', '...LLLLLL...', '..LLLLLLLL..', '.LLLLLLLLLL.', '.LLLLyyLLLL.', '.LLLLyyLLLL.', '.LLLLLLLLLL.', '..LDDDDDDL..', '............'],
    pal: { L: '#9a6630', D: '#5a3a1a', d: '#4a2a14', y: '#f2c14a' },
  },
  // Purple spellbook
  book: {
    map: ['............', '.PPPPPPPPP..', '.PppppppPw..', '.PpGGGGpPw..', '.PpG..GpPw..', '.PpGGGGpPw..', '.PppppppPw..', '.PppGGppPw..', '.PppppppPw..', '.PPPPPPPPw..', '..wwwwwwww..', '............'],
    pal: { P: '#4a2a7a', p: '#8a54d8', G: '#f2c14a', w: '#e8dcc0' },
  },
  // Golden star: talents
  talent: {
    map: ['.....yy.....', '.....yy.....', '....yYYy....', 'yyyyYWWYyyyy', '.yyYWWWWYyy.', '..yYWWWWYy..', '...YWWWWY...', '..yYYyyYYy..', '..yy....yy..', '.yy......yy.', '.y........y.', '............'],
    pal: { y: '#d88a1e', Y: '#ffd27a', W: '#fff6d8' },
  },
  // Bar chart: stats
  chart: {
    map: ['............', '........gg..', '........gg..', '.....bb.gg..', '.....bb.gg..', '..rr.bb.gg..', '..rr.bb.gg..', '..rr.bb.gg..', '..rr.bb.gg..', '..rr.bb.gg..', '.kkkkkkkkkk.', '............'],
    pal: { r: '#e04646', b: '#3ab0ff', g: '#5ee08a', k: '#c8b8a0' },
  },
  // Cog: settings
  cog: {
    map: ['....kkkk....', '....kkkk....', '.kk.kkkk.kk.', '.kkkkkkkkkk.', '..kkk..kkk..', 'kkkk....kkkk', 'kkkk....kkkk', '..kkk..kkk..', '.kkkkkkkkkk.', '.kk.kkkk.kk.', '....kkkk....', '....kkkk....'],
    pal: { k: '#a8b0c0' },
  },
  // Treasure map: dungeon select
  map: {
    map: ['............', '.TTTTTTTTTT.', '.TmmmmmmmmT.', '.Tmdmmmmm.T.', '.Tmmdmmmm.T.', '.Tmmmdmmx.x.', '.Tmmmmddmx..', '.Tmmmmmmx.x.', '.Tmmmmmmmm..', '.TmmmmmmmmT.', '.TTTTTTTTTT.', '............'],
    pal: { T: '#9a6630', m: '#e8d3a0', d: '#7a5230', x: '#e04646' },
  },
  // Green arrow: resume
  play: {
    map: ['............', '..g.........', '..ggg.......', '..ggggg.....', '..ggggggg...', '..gggggggGg.', '..gggggggGg.', '..ggggggg...', '..ggggg.....', '..ggg.......', '..g.........', '............'],
    pal: { g: '#5ee08a', G: '#bff5cf' },
  },
  // White flag: give up
  flag: {
    map: ['.b..........', '.bwwwwwww...', '.bwwwwwwww..', '.bwwwwwwwww.', '.bwwwwwwww..', '.bwwwwwww...', '.b..........', '.b..........', '.b..........', '.b..........', 'bbb.........', '............'],
    pal: { b: '#9a6630', w: '#f2efe6' },
  },
  // Wooden door: leave
  door: {
    map: ['...dddddd...', '..dDDDDDDd..', '.dDDdDDdDDd.', '.dDDdDDdDDd.', '.dDDdDDdDDd.', '.dDDdDDdDDd.', '.dDDdDDdyDd.', '.dDDdDDdDDd.', '.dDDdDDdDDd.', '.dDDdDDdDDd.', '.dDDdDDdDDd.', '.dddddddddd.'],
    pal: { d: '#4a2a14', D: '#8a5a2a', y: '#f2c14a' },
  },
  // Arrow: back
  back: {
    map: ['............', '............', '....k.......', '...kk.......', '..kkkkkkkkk.', '.kkkkkkkkkk.', '.kkkkkkkkkk.', '..kkkkkkkkk.', '...kk.......', '....k.......', '............', '............'],
    pal: { k: '#c8b8a0' },
  },
  // Tick: done
  tick: {
    map: ['............', '..........gg', '.........ggg', '........ggg.', '.......ggg..', 'gg....ggg...', 'ggg..ggg....', '.gggggg.....', '..gggg......', '...gg.......', '............', '............'],
    pal: { g: '#5ee08a' },
  },
  // Spells
  // Lesser Mend: a small green cross
  lesser: {
    map: ['............', '............', '....gGGg....', '....GWWG....', '.gGGGWWGGGg.', '.GWWWWWWWWG.', '.GWWWWWWWWG.', '.gGGGWWGGGg.', '....GWWG....', '....gGGg....', '............', '............'],
    pal: { g: '#2f8a45', G: '#5ee08a', W: '#d8ffe4' },
  },
  // Mend: a great golden cross
  mend: {
    map: ['....yYYy....', '....YWWY....', '....YWWY....', 'yYYYYWWYYYYy', 'YWWWWWWWWWWY', 'YWWWWWWWWWWY', 'yYYYYWWYYYYy', '....YWWY....', '....YWWY....', '....YWWY....', '....yYYy....', '............'],
    pal: { y: '#c9861e', Y: '#ffd27a', W: '#fff6d8' },
  },
  // Rapid Mend: a bolt of light
  rapid: {
    map: ['.......YY...', '......YWY...', '.....YWY....', '....YWY.....', '...YWWYYYY..', '..YWWWWWWY..', '..YYYYWWY...', '.....YWY....', '....YWY.....', '...YWY......', '...YY.......', '............'],
    pal: { Y: '#ffd27a', W: '#fffbe8' },
  },
  // Renewal: circling green arrows (healing over time)
  renewal: {
    map: ['............', '....gggg....', '..gg....gG..', '.g.......GG.', '.g......GGG.', 'g...........', '...........g', '.GGG......g.', '.GG.......g.', '..Gg....gg..', '....gggg....', '............'],
    pal: { g: '#5ee08a', G: '#bff5cf' },
  },
  // Word of Warding: a blue shield with a holy mark
  warding: {
    map: ['............', '.bbbbbbbbbb.', '.bBBBBBBBBb.', '.bBBByyBBBb.', '.bByyyyyyBb.', '.bBBByyBBBb.', '.bBBByyBBBb.', '..bBBBBBBb..', '..bBBBBBBb..', '...bBBBBb...', '....bBBb....', '.....bb.....'],
    pal: { b: '#1f4f8a', B: '#6fb4ff', y: '#ffe9a8' },
  },
  // A rolled scroll (the Guide)
  scroll: {
    map: ['............', '.bbbbbbbbb..', 'bPPPPPPPPPb.', '.bpppppppppb', '..pkkkkkkp..', '..pppppppp..', '..pkkkkkp...', '..pppppppp..', '..pkkkkkkp..', '.bppppppppb.', 'bPPPPPPPPPb.', '.bbbbbbbbb..'],
    pal: { b: '#7a5a2a', P: '#e8d0a0', p: '#d8bc84', k: '#7a5a3a' },
  },
  // Desperate Plea: a heart with a cross
  plea: {
    map: ['............', '.rr....rr...', 'rRRr..rRRr..', 'rRRRrrRRRr..', 'rRRRWWRRRr..', 'rRRWWWWRRr..', '.rRRWWRRr...', '..rRWWRr....', '...rRRr.....', '....rr......', '............', '............'],
    pal: { r: '#8a1a2a', R: '#d84a5a', W: '#fff0d8' },
  },
  // Inner Clarity: a glowing eye
  clarity: {
    map: ['............', '.....y......', '..y..y..y...', '...y...y....', '..bbbbbbb...', '.bwwwwwwwb..', 'bwwwBBBwwwb.', 'bwwBBkBBwwb.', '.bwwBBBwwb..', '..bbbbbbb...', '...y...y....', '..y..y..y...'],
    pal: { y: '#ffe48a', b: '#3a2a6a', w: '#e8e0ff', B: '#6a8aff', k: '#101030' },
  },
  // Enchanting: a rod with a glowing rune at its tip
  enchant: {
    map: ['........pp..', '.......pPPp.', '......pPWWPp', '.......pPPp.', '......wwpp..', '.....ww.....', '....ww......', '...ww.......', '..ww........', '.ww.........', 'ww..........', 'w...........'],
    pal: { p: '#7a3ab8', P: '#c88aff', W: '#ffffff', w: '#c8a040' },
  },
  // A gold cup
  trophy: {
    map: ['............', '.yyyyyyyyyy.', 'yyYYYYYYYyyy', 'y.yYWYYYYy.y', 'y.yYWYYYYy.y', '.yyYYYYYYyy.', '...yYYYYy...', '....yYYy....', '.....yy.....', '....yYYy....', '...yyyyyy...', '...dddddd...'],
    pal: { y: '#c8901a', Y: '#f2c14a', W: '#fff4c0', d: '#7a5a2a' },
  },
  // Recede: a fading figure
  recede: {
    map: ['....pppp....', '...pPPPPp...', '...pPWWPp...', '...pPPPPp...', '....pPPp....', '..p.pPPp.p..', '.p..pPPp..p.', '....pPPp....', '...p.pp.p...', '..p..pp..p..', '.p...p.p..p.', 'p..........p'],
    pal: { p: '#4a3a6a', P: '#8a7ab8', W: '#d8ccf0' },
  },
  // Cleanse Blight: a green drop being washed clean
  cleanse: {
    map: ['.....w......', '....wWw.....', '....wWw.....', '...wWWWw....', '...wWWWw..g.', '..wWWgWWw.gG', '..wWgGgWw..g', '..wWWgWWw...', '...wWWWw....', '....www..g..', '........gGg.', '.........g..'],
    pal: { w: '#3a7ab8', W: '#9fd8ff', g: '#2f8a45', G: '#a8f0b8' },
  },
  // Unravel: a broken rune ring
  unravel: {
    map: ['....mmmm....', '..mm....mm..', '.m..y..y..m.', '.m...yy...m.', 'm...y..y...m', 'm..........m', '............', 'm..........m', '.m...yy...m.', '.m..y..y..m.', '..mm....mm..', '....mmmm....'],
    pal: { m: '#a335ee', y: '#ffe9a8' },
  },
  // Litany of Mending: five small crosses in a ring
  litany: {
    map: ['.....y......', '....yWy.....', '.y...y...y..', 'yWy.....yWy.', '.y.........y', '............', '..y.....y...', '.yWy...yWy..', '..y.....y...', '.....y......', '....yWy.....', '.....y......'],
    pal: { y: '#ffd27a', W: '#fff6d8' },
  },
  // Dungeons
  goblin: {
    map: ['............', 'g..gggggg..g', 'gg.gggggg.gg', '.gggggggggg.', '..grrggrrg..', '..gggggggg..', '...gmmmmg...', '...gwgwgg...', '....gggg....', '...cccccc...', '..cccccccc..', '............'],
    pal: { g: '#6fae3c', r: '#ff3b3b', m: '#2b1a10', w: '#f2efe6', c: '#7a5230' },
  },
  skull: {
    map: ['............', '...wwwwww...', '..wwwwwwww..', '.wwwwwwwwww.', '.ww..ww..ww.', '.wwe.ww.eww.', '.wwwwwwwwww.', '..www..www..', '...wwwwww...', '...w.ww.w...', '...wwwwww...', '............'],
    pal: { w: '#e8e2cc', e: '#7dffb0' },
  },
  flame: {
    map: ['.....r......', '.....rr.....', '....rrr.....', '....rrrr.r..', '...rroorrr..', '..rrooorrr..', '..rroyyorr..', '.rrooyyoorr.', '.rroyyyyorr.', '.rroyyyyorr.', '..rroooorr..', '...rrrrrr...'],
    pal: { r: '#d8432a', o: '#ff7a2a', y: '#ffe14a' },
  },
  leaf: {
    map: ['........GGG.', '......GGgggG', '.....GgggggG', '....GgggbggG', '...GgggbgggG', '..GgggbgggG.', '..GggbgggG..', '.GggbgggG...', '.GgbggGG....', '.GbGGG......', '.b..........', 'b...........'],
    pal: { G: '#2f6a3a', g: '#5aa04a', b: '#c8e8a0' },
  },
  star: {
    map: ['.....y......', '.....y......', '....yYy.....', '....yYy.....', 'yyyyYWYyyyy.', '.yyYWWWYyy..', '..yyYWYyy...', '...yYyYy....', '..yYy.yYy...', '..yy...yy...', '.y.......y..', '............'],
    pal: { y: '#f2c14a', Y: '#ffe48a', W: '#ffffff' },
  },
  wave: {
    map: ['............', '............', '....bbbb....', '..bbBBBBb...', '.bBBWWBBBb..', 'bBBW..WBBBb.', 'bBW....BBBBb', '.......bBBBb', 'b.bb.bb.bBBb', 'BbBBbBBbBBBB', 'BBBBBBBBBBBB', '............'],
    pal: { b: '#1f6a8a', B: '#4ab0d8', W: '#e8fbff' },
  },
  storm: {
    map: ['...gggg.....', '.ggGGGGgg...', 'gGGGGGGGGg..', 'gGGGGGGGGGg.', '.gggggggggg.', '.....yY.....', '....yY......', '...yYYYy....', '.....yY.....', '....yY......', '...yY.......', '...y........'],
    pal: { g: '#5a5a7a', G: '#9a9ab8', y: '#f2c14a', Y: '#fff0a0' },
  },
  snow: {
    map: ['.....c......', '...c.c.c....', '....ccc.....', '.c...c...c..', '..c..c..c...', 'cccccWccccc.', '..c..c..c...', '.c...c...c..', '....ccc.....', '...c.c.c....', '.....c......', '............'],
    pal: { c: '#9fe0ff', W: '#ffffff' },
  },
};

// TEST: with the 3D view on, icons are small 3D renders (src/ui/icons3d.ts), set here once that module has loaded.
let in3d: import('./icons3d').Icons3d | null = null;
export const setIcons3d = (h: typeof in3d) => { in3d = h; };
/** A 3D portrait of an enemy (null with 3D off or before its model loads). */
export const enemyPortrait = (kind: string) => in3d?.enemy(kind) ?? Promise.resolve(null);
const frameStyle = (frame?: string) => (frame ? ` style="border-color:${frame};box-shadow:inset 0 0 0 1px ${frame}55,0 0 6px ${frame}66"` : '');
const pic = (url: string, frame?: string) => `<span class="icof"${frameStyle(frame)} aria-hidden="true"><img class="ico ico3d" src="${url}" alt=""></span>`;

/** The icon as an inline SVG (one rect per run of same-coloured pixels). */
export function iconSvg(name: string): string {
  const url = in3d?.icon(name);
  if (url) return pic(url);
  const icon = ICONS[name] ?? (name === 'character' ? ICONS.helm : undefined);
  return icon ? framed(icon) : '';
}

/** Draw an icon in its frame; `frame` colours the frame's border (rarity for items). */
function framed(icon: Icon, frame?: string): string {
  let rects = '';
  icon.map.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) w++;
      if (ch !== '.' && icon.pal[ch]) rects += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${icon.pal[ch]}"/>`;
      x += w;
    }
  });
  // In a dark framed square, like a WoW action-bar icon.
  return `<span class="icof"${frame ? ` style="border-color:${frame};box-shadow:inset 0 0 0 1px ${frame}55,0 0 6px ${frame}66"` : ''} aria-hidden="true"><svg class="ico" viewBox="0 0 12 12" shape-rendering="crispEdges">${rects}</svg></span>`;
}

/** Each spell's icon. */
export const SPELL_ICON: Record<string, string> = { lesserHeal: 'lesser', heal: 'mend', flashHeal: 'rapid', renew: 'renewal', shield: 'warding', fade: 'recede', dispel: 'unravel', prayer: 'litany', plea: 'plea', clarity: 'clarity' };

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
/** A spell's icon with its rank in Roman numerals in the bottom-right corner. */
export const spellIcon = (spell: string, rank: number) =>
  `<span class="sicon">${iconSvg(SPELL_ICON[spell] ?? 'lesser')}<i>${ROMAN[rank] ?? ''}</i></span>`;

/** Each dungeon's icon. */
export const DUNGEON_ICON: Record<string, string> = { den: 'goblin', crypt: 'skull', forge: 'flame', thornwood: 'leaf', frostspire: 'snow', saltmire: 'wave', stormreach: 'storm', sanctum: 'star' };

/** An icon for a menu button, from its id or label. */
export function iconFor(id: string, label: string): string {
  if (id.startsWith('dg-')) return DUNGEON_ICON[id.slice(3)] ?? 'swords';
  const byId: Record<string, string> = { start: 'swords', select: 'map', inv: 'character', book: 'book', talents: 'talent', stats: 'chart', settings: 'cog', leave: 'door', back: 'back' };
  if (byId[id]) return byId[id];
  const l = label.toLowerCase();
  if (l.startsWith('home')) return 'hearth';
  if (l.startsWith('resume')) return 'play';
  if (l.startsWith('give up')) return 'flag';
  if (l.startsWith('leave')) return 'door';
  if (l.startsWith('start') || l.startsWith('enter') || l.startsWith('run') || l.startsWith('try')) return 'swords';
  if (l.startsWith('spellbook')) return 'book';
  if (l.startsWith('character')) return 'character';
  if (l.startsWith('back')) return 'back';
  if (l.startsWith('done')) return 'tick';
  return '';
}

// Items: one shape per slot, the cloth dyed by rarity, in a frame coloured by rarity (like WoW).
// Palette keys: c cloth, d cloth shadow, t trim, k shade, w wood, g gem, G gem light.
const ITEM_MAPS: Record<Slot, string[]> = {
  head: ['............', '....cccc....', '...cccccc...', '..cccttccc..', '..ccddddcc..', '.ccdkkkkdcc.', '.ccdkkkkdcc.', '.ccdkkkkdcc.', '.cccdkkdccc.', '..cccddccc..', '...cccccc...', '............'],
  shoulders: ['............', '....tttt....', '..cccccccc..', '.cccccccccc.', 'cccddddddccc', 'ccd......dcc', 'cd........dc', 'tt........tt', '............', '............', '............', '............'],
  chest: ['...cc..cc...', '..cccttccc..', '.ccccttcccc.', 'ccc.cttc.ccc', 'cc..cttc..cc', '....cttc....', '...ccttcc...', '...ccttcc...', '..cccttccc..', '..cccttccc..', '.ccccttcccc.', '.dddddddddd.'],
  weapon: ['.........gg.', '........gGGg', '.......tgGGg', '......wt.gg.', '.....ww.....', '....ww......', '...ww.......', '..ww........', '.ww.........', 'ww..........', 'w...........', '............'],
  hands: ['............', '..c.c.c.....', '..c.c.c.c...', '..ccccccc...', '..ccccccc...', '.cccccccc...', '.ccccccc....', '..cccccc....', '...tttt.....', '...dddd.....', '............', '............'],
  feet: ['............', '...cccc.....', '...cccc.....', '...cccc.....', '...cccc.....', '...cccc.....', '...ttttt....', '...cccccc...', '..ccccccccc.', '..ccccccccc.', '..dddddddddd', '............'],
};
export const DYES: Record<Rarity, { c: string; d: string; t: string }> = {
  poor: { c: '#8a7a62', d: '#5a4e3e', t: '#6a6a6a' },
  common: { c: '#d8d2c4', d: '#9a9282', t: '#a8a8a8' },
  uncommon: { c: '#4f8a4a', d: '#2f5a2e', t: '#c8b070' },
  rare: { c: '#3a7ad8', d: '#1f4a8a', t: '#d8d8e8' },
  epic: { c: '#8a4ad8', d: '#4a2a7a', t: '#f2c14a' },
  legendary: { c: '#f29a2a', d: '#a8561a', t: '#fff0a0' },
};

/** An item's icon: its slot's shape dyed for its rarity, in a rarity-coloured frame. */
export function itemIcon(item: Pick<Item, 'slot' | 'rarity'>): string {
  const dye = DYES[item.rarity], colour = RARITY[item.rarity].colour;
  if (in3d) return pic(in3d.item(item), colour);
  return framed({ map: ITEM_MAPS[item.slot], pal: { ...dye, k: '#1a1420', w: '#7a4a22', g: colour, G: '#ffffff' } }, colour);
}

// Reagents: a heap of dust or a glowing orb of essence, coloured by quality.
const DUST_MAP = ['............', '............', '............', '.....d......', '...d..d.d...', '.....dDd....', '...ddDDDdd..', '..dDDDWDDDd.', '.dDDDDDDDDDd', '.ddddddddddd', '............', '............'];
const ESSENCE_MAP = ['............', '....dddd....', '...dDDDDd...', '..dDWWDDDd..', '..dDWDDDDd..', '..dDDDDDDd..', '..dDDDDDDd..', '...dDDDDd...', '....dddd....', '...d....d...', '....d..d....', '............'];
const REAGENT_TINT: Record<string, { d: string; D: string }> = {
  faintDust: { d: '#8a8a9a', D: '#d8d8e8' }, shimmerDust: { d: '#2f8a45', D: '#8ff0a0' }, radiantDust: { d: '#1f5ab8', D: '#8fc8ff' },
  lesserEssence: { d: '#2f8a45', D: '#8ff0a0' }, greaterEssence: { d: '#1f5ab8', D: '#8fc8ff' }, prismaticEssence: { d: '#7a3ab8', D: '#e0b0ff' },
};
/** A reagent's icon, framed in its quality colour. */
export function reagentIcon(id: string): string {
  const t = REAGENT_TINT[id] ?? REAGENT_TINT.faintDust;
  const r = REAGENTS[id as keyof typeof REAGENTS];
  if (in3d) return pic(in3d.reagent(id), r ? RARITY[r.rarity].colour : undefined);
  return framed({ map: id.endsWith('Dust') ? DUST_MAP : ESSENCE_MAP, pal: { ...t, W: '#ffffff' } }, r ? RARITY[r.rarity].colour : undefined);
}
