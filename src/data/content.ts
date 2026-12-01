// Game content: spells, the party and the rooms of the first dungeon.
// You play a Priest: spells use the WoW Priest's names and work like them.
// The engine reads these tables; add content here rather than in the engine.
import type { DungeonDef, EnemyDef, MemberDef, RoomDef, SpellDef, SpellId } from '../engine/types';

// Spells are modelled on the Classic WoW Priest's, with our own names (Lesser Mend = Lesser Heal, Mend = Heal,
// Rapid Mend = Flash Heal, Renewal = Renew, Word of Warding = Power Word: Shield, Frayed Soul = Weakened Soul,
// Recede = Fade, Unravel = Cure Disease and Dispel Magic in one, Litany of Mending = Prayer of Healing).
// The levels each rank is learned at follow the Classic Priest trainer, level for level, up to our cap of 30:
// Lesser Mend 1/4/10, Word of Warding 6/12/18/24/30, Renewal 8/14/20/26, Recede 8, Unravel 14 (Classic's first dispel, Cure Disease), Mend 16/22/28,
// Rapid Mend 20/26, Litany of Mending 30.
// Amounts and costs below are rank I at level 1; each rank is scaled to the level it's learned at (src/engine/ranks.ts).
export const SPELLS: Record<SpellId, SpellDef> = {
  lesserHeal: {
    id: 'lesserHeal', name: 'Lesser Mend', short: 'Lesser', level: 1, ranks: [1, 4, 10], cost: 110, cast: 1.5, heal: 280,
    summary: 'Heal · 1.5s',
    learnText: 'A steady heal after a 1.5 second cast. Its last rank comes at level 10.',
  },
  shield: {
    id: 'shield', name: 'Word of Warding', short: 'Warding', level: 6, ranks: [6, 12, 18, 24, 30], cost: 90, cast: 0, absorb: 320,
    lockout: { name: 'Frayed Soul', seconds: 15 },
    summary: 'Ward · 15s lock',
    learnText: 'An instant ward that absorbs damage. Leaves Frayed Soul: the same person can\'t be warded again for 15 seconds, though heals still land. Cast it on the tank just before a big hit lands.',
  },
  renew: {
    id: 'renew', name: 'Renewal', level: 8, ranks: [8, 14, 20, 26], cost: 70, cast: 0, hot: 250, ticks: 10,
    summary: 'Heal over 10s',
    learnText: 'Instant and cheap: heals over 10 seconds. Good for keeping the whole group topped up before big hits.',
  },
  fade: {
    id: 'fade', name: 'Recede', level: 8, ranks: [8], cost: 40, cast: 0, cooldown: 20, dropsThreat: true,
    summary: 'Lose threat · 20s',
    learnText: 'Healing draws enemies\' attention. Recede makes them forget you and turn back to the tank. Instant, every 20 seconds.',
  },
  heal: {
    id: 'heal', name: 'Mend', level: 16, ranks: [16, 22, 28], cost: 200, cast: 2.5, heal: 600,
    summary: 'Big heal · 2.5s',
    learnText: 'Your big heal: slow to cast, but the most healing for your mana. Replaces Lesser Mend for most jobs.',
  },
  dispel: {
    id: 'dispel', name: 'Unravel', level: 14, ranks: [14], cost: 70, cast: 0, dispels: true,
    summary: 'Remove effects',
    learnText: 'Removes every disease and magic effect from your target. They hurt over time until removed.',
  },
  flashHeal: {
    id: 'flashHeal', name: 'Rapid Mend', short: 'Rapid', level: 20, ranks: [20, 26], cost: 150, cast: 1, heal: 280,
    summary: 'Fast heal · 1s',
    learnText: 'A quick heal for emergencies: only a 1 second cast, but expensive for what it heals.',
  },
  // From talents (src/data/talents.ts), as in Classic: Desperate Prayer and Inner Focus. Cooldowns are scaled to our
  // rooms (a pack lasts about 20 s, a boss about 35 s), not WoW's minutes: Recede about once a pack, Desperate Plea
  // about every other room, Inner Clarity about every two packs and once a boss.
  plea: {
    id: 'plea', name: 'Desperate Plea', short: 'Plea', level: 10, ranks: [10], cost: 0, cast: 0, heal: 700, cooldown: 40,
    selfOnly: true, talent: 'plea',
    summary: 'Heal yourself · 40s',
    learnText: 'Instantly heals you for a lot. For when the enemies turn on you.',
  },
  clarity: {
    id: 'clarity', name: 'Inner Clarity', short: 'Clarity', level: 10, ranks: [10], cost: 0, cast: 0, cooldown: 45,
    empowers: true, talent: 'clarity',
    summary: 'Next spell free · 45s',
    learnText: 'Your next spell costs no mana and is 25% likelier to crit. Doesn\'t use the global cooldown.',
  },
  prayer: {
    id: 'prayer', name: 'Litany of Mending', short: 'Litany', level: 30, ranks: [30], cost: 520, cast: 3, heal: 500, group: true,
    summary: 'Heal everyone · 3s',
    learnText: 'Heals the whole party after a 3 second cast. Costly, but nothing heals more when everyone is hurt.',
  },
};

/** The default spell bar order. */
export const SPELL_ORDER: SpellId[] = ['lesserHeal', 'shield', 'renew', 'fade', 'dispel', 'heal', 'flashHeal', 'prayer'];

/** Spells are learned by level, like visiting a WoW class trainer: everything at or below your level. */
/** Spells learned by levelling to a level (talent spells come from talents). */
export const spellsForLevel = (level: number): SpellId[] =>
  (Object.keys(SPELLS) as SpellId[]).filter(k => SPELLS[k].level <= level && !SPELLS[k].talent).sort((a, b) => SPELLS[a].level - SPELLS[b].level);

/** Spells learned on reaching a level after `from` and up to `to`. */
export const spellsLearned = (from: number, to: number) =>
  Object.values(SPELLS).filter(sp => sp.level > from && sp.level <= to).sort((a, b) => a.level - b.level);

/** Party order matters: index 0 is the tank, index 4 is you (the healer). */
export const PARTY: MemberDef[] = [
  { name: 'Brom', role: 'Tank', cls: 'tank', maxHp: 1000, dps: 10, melee: true, colour: '#c69b6d' },
  { name: 'Kestrel', role: 'Rogue', cls: 'rogue', maxHp: 520, dps: 36, melee: true, colour: '#fff468' },
  { name: 'Ysolde', role: 'Mage', cls: 'mage', maxHp: 460, dps: 40, melee: false, colour: '#3fc7eb' },
  { name: 'Fenn', role: 'Hunter', cls: 'hunter', maxHp: 500, dps: 34, melee: false, colour: '#aad372' },
  { name: 'You', role: 'Healer', cls: 'healer', maxHp: 480, dps: 0, melee: false, colour: '#ffffff' },
];
export const TANK = 0;
export const HEALER = 4;

// Dungeons. Enemy numbers are written for a party at the dungeon's own level and scaled from there
// (src/engine/scaling.ts), so every dungeon is balanced like the first one, with its own mix of mechanics.
type Enemy = Omit<EnemyDef, 'every'>;
const mob = (e: Enemy) => (every: number, extra: Partial<EnemyDef> = {}): EnemyDef => ({ ...e, every, ...extra });

const goblin = mob({ kind: 'goblin', name: 'Goblin', hp: 800, xp: 10, hit: [80, 110] });
const sporeling = mob({ kind: 'shroom', name: 'Sporeling', hp: 900, xp: 10, hit: [65, 90] });
const skeleton = mob({ kind: 'skeleton', name: 'Skeleton', hp: 850, xp: 15, hit: [80, 110] });
const ghoul = mob({ kind: 'ghoul', name: 'Ghoul', hp: 800, xp: 15, hit: [65, 90] });
const imp = mob({ kind: 'imp', name: 'Fire Imp', hp: 700, xp: 25, hit: [90, 115] });
const golem = mob({ kind: 'golem', name: 'Molten Golem', hp: 1300, xp: 35, hit: [150, 190] });
const wolf = mob({ kind: 'wolf', name: 'Thornwood Wolf', hp: 560, xp: 25, hit: [55, 75] });
const treant = mob({ kind: 'treant', name: 'Treant', hp: 950, xp: 30, hit: [75, 100] });
const troll = mob({ kind: 'troll', name: 'Ice Troll', hp: 900, xp: 40, hit: [85, 115] });
const wisp = mob({ kind: 'wisp', name: 'Frost Wisp', hp: 750, xp: 40, hit: [65, 85] });
const crab = mob({ kind: 'crab', name: 'Reef Crab', hp: 1000, xp: 50, hit: [95, 125] });
const tidecaller = mob({ kind: 'tidecaller', name: 'Tidecaller', hp: 800, xp: 50, hit: [70, 90] });
const harpy = mob({ kind: 'harpy', name: 'Storm Harpy', hp: 650, xp: 62, hit: [60, 80] });
const stormling = mob({ kind: 'stormling', name: 'Stormling', hp: 850, xp: 62, hit: [70, 95] });
const sentinel = mob({ kind: 'sentinel', name: 'Star Sentinel', hp: 1100, xp: 75, hit: [100, 135] });
const acolyte = mob({ kind: 'acolyte', name: 'Void Acolyte', hp: 800, xp: 75, hit: [70, 90] });

// Added with the longer runs: two more kinds per dungeon.
const slinger = mob({ kind: 'slinger', name: 'Goblin Slinger', hp: 700, xp: 10, hit: [75, 100] });
const bat = mob({ kind: 'bat', name: 'Cave Bat', hp: 450, xp: 6, hit: [55, 75] });
const skelwarrior = mob({ kind: 'skelwarrior', name: 'Skeleton Warrior', hp: 1100, xp: 15, hit: [95, 125] });
const drowned = mob({ kind: 'drowned', name: 'Drowned Maiden', hp: 750, xp: 15, hit: [60, 80] });
const slime = mob({ kind: 'slime', name: 'Magma Slime', hp: 900, xp: 25, hit: [70, 95] });
const gargoyle = mob({ kind: 'gargoyle', name: 'Cinder Gargoyle', hp: 800, xp: 25, hit: [80, 105] });
const spider = mob({ kind: 'spider', name: 'Bramble Spider', hp: 700, xp: 25, hit: [60, 80] });
const adder = mob({ kind: 'adder', name: 'Thorn Adder', hp: 520, xp: 20, hit: [45, 65] });
const raider = mob({ kind: 'raider', name: 'Frost Raider', hp: 950, xp: 40, hit: [80, 105] });
const wraith = mob({ kind: 'wraith', name: 'Frost Wraith', hp: 750, xp: 40, hit: [65, 85] });
const corsair = mob({ kind: 'corsair', name: 'Drowned Corsair', hp: 950, xp: 50, hit: [95, 125] });
const urchin = mob({ kind: 'urchin', name: 'Spiny Urchin', hp: 650, xp: 40, hit: [55, 75] });
const wasp = mob({ kind: 'wasp', name: 'Thunder Wasp', hp: 520, xp: 50, hit: [65, 90] });
const archer = mob({ kind: 'archer', name: 'Storm Archer', hp: 700, xp: 62, hit: [80, 105] });
const paladin = mob({ kind: 'paladin', name: 'Star Paladin', hp: 1100, xp: 75, hit: [100, 135] });
const stalker = mob({ kind: 'stalker', name: 'Void Stalker', hp: 800, xp: 75, hit: [75, 100] });
/** A thrown or cast attack at the party, every 7 s (6 s for the later dungeons). */
const throwAt = (name: string, damage: [number, number], first: number, every = 7) => ({ name, every, damage, first, travel: 0.4 });

const TIP_ROOM1 = 'Brom is targeted. Heal him when he needs it.';

export const DUNGEONS: DungeonDef[] = [
  {
    id: 'den', name: "Gorvak's Den", blurb: 'Goblin tunnels under the hills, and the ogre who rules them.',
    minLevel: 1, maxLevel: 6, level: 1,
    theme: { wall: '#231d2e', brick: '#2c2539', mortar: '#1a1522', floorA: '#3a3045', floorB: '#332a3d', edge: '#120e18', flame: '#f2a541', glow: '#f2a541' },
    rooms: [
      { id: 'warren', name: 'Room 1 · Goblin Warren', tip: TIP_ROOM1, enemies: [goblin(2), goblin(2.1), goblin(1.9)] },
      {
        id: 'hollow', name: 'Room 2 · Fungal Hollow',
        tip: 'Spore Burst hits everyone.',
        aoe: { name: 'Spore Burst', every: 7, damage: [55, 80], first: 5, warnAt: 2 },
        enemies: [sporeling(2.2), sporeling(2.3), sporeling(2.1)],
      },
      { id: 'mouth', name: 'Room 3 · Tunnel Mouth', tip: 'Goblins and a Sporeling.', enemies: [goblin(2), goblin(2.1), sporeling(2.2)] },
      {
        id: 'gorvak', name: 'Boss · Gorvak the Crusher', boss: true,
        tip: 'Crushing Blow hits Brom hard.',
        spellTips: { shield: 'Ward him first.' },
        enemies: [{
          kind: 'ogre', name: 'Gorvak', hp: 3600, xp: 100, hit: [110, 140], every: 2,
          big: { name: 'Crushing Blow', every: 13, cast: 2.5, damage: 520, first: 8 },
          bolt: { name: 'Shadow Bolt', every: 6.5, damage: [150, 200], first: 4, travel: 1 / 3 },
        }],
      },
    ],
  },
  {
    id: 'crypt', name: 'The Sunken Crypt', blurb: 'Flooded tombs where the dead do not rest.',
    minLevel: 4, maxLevel: 10, level: 5,
    theme: { wall: '#16232a', brick: '#1d2f37', mortar: '#0e171c', floorA: '#22343a', floorB: '#1c2c31', edge: '#081014', flame: '#7dffb0', glow: '#5ee0a0' },
    rooms: [
      { id: 'ossuary', name: 'Room 1 · Ossuary', tip: TIP_ROOM1, enemies: [skeleton(2), skeleton(2.2), skeleton(1.9)] },
      {
        id: 'tombs', name: 'Room 2 · Flooded Tombs',
        tip: 'Grave Chill hits everyone.',
        aoe: { name: 'Grave Chill', every: 8, damage: [60, 85], first: 5, warnAt: 2 },
        enemies: [ghoul(1.9), ghoul(2), ghoul(2.1)],
      },
      { id: 'gallery', name: 'Room 3 · Bone Gallery', tip: 'Skeletons and a Ghoul.', enemies: [skeleton(2), skeleton(2.1), ghoul(2)] },
      {
        id: 'morvane', name: 'Boss · Lady Morvane', boss: true,
        tip: 'Soul Rend hits Brom hard.',
        spellTips: { shield: 'Ward him first.' },
        enemies: [{
          kind: 'lich', name: 'Lady Morvane', hp: 3800, xp: 150, hit: [95, 125], every: 2.2,
          big: { name: 'Soul Rend', every: 12, cast: 2.5, damage: 500, first: 7 },
          bolt: { name: 'Death Bolt', every: 5, damage: [130, 170], first: 3, travel: 0.4 },
        }],
      },
    ],
  },
  {
    id: 'forge', name: 'The Ashen Forge', blurb: 'A volcano workshop of imps, golems and slag.',
    minLevel: 8, maxLevel: 14, level: 9,
    theme: { wall: '#2a1614', brick: '#371c18', mortar: '#1a0d0b', floorA: '#3b2420', floorB: '#331e1a', edge: '#120705', flame: '#ff7a2a', glow: '#ff5a1a' },
    rooms: [
      {
        id: 'slag', name: 'Room 1 · Slag Pits', tip: 'Imps throw Firebolts at the party.',
        enemies: [
          imp(2, { bolt: { name: 'Firebolt', every: 7, damage: [110, 140], first: 3, travel: 0.4 } }),
          imp(2.1, { bolt: { name: 'Firebolt', every: 7, damage: [110, 140], first: 5, travel: 0.4 } }),
          imp(1.9, { bolt: { name: 'Firebolt', every: 7, damage: [110, 140], first: 7, travel: 0.4 } }),
        ],
      },
      {
        id: 'anvil', name: 'Room 2 · Anvil Hall',
        tip: 'Golems hit slowly but hard.',
        aoe: { name: 'Slag Wave', every: 9, damage: [50, 75], first: 6, warnAt: 2 },
        enemies: [golem(3), golem(3.2)],
      },
      {
        id: 'bellows', name: 'Room 3 · Bellows', tip: 'A golem with imps throwing Firebolts.',
        enemies: [golem(3.1), imp(2, { bolt: { name: 'Firebolt', every: 7, damage: [110, 140], first: 3, travel: 0.4 } }), imp(2.1, { bolt: { name: 'Firebolt', every: 7, damage: [110, 140], first: 6, travel: 0.4 } })],
      },
      {
        id: 'kragg', name: 'Boss · Overseer Kragg', boss: true,
        tip: 'Hammerfall has a short wind-up.',
        spellTips: { shield: 'Ward Brom when it starts.' },
        aoe: { name: 'Molten Floor', every: 10, damage: [60, 80], first: 8, warnAt: 2 },
        enemies: [{
          kind: 'overseer', name: 'Overseer Kragg', hp: 3900, xp: 250, hit: [110, 140], every: 2.2,
          big: { name: 'Hammerfall', every: 11, cast: 2, damage: 500, first: 6 },
        }],
      },
    ],
  },
  {
    id: 'thornwood', name: 'Thornwood Hollow', blurb: 'A wild forest where wolves hunt and the trees fight back.',
    minLevel: 12, maxLevel: 17, level: 13,
    theme: { wall: '#16241a', brick: '#1d3022', mortar: '#0d1710', floorA: '#2b3a25', floorB: '#253320', edge: '#0a120a', flame: '#ffd56a', glow: '#e8c050' },
    rooms: [
      { id: 'den', name: 'Room 1 · Wolf Den', tip: 'Four wolves, fast hits.', enemies: [wolf(1.4), wolf(1.5), wolf(1.3), wolf(1.45)] },
      {
        id: 'grove', name: 'Room 2 · Bramble Grove',
        tip: 'Thorn Volley hits everyone. Treants spread Blight, a disease.',
        spellTips: { dispel: 'Unravel removes it.' },
        aoe: { name: 'Thorn Volley', every: 7, damage: [55, 80], first: 5, warnAt: 2 },
        enemies: [treant(2.4), treant(2.5), treant(2.3, { afflict: { name: 'Blight', kind: 'disease', every: 8, first: 5, perTick: 15, seconds: 12 } })],
      },
      { id: 'thicket', name: 'Room 3 · Thicket', tip: 'Wolves and a Treant.', enemies: [wolf(1.4), wolf(1.5), wolf(1.35), treant(2.4)] },
      {
        id: 'thornback', name: 'Boss · The Elder Thornback', boss: true,
        tip: 'Uproot hits Brom hard.',
        aoe: { name: 'Thorn Volley', every: 11, damage: [50, 70], first: 9, warnAt: 2 },
        enemies: [{
          kind: 'thornback', name: 'The Elder Thornback', hp: 4000, xp: 300, hit: [105, 135], every: 2.2,
          big: { name: 'Uproot', every: 12, cast: 2.5, damage: 520, first: 7 },
          bolt: { name: 'Thorn Spit', every: 6, damage: [130, 170], first: 4, travel: 0.35 },
        }],
      },
    ],
  },
  {
    id: 'frostspire', name: 'Frostspire Keep', blurb: 'An ice fortress at the top of the world, and its frozen queen.',
    minLevel: 15, maxLevel: 20, level: 16,
    theme: { wall: '#1a2233', brick: '#222c40', mortar: '#101624', floorA: '#2d3a52', floorB: '#283449', edge: '#0a0e18', flame: '#9fe0ff', glow: '#7fc8ff' },
    rooms: [
      { id: 'gate', name: 'Room 1 · Frozen Gate', tip: 'Ice Trolls hit hard.', enemies: [troll(2.1), troll(2), troll(2.2)] },
      {
        id: 'winds', name: 'Room 2 · Hall of Winds',
        tip: 'Wisps throw Frostbolts at the party and lay Frostbite, a magic effect.',
        spellTips: { dispel: 'Unravel removes Frostbite.' },
        aoe: { name: 'Biting Wind', every: 8, damage: [50, 70], first: 6, warnAt: 2 },
        enemies: [
          wisp(2, { bolt: { name: 'Frostbolt', every: 6, damage: [110, 140], first: 3, travel: 0.4 } }),
          wisp(2.1, { bolt: { name: 'Frostbolt', every: 6, damage: [110, 140], first: 5, travel: 0.4 } }),
          wisp(1.9, { bolt: { name: 'Frostbolt', every: 6, damage: [110, 140], first: 7, travel: 0.4 }, afflict: { name: 'Frostbite', kind: 'magic', every: 9, first: 6, perTick: 16, seconds: 12 } }),
        ],
      },
      {
        id: 'bridge', name: 'Room 3 · Ice Bridge', tip: 'Trolls with a wisp throwing Frostbolts.',
        enemies: [troll(2.1), troll(2), wisp(2, { bolt: { name: 'Frostbolt', every: 6, damage: [110, 140], first: 4, travel: 0.4 } })],
      },
      {
        id: 'hrimvale', name: 'Boss · Queen Hrimvale', boss: true,
        tip: 'Glacial Spike hits Brom hard.',
        aoe: { name: 'Blizzard', every: 12, damage: [55, 75], first: 9, warnAt: 2 },
        enemies: [{
          kind: 'queen', name: 'Queen Hrimvale', hp: 4200, xp: 400, hit: [110, 140], every: 2,
          big: { name: 'Glacial Spike', every: 11, cast: 2.5, damage: 540, first: 7 },
          bolt: { name: 'Frostbolt', every: 5.5, damage: [140, 180], first: 4, travel: 0.4 },
        }],
      },
    ],
  },
];

// Levels 19–30.
DUNGEONS.push({
  id: 'saltmire', name: 'Saltmire Grotto', blurb: 'Sea caves where the tide brings crabs, cultists and something huge.',
  minLevel: 19, maxLevel: 25, level: 21,
  theme: { wall: '#12262a', brick: '#183236', mortar: '#0a1618', floorA: '#22403e', floorB: '#1e3a38', edge: '#081012', flame: '#7fe8d0', glow: '#4ac8b0' },
  rooms: [
    { id: 'shallows', name: 'Room 1 · Shallows', tip: 'Reef Crabs pinch Brom hard.', enemies: [crab(2), crab(2.1), crab(1.9)] },
    {
      id: 'shrine', name: 'Room 2 · Drowned Shrine',
      tip: 'Tidecallers throw Brine Bolts and lay Drowning Curse, a magic effect.',
      spellTips: { dispel: 'Unravel removes the curse.' },
      aoe: { name: 'Tidal Surge', every: 9, damage: [50, 70], first: 6, warnAt: 2 },
      enemies: [
        tidecaller(2, { bolt: { name: 'Brine Bolt', every: 6, damage: [110, 140], first: 3, travel: 0.4 } }),
        tidecaller(2.1, { bolt: { name: 'Brine Bolt', every: 6, damage: [110, 140], first: 5, travel: 0.4 } }),
        tidecaller(1.9, { bolt: { name: 'Brine Bolt', every: 6, damage: [110, 140], first: 7, travel: 0.4 }, afflict: { name: 'Drowning Curse', kind: 'magic', every: 8, first: 5, perTick: 18, seconds: 12 } }),
      ],
    },
    {
      id: 'pools', name: 'Room 3 · Tide Pools', tip: 'Crabs with a Tidecaller throwing Brine Bolts.',
      enemies: [crab(2), crab(2.1), tidecaller(2, { bolt: { name: 'Brine Bolt', every: 6, damage: [110, 140], first: 4, travel: 0.4 } })],
    },
    {
      id: 'brinescale', name: 'Boss · Mother Brinescale', boss: true,
      tip: 'Crushing Claw hits Brom hard. Rotting Bite is a disease.',
      spellTips: { shield: 'Ward Brom before Crushing Claw.', dispel: 'Unravel removes Rotting Bite.' },
      aoe: { name: 'Riptide', every: 12, damage: [55, 75], first: 9, warnAt: 2 },
      enemies: [{
        kind: 'brinescale', name: 'Mother Brinescale', hp: 4300, xp: 500, hit: [110, 140], every: 2,
        big: { name: 'Crushing Claw', every: 11, cast: 2.5, damage: 500, first: 7 },
        bolt: { name: 'Brine Bolt', every: 6, damage: [125, 160], first: 4, travel: 0.4 },
        afflict: { name: 'Rotting Bite', kind: 'disease', every: 10, first: 6, perTick: 14, seconds: 12 },
      }],
    },
  ],
});
DUNGEONS.push({
  id: 'stormreach', name: 'Stormreach Aerie', blurb: 'Cliff-top nests in a storm that never ends.',
  minLevel: 23, maxLevel: 30, level: 26,
  theme: { wall: '#1c1c2a', brick: '#262636', mortar: '#101018', floorA: '#34344a', floorB: '#2e2e42', edge: '#0c0c14', flame: '#fff0a0', glow: '#c8c0ff' },
  rooms: [
    {
      id: 'nests', name: 'Room 1 · Harpy Nests', tip: 'Four harpies, fast hits. Festering Talons is a disease.',
      spellTips: { dispel: 'Unravel removes it.' },
      enemies: [harpy(1.4), harpy(1.5), harpy(1.3), harpy(1.45, { afflict: { name: 'Festering Talons', kind: 'disease', every: 8, first: 4, perTick: 16, seconds: 12 } })],
    },
    {
      id: 'peak', name: 'Room 2 · Thunder Peak',
      tip: 'Stormlings throw Shock at the party.',
      aoe: { name: 'Chain Lightning', every: 8, damage: [55, 75], first: 6, warnAt: 2 },
      enemies: [
        stormling(2, { bolt: { name: 'Shock', every: 6, damage: [110, 140], first: 3, travel: 0.3 } }),
        stormling(2.1, { bolt: { name: 'Shock', every: 6, damage: [110, 140], first: 5, travel: 0.3 } }),
        stormling(1.9, { bolt: { name: 'Shock', every: 6, damage: [110, 140], first: 7, travel: 0.3 } }),
      ],
    },
    {
      id: 'eyrie', name: 'Room 3 · Eyrie', tip: 'Harpies with a Stormling throwing Shock.',
      enemies: [harpy(1.4), harpy(1.5), harpy(1.35), stormling(2, { bolt: { name: 'Shock', every: 6, damage: [110, 140], first: 4, travel: 0.3 } })],
    },
    {
      id: 'stormlord', name: 'Boss · Kaldris Stormcaller', boss: true,
      tip: 'Thunderclap hits Brom hard. Tempest hits everyone. Static Charge is magic.',
      spellTips: { shield: 'Ward Brom before Thunderclap.', dispel: 'Unravel removes Static Charge.' },
      aoe: { name: 'Tempest', every: 11, damage: [55, 72], first: 9, warnAt: 2 },
      enemies: [{
        kind: 'stormlord', name: 'Kaldris Stormcaller', hp: 4000, xp: 650, hit: [110, 140], every: 2,
        big: { name: 'Thunderclap', every: 11, cast: 2.5, damage: 500, first: 7 },
        bolt: { name: 'Shock', every: 5.5, damage: [125, 160], first: 4, travel: 0.3 },
        afflict: { name: 'Static Charge', kind: 'magic', every: 10, first: 6, perTick: 14, seconds: 10 },
      }],
    },
  ],
});

// The end-game dungeon (level 30, the cap), picked from Dungeon select. Its boss drops the Starward Regalia set.
DUNGEONS.push({
  id: 'sanctum', name: 'Starfall Sanctum', blurb: 'A temple built round a fallen star, and the one who fell with it.',
  minLevel: 30, maxLevel: 30, level: 30, endgame: true,
  theme: { wall: '#151530', brick: '#1d1d40', mortar: '#0c0c20', floorA: '#262650', floorB: '#212146', edge: '#08081a', flame: '#ffe48a', glow: '#f2c14a' },
  rooms: [
    { id: 'nave', name: 'Room 1 · Shattered Nave', tip: 'Star Sentinels hit Brom hard.', enemies: [sentinel(2.1), sentinel(2), sentinel(2.2)] },
    {
      id: 'echoes', name: 'Room 2 · Hall of Echoes',
      tip: 'Acolytes throw Void Bolts and lay Unmaking, a magic effect.',
      spellTips: { dispel: 'Unravel removes Unmaking.' },
      aoe: { name: 'Starfall', every: 8, damage: [55, 75], first: 6, warnAt: 2 },
      enemies: [
        acolyte(2, { bolt: { name: 'Void Bolt', every: 6, damage: [115, 145], first: 3, travel: 0.4 } }),
        acolyte(2.1, { bolt: { name: 'Void Bolt', every: 6, damage: [115, 145], first: 5, travel: 0.4 } }),
        acolyte(1.9, { bolt: { name: 'Void Bolt', every: 6, damage: [115, 145], first: 7, travel: 0.4 }, afflict: { name: 'Unmaking', kind: 'magic', every: 8, first: 5, perTick: 20, seconds: 12 } }),
      ],
    },
    {
      id: 'stair', name: 'Room 3 · Starlit Stair', tip: 'Sentinels with an Acolyte throwing Void Bolts.',
      enemies: [sentinel(2.1), sentinel(2), acolyte(2, { bolt: { name: 'Void Bolt', every: 6, damage: [115, 145], first: 4, travel: 0.4 } })],
    },
    {
      id: 'vaelith', name: 'Boss · Vaelith the Fallen', boss: true, endgame: true, epic: 'fallenStar',
      tip: 'Collapsing Star crushes Brom. Starfall hits everyone. Starburn is magic.',
      spellTips: { shield: 'Ward Brom before Collapsing Star.', dispel: 'Unravel removes Starburn.' },
      aoe: { name: 'Starfall', every: 10, damage: [70, 90], first: 8, warnAt: 2 },
      enemies: [{
        kind: 'vaelith', name: 'Vaelith the Fallen', hp: 3800, xp: 900, hit: [120, 150], every: 2,
        big: { name: 'Collapsing Star', every: 10, cast: 2.5, damage: 600, first: 7 },
        bolt: { name: 'Void Lance', every: 5, damage: [150, 190], first: 4, travel: 0.4 },
        afflict: { name: 'Starburn', kind: 'magic', every: 9, first: 6, perTick: 14, seconds: 10 },
      }],
    },
  ],
});

// Longer runs: three packs, a sub boss, three more packs, then the boss. Each dungeon's first two rooms stay first and
// its third becomes the last pack; EXTRA adds the new packs and the sub boss. A sub boss is about three quarters of the
// boss: three quarters of its health, a little softer hits, and one of its moves (renamed) plus a room-wide attack.
const SUB_HP = 0.75, SUB_HIT = 0.85;
const softer = (r: readonly [number, number]): [number, number] => [Math.round(r[0] * SUB_HIT), Math.round(r[1] * SUB_HIT)];
function sub(b: EnemyDef, kind: EnemyDef['kind'], name: string, big: string, bolt: string | null): EnemyDef {
  return {
    kind, name, hp: Math.round(b.hp * SUB_HP), xp: Math.round(b.xp * 0.6), hit: softer(b.hit), every: b.every,
    ...(b.big ? { big: { ...b.big, name: big, damage: Math.round(b.big.damage * SUB_HIT) } } : {}),
    ...(b.bolt && bolt ? { bolt: { ...b.bolt, name: bolt, damage: softer(b.bolt.damage) } } : {}),
  };
}
const subRoom = (id: string, b: EnemyDef, kind: EnemyDef['kind'], name: string, big: string, bolt: string | null, aoe: string, tip: string, aoeDamage: [number, number] = [45, 65]): RoomDef => ({
  id, name: `Sub-boss · ${name}`, boss: true, sub: true, tip, spellTips: { shield: 'Ward Brom before it lands.' },
  aoe: { name: aoe, every: 9, damage: aoeDamage, first: 6, warnAt: 2 },
  enemies: [sub(b, kind, name, big, bolt)],
});
type Extra = { p3: RoomDef; sub: RoomDef; p4: RoomDef; p5: RoomDef };
const EXTRA: Record<string, (boss: EnemyDef) => Extra> = {
  den: b => ({
    p3: { id: 'ledge', name: 'Slinger Ledge', tip: 'Slingers throw rocks at the party.', enemies: [goblin(2), slinger(2.2, { bolt: throwAt('Rock Throw', [70, 95], 3) }), slinger(2.1, { bolt: throwAt('Rock Throw', [70, 95], 6) })] },
    sub: subRoom('fungalking', b, 'fungalking', 'The Fungal King', 'Fungal Slam', null, 'Spore Cloud', 'Fungal Slam hits Brom hard. Spore Cloud hits everyone.'),
    p4: { id: 'roost', name: 'Bat Roost', tip: 'Four bats, fast bites.', enemies: [bat(1.4), bat(1.5), bat(1.3), bat(1.45)] },
    p5: { id: 'barracks', name: 'Goblin Barracks', tip: 'Two goblins and a Slinger.', enemies: [goblin(2.1), goblin(2.3), slinger(2.2, { bolt: throwAt('Rock Throw', [70, 95], 4) })] },
  }),
  crypt: b => ({
    p3: { id: 'chapel', name: 'Drowned Chapel', tip: 'Drowned Maidens throw tomb water at the party.', enemies: [skeleton(2), drowned(2.1, { bolt: throwAt('Tomb Water', [90, 120], 3) }), drowned(2, { bolt: throwAt('Tomb Water', [90, 120], 6) })] },
    sub: subRoom('ossin', b, 'ossin', 'Grave Warden Ossin', 'Bone Crush', 'Grave Bolt', 'Grave Chill', 'Bone Crush hits Brom hard. Grave Chill hits everyone.'),
    p4: { id: 'barrows', name: 'Bone Barracks', tip: 'Skeleton Warriors hit hard.', enemies: [skelwarrior(2.4), skelwarrior(2.5), skelwarrior(2.3)] },
    p5: { id: 'stair', name: 'Sunken Stair', tip: 'Warriors and a Drowned Maiden.', enemies: [skelwarrior(2.4), skelwarrior(2.5), drowned(2, { bolt: throwAt('Tomb Water', [90, 120], 4) })] },
  }),
  forge: b => ({
    p3: { id: 'roost', name: 'Cinder Roost', tip: 'Gargoyles spit cinders at the party.', enemies: [golem(3), gargoyle(1.9, { bolt: throwAt('Cinder', [100, 130], 3) }), gargoyle(2, { bolt: throwAt('Cinder', [100, 130], 6) })] },
    sub: subRoom('scorchwing', b, 'scorchwing', 'Scorchwing', 'Flame Breath', null, 'Ember Rain', 'Flame Breath hits Brom hard. Ember Rain hits everyone.'),
    p4: { id: 'trench', name: 'Slag Trench', tip: 'Magma Splash hits everyone.', aoe: { name: 'Magma Splash', every: 9, damage: [45, 65], first: 6, warnAt: 2 }, enemies: [slime(2.1), slime(2.2), slime(2)] },
    p5: { id: 'foundry', name: 'Foundry', tip: 'Slimes and an imp throwing Firebolts.', enemies: [slime(2.1), slime(2.2), imp(2, { bolt: throwAt('Firebolt', [110, 140], 4) })] },
  }),
  thornwood: b => ({
    p3: {
      id: 'webs', name: 'Webbed Hollow', tip: 'Spiders bite fast. One spreads Venom, a disease.', spellTips: { dispel: 'Unravel removes it.' },
      enemies: [spider(1.6), spider(1.7), spider(1.5, { afflict: { name: 'Venom', kind: 'disease', every: 9, first: 5, perTick: 14, seconds: 12 } })],
    },
    sub: subRoom('gnarlfang', b, 'gnarlfang', 'Gnarlfang', 'Savage Maul', 'Bark Shard', 'Thorn Volley', 'Savage Maul hits Brom hard. Thorn Volley hits everyone.'),
    p4: { id: 'pit', name: 'Adder Pit', tip: 'Four adders, fast bites.', enemies: [adder(1.4), adder(1.5), adder(1.3), adder(1.45)] },
    p5: { id: 'path', name: 'Overgrown Path', tip: 'A wolf, adders and a spider.', enemies: [wolf(1.4), adder(1.5), adder(1.4), spider(1.6)] },
  }),
  frostspire: b => ({
    p3: { id: 'camp', name: 'Raider Camp', tip: 'Frost Raiders hit hard.', enemies: [raider(2.3), raider(2.4), raider(2.5)] },
    sub: subRoom('brann', b, 'brann', 'Huskarl Brann', 'Cleave', null, 'Frost Shout', 'Cleave hits Brom hard. Frost Shout hits everyone.'),
    p4: {
      id: 'crypts', name: 'Wraith Crypts', tip: 'Wraiths throw Chill Touch at the party.', aoe: { name: 'Biting Wind', every: 9, damage: [45, 62], first: 6, warnAt: 2 },
      enemies: [troll(2.1), wraith(2, { bolt: throwAt('Chill Touch', [110, 140], 3, 6) }), wraith(2.1, { bolt: throwAt('Chill Touch', [110, 140], 5, 6) })],
    },
    p5: { id: 'armoury', name: 'Armoury', tip: 'Raiders and a wraith throwing Chill Touch.', enemies: [raider(2.1), raider(2), wraith(2, { bolt: throwAt('Chill Touch', [110, 140], 4, 6) })] },
  }),
  saltmire: b => ({
    p3: { id: 'wreck', name: 'Wreck', tip: 'Corsairs and a Tidecaller throwing Brine Bolts.', enemies: [corsair(2.1), corsair(2), tidecaller(2, { bolt: throwAt('Brine Bolt', [110, 140], 4, 6) })] },
    sub: subRoom('bloated', b, 'bloated', 'The Bloated One', 'Belly Flop', 'Bile', 'Tidal Surge', 'Belly Flop hits Brom hard. Tidal Surge hits everyone.'),
    p4: { id: 'bed', name: 'Urchin Bed', tip: 'Four urchins, fast spines.', enemies: [urchin(1.7), urchin(1.8), urchin(1.6), urchin(1.75)] },
    p5: { id: 'cove', name: "Smugglers' Cove", tip: 'A corsair and urchins.', enemies: [corsair(2.1), urchin(1.7), urchin(1.8), urchin(1.6)] },
  }),
  stormreach: b => ({
    p3: { id: 'ridge', name: 'Archer Ridge', tip: 'Archers shoot Lightning Arrows at the party.', enemies: [harpy(1.4), harpy(1.5), archer(2, { bolt: throwAt('Lightning Arrow', [110, 140], 3, 6) }), archer(2.1, { bolt: throwAt('Lightning Arrow', [110, 140], 5, 6) })] },
    sub: subRoom('voltwing', b, 'voltwing', 'Voltwing Matriarch', 'Thunder Sting', null, 'Static Storm', 'Thunder Sting hits Brom hard. Static Storm hits everyone.'),
    p4: { id: 'hive', name: 'Wasp Hive', tip: 'Four wasps, fast stings.', enemies: [wasp(1.3), wasp(1.4), wasp(1.25), wasp(1.35)] },
    p5: { id: 'gate', name: 'Storm Gate', tip: 'Wasps and an archer.', enemies: [wasp(1.3), wasp(1.4), wasp(1.35), archer(2, { bolt: throwAt('Lightning Arrow', [110, 140], 4, 6) })] },
  }),
  sanctum: b => ({
    p3: { id: 'watch', name: 'Paladin Watch', tip: 'Star Paladins hit Brom hard.', enemies: [sentinel(2.1), paladin(2.2), paladin(2)] },
    sub: subRoom('nyx', b, 'nyx', 'Herald Nyx', 'Void Strike', 'Void Lance', 'Starfall', 'Void Strike hits Brom hard. Starfall hits everyone.'),
    p4: { id: 'cloister', name: 'Shadowed Cloister', tip: 'Void Stalkers strike fast. Starfall hits everyone.', aoe: { name: 'Starfall', every: 9, damage: [45, 62], first: 6, warnAt: 2 }, enemies: [stalker(1.7), stalker(1.8), stalker(1.6)] },
    p5: { id: 'reliquary', name: 'Reliquary', tip: 'A paladin, a stalker and an Acolyte throwing Void Bolts.', enemies: [paladin(2.2), stalker(1.7), acolyte(2, { bolt: throwAt('Void Bolt', [115, 145], 4, 6) })] },
  }),
};
for (const d of DUNGEONS) {
  const [r1, r2, r3, boss] = d.rooms;
  const x = EXTRA[d.id](boss.enemies[0]);
  d.rooms = [r1, r2, x.p3, x.sub, x.p4, x.p5, r3, boss];
  let n = 0;
  for (const r of d.rooms) if (!r.boss) r.name = `Room ${++n} · ${r.name.replace(/^Room \d+ · /, '')}`;
}

// XP: about four full clears of a dungeon take you from its level to the next dungeon's (the end-game one has no
// next, so it keeps the last ratio). RUN_XP is what one full clear is worth; every kill there is scaled to match.
export const RUN_XP: Record<string, number> = { den: 170, crypt: 380, forge: 660, thornwood: 720, frostspire: 1700, saltmire: 2440, stormreach: 2570, sanctum: 2600 };
for (const d of DUNGEONS) {
  const base = d.rooms.reduce((t, r) => t + r.enemies.reduce((u, e) => u + e.xp, 0), 0);
  const f = RUN_XP[d.id] / base;
  for (const r of d.rooms) r.enemies = r.enemies.map(e => ({ ...e, xp: Math.max(1, Math.round(e.xp * f)) }));
}

// Mob packs hit lighter than the numbers above, so your mana can last all three rooms (it carries over, see
// src/engine/run.ts). PACK_DAMAGE[dungeon] scales every pack's attacks, bolts, room-wide attacks and effects.
export const PACK_DAMAGE: Record<string, number> = { forge: 0.8, saltmire: 0.8, stormreach: 0.7, sanctum: 0.75 };
const lighter = (r: readonly [number, number], f: number): [number, number] => [Math.round(r[0] * f), Math.round(r[1] * f)];
for (const d of DUNGEONS) {
  const f = PACK_DAMAGE[d.id] ?? 1;
  if (f === 1) continue;
  for (const room of d.rooms) {
    if (room.boss) continue;
    if (room.aoe) room.aoe = { ...room.aoe, damage: lighter(room.aoe.damage, f) };
    room.enemies = room.enemies.map(e => ({
      ...e, hit: lighter(e.hit, f),
      ...(e.bolt ? { bolt: { ...e.bolt, damage: lighter(e.bolt.damage, f) } } : {}),
      ...(e.afflict ? { afflict: { ...e.afflict, perTick: Math.round(e.afflict.perTick * f) } } : {}),
      ...(e.big ? { big: { ...e.big, damage: Math.round(e.big.damage * f) } } : {}),
    }));
  }
}

export const dungeonById = (id: string) => DUNGEONS.find(d => d.id === id) ?? DUNGEONS[0];

/** Dungeons open to you: every one whose bracket starts at or below your level (out-levelled ones included). */
/** Dungeons open to you: the first, then each one whose previous dungeon you've cleared (whatever your level). */
export function availableDungeons(cleared: (d: DungeonDef) => boolean): DungeonDef[] {
  const open = [DUNGEONS[0]];
  for (let k = 1; k < DUNGEONS.length && cleared(DUNGEONS[k - 1]); k++) open.push(DUNGEONS[k]);
  return open;
}

/** The dungeon before this one, if any. */
export const previousDungeon = (d: DungeonDef): DungeonDef | null => DUNGEONS[DUNGEONS.indexOf(d) - 1] ?? null;

/** The dungeon Start run picks: the highest-level one at or below yours, so its enemies are never above you. */
export function dungeonForLevel(level: number, open: DungeonDef[] = DUNGEONS): DungeonDef {
  return [...open].reverse().find(d => d.level <= level && !d.endgame) ?? open[0];
}

/** A room's tip, with advice only for the spells you know. */
export function tipFor(room: RoomDef, known: SpellId[]): string {
  const extra = (Object.keys(room.spellTips ?? {}) as SpellId[]).filter(k => known.includes(k)).map(k => room.spellTips![k]);
  return [room.tip, ...extra].join(' ');
}

/** The first dungeon's rooms (used by tests and the tutorial wording). */
export const ROOMS = DUNGEONS[0].rooms;
