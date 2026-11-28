// Game content: spells, the party and the rooms of the first dungeon.
// You play a Priest: spells use the WoW Priest's names and work like them.
// The engine reads these tables; add content here rather than in the engine.
import type { MemberDef, RoomDef, SpellDef, SpellId } from '../engine/types';

export const SPELLS: Record<SpellId, SpellDef> = {
  heal: {
    id: 'heal', name: 'Heal', cost: 110, cast: 1.5, heal: 280,
    summary: 'Big heal · 1.5s',
    learnText: 'Heals 280 after a 1.5 second cast.',
  },
  renew: {
    id: 'renew', name: 'Renew', cost: 70, cast: 0, hot: 250, ticks: 10,
    summary: 'Heal over 10s',
    learnText: 'Instant and cheap. Heals 250 over 10 seconds. Good for keeping the whole group topped up.',
  },
  shield: {
    id: 'shield', name: 'Power Word: Shield', short: 'PW: Shield', cost: 90, cast: 0, absorb: 320,
    lockout: { name: 'Weakened Soul', seconds: 15 },
    summary: 'Shield · 15s lock',
    learnText: 'Instant shield that absorbs 320 damage. Leaves Weakened Soul: the same person can\'t be shielded again for 15 seconds, though heals still land. Cast it on the tank just before Crushing Blow.',
  },
};

/** Spell bar order. */
export const SPELL_ORDER: SpellId[] = ['heal', 'renew', 'shield'];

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

const goblin = (every: number) => ({ kind: 'goblin' as const, name: 'Goblin', hp: 800, xp: 10, hit: [80, 110] as const, every });
const shroom = (every: number) => ({ kind: 'shroom' as const, name: 'Sporeling', hp: 900, xp: 10, hit: [65, 90] as const, every });

export const ROOMS: RoomDef[] = [
  {
    id: 'warren', name: 'Room 1 · Goblin Warren',
    tip: 'Brom is targeted. Tap Heal once he has taken real damage: healing a nearly full bar wastes mana.',
    enemies: [goblin(2), goblin(2.1), goblin(1.9)],
  },
  {
    id: 'hollow', name: 'Room 2 · Fungal Hollow', unlock: 'renew',
    tip: 'Spore Burst hits everyone. Target people and put Renew on them before it lands.',
    aoe: { name: 'Spore Burst', every: 7, damage: [55, 80], first: 5, warnAt: 2 },
    enemies: [shroom(2.2), shroom(2.3), shroom(2.1)],
  },
  {
    id: 'gorvak', name: 'Boss · Gorvak the Crusher', unlock: 'shield', boss: true,
    tip: 'Watch the cast bar. Shield Brom just before Crushing Blow lands, not after.',
    enemies: [{
      kind: 'ogre', name: 'Gorvak', hp: 3600, xp: 100, hit: [110, 140], every: 2,
      big: { name: 'Crushing Blow', every: 13, cast: 2.5, damage: 520, first: 8 },
      bolt: { name: 'Shadow Bolt', every: 6.5, damage: [150, 200], first: 4, travel: 1 / 3 },
    }],
  },
];
