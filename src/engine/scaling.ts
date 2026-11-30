// Level scaling, as in WoW levelling: your party (health, damage) and your spells (healing, shields) grow with your
// level; a dungeon's enemies (health, damage) are set by the dungeon's level. At the dungeon's own level the fight plays
// exactly as authored in src/data; out-levelling a dungeon makes it easier.
import type { EnemyDef, MemberDef, RoomDef } from './types';

/** Power at a level: 1 at level 1, +10% of that per level after. */
export const POWER_PER_LEVEL = 0.1;
export const power = (level: number) => 1 + POWER_PER_LEVEL * (Math.max(1, level) - 1);

const r = (n: number, f: number) => Math.round(n * f);
const range = (v: readonly [number, number], f: number) => [r(v[0], f), r(v[1], f)] as const;

export function scaleMember(def: MemberDef, f: number): MemberDef {
  return { ...def, maxHp: r(def.maxHp, f), dps: def.dps * f };
}

export function scaleEnemy(def: EnemyDef, f: number): EnemyDef {
  return {
    ...def,
    hp: r(def.hp, f),
    hit: range(def.hit, f),
    big: def.big && { ...def.big, damage: r(def.big.damage, f) },
    bolt: def.bolt && { ...def.bolt, damage: range(def.bolt.damage, f) },
    afflict: def.afflict && { ...def.afflict, perTick: def.afflict.perTick * f },
  };
}

export function scaleRoom(room: RoomDef, f: number): RoomDef {
  return { ...room, aoe: room.aoe && { ...room.aoe, damage: range(room.aoe.damage, f) }, enemies: room.enemies.map(e => scaleEnemy(e, f)) };
}
