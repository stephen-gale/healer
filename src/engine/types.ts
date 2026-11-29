// Shapes shared by the engine, the content tables and the UI.

export type SpellId = 'lesserHeal' | 'heal' | 'flashHeal' | 'renew' | 'shield';
export type Range = readonly [number, number];

export interface SpellDef {
  id: SpellId;
  name: string;
  /** Shorter name for the spell button, if the full one is long. */
  short?: string;
  /** Level you learn it at (its rank 1). */
  level: number;
  /** Levels each rank is learned at, rank 1 first. Higher ranks heal more and cost more. */
  ranks: number[];
  cost: number;
  /** Cast time in seconds; 0 = instant. */
  cast: number;
  /** Direct heal when the cast finishes. */
  heal?: number;
  /** Heal over time: total healing, split into one tick per second. */
  hot?: number;
  ticks?: number;
  /** Absorb shield. */
  absorb?: number;
  /** Seconds before the spell can be cast again. */
  cooldown?: number;
  /** Debuff it leaves on the target: the same spell can't be cast on them again until it wears off. */
  lockout?: { name: string; seconds: number };
  /** One-line summary for the spell bar. */
  summary: string;
  /** Longer text shown when the spell is learned. */
  learnText: string;
}

export type ClassId = 'tank' | 'rogue' | 'mage' | 'hunter' | 'healer';

export interface MemberDef {
  name: string;
  role: string;
  cls: ClassId;
  maxHp: number;
  /** Damage per second to the current enemy. */
  dps: number;
  melee: boolean;
  colour: string;
}

export interface BigHitDef { name: string; every: number; cast: number; damage: number; first: number }
export interface BoltDef { name: string; every: number; damage: Range; first: number; travel: number }
export interface AoeDef { name: string; every: number; damage: Range; first: number; warnAt: number }

export type EnemyKind =
  | 'goblin' | 'shroom' | 'ogre'
  | 'skeleton' | 'ghoul' | 'lich'
  | 'imp' | 'golem' | 'overseer'
  | 'wolf' | 'treant' | 'thornback'
  | 'sentinel' | 'acolyte' | 'vaelith'
  | 'troll' | 'wisp' | 'queen';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  /** XP for killing it (kept between runs). */
  xp: number;
  /** Auto-attack on the tank. */
  hit: Range;
  every: number;
  big?: BigHitDef;
  bolt?: BoltDef;
}

export interface RoomDef {
  id: string;
  name: string;
  /** Shown at the start of the room. Never mention a spell here: put spell advice in spellTips. */
  tip: string;
  /** Extra advice added to the tip only if you know that spell. */
  spellTips?: Partial<Record<SpellId, string>>;
  boss?: boolean;
  /** An end-game boss (level 20): tuned to need excellent gear (epic or legendary), not just greens. */
  endgame?: boolean;
  aoe?: AoeDef;
  enemies: EnemyDef[];
}

export type Slot = 'head' | 'shoulders' | 'chest' | 'weapon' | 'hands' | 'feet';
export type Rarity = 'poor' | 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

/** Attributes: Spirit (mana regen), Intellect (max mana), Spell Power (healing), Haste (cast speed). */
export type Attr = 'spr' | 'int' | 'sp' | 'hst' | 'crt';

export interface Item {
  id: string;
  slot: Slot;
  rarity: Rarity;
  /** Item level: the level it was made for. */
  level: number;
  name: string;
  /** Attribute points it gives. */
  stats: Partial<Record<Attr, number>>;
  /** The gear set it belongs to, if any (wearing several pieces gives set bonuses). */
  set?: SetId;
}

/** Gear sets. Starward Regalia: the epic set from the level 20 boss. */
export type SetId = 'starward';

/** What your attributes do in a fight, as multipliers (1 = a full set of green gear of your level). */
export interface Mods {
  /** Healing and wards (Spell Power). */
  heal: number;
  /** Maximum mana (Intellect). */
  mana: number;
  /** Mana regen (Spirit). */
  regen: number;
  /** Cast speed (Haste): cast times are divided by this. */
  haste: number;
  /** Chance (0–1) a direct heal is critical, healing 1.5× (Critical Strike). Not a multiplier: 10% at par. */
  crit: number;
  /** Set bonus: Renewal ticks this many times faster (same healing, sooner). */
  hotRate?: number;
  /** Set bonus: after a critical heal, cast speed rises by this share for QUICK_SECONDS. */
  critHaste?: number;
  /** Set bonus: after a critical heal, your next spell with a cast time is instant. */
  critInstant?: boolean;
}

/** Colours for a dungeon's backdrop. */
export interface SceneTheme { wall: string; brick: string; mortar: string; floorA: string; floorB: string; edge: string; flame: string; glow: string }

export interface DungeonDef {
  id: string;
  name: string;
  /** One line about the place, for the home screen. */
  blurb: string;
  /** Suggested levels, shown to the player. Brackets overlap so there's a choice. */
  minLevel: number;
  maxLevel: number;
  /** The level its enemies are scaled to; start run picks the highest one at or below yours. */
  level: number;
  theme: SceneTheme;
  /** Two rooms of mobs, then the boss. */
  rooms: RoomDef[];
  /** The level 20 end-game dungeon: never picked by Start run, only from Dungeon select. */
  endgame?: boolean;
}

export interface Hot { ticksLeft: number; tickTimer: number; perTick: number; /** Seconds between ticks (1 unless a set bonus speeds it up). */ every?: number }

export interface Member {
  def: MemberDef;
  hp: number;
  absorb: number;
  hot: Hot | null;
  /** Seconds left on Frayed Soul (can't be warded again). */
  weakenedSoul: number;
  /** Counts down to the next attack animation (damage itself is continuous). */
  attackTimer: number;
}

export interface Enemy {
  def: EnemyDef;
  hp: number;
  maxHp: number;
  dead: boolean;
  attackTimer: number;
  bigTimer: number;
  boltTimer: number;
  /** Winding up its big hit. */
  casting: { elapsed: number } | null;
}

/** Damage on its way (a projectile in flight). */
export interface PendingHit { target: number; damage: number; delay: number; source: string }

export interface Cast { spell: SpellId; rank: number; target: number; elapsed: number }

export interface CombatStats { healing: number; overhealing: number; manaSpent: number; absorbed: number; time: number; xp: number }

export type Outcome = 'clear' | 'wipe';

export interface CombatState {
  rng: number;
  time: number;
  /** The room, with its enemies already scaled to the dungeon's level. */
  room: RoomDef;
  known: SpellId[];
  /** Your level: sets your spell ranks, mana pool and regen. */
  level: number;
  /** Your attributes' effects (1 = a full set of green gear of your level). */
  mods: Mods;
  /** Item level of drops (0 = none). */
  lootLevel: number;
  /** Items dropped so far in this fight. */
  loot: Item[];
  party: Member[];
  enemies: Enemy[];
  mana: number;
  maxMana: number;
  /** When mana was last spent (drives fast regen). */
  lastSpend: number;
  gcd: number;
  cooldowns: Partial<Record<SpellId, number>>;
  cast: Cast | null;
  /** Seconds of faster casting left (set bonus). */
  quick: number;
  /** Your next spell with a cast time is instant (set bonus). */
  instant: boolean;
  aoeTimer: number;
  aoeWarned: boolean;
  pending: PendingHit[];
  stats: CombatStats;
  outcome: Outcome | null;
}

export type RejectReason = 'busy' | 'oom' | 'cooldown' | 'locked' | 'dead' | 'fallen' | 'unknown' | 'over';

export type GameEvent =
  | { type: 'damage'; target: number; amount: number; absorbed: number; source: string }
  /** A set bonus triggered: faster casting for a while, or the next cast instant. */
  | { type: 'buff'; buff: 'quick' | 'instant' }
  | { type: 'heal'; target: number; amount: number; overheal: number; source: string; crit?: boolean }
  | { type: 'death'; target: number }
  | { type: 'castStart'; spell: SpellId; rank: number; target: number }
  | { type: 'castEnd'; spell: SpellId; rank: number; target: number }
  | { type: 'instant'; spell: SpellId; rank: number; target: number }
  | { type: 'rejected'; spell: SpellId; reason: RejectReason }
  | { type: 'memberAttack'; member: number; enemy: number }
  | { type: 'enemyAttack'; enemy: number }
  | { type: 'enemyCastStart'; enemy: number; name: string; duration: number }
  | { type: 'bigHit'; enemy: number; name: string }
  | { type: 'bolt'; enemy: number; target: number; travel: number }
  | { type: 'aoeWarning'; name: string; in: number }
  | { type: 'aoe'; name: string }
  | { type: 'enemyDied'; enemy: number; xp: number }
  | { type: 'loot'; enemy: number; item: Item }
  | { type: 'outcome'; outcome: Outcome };

export interface Result { state: CombatState; events: GameEvent[] }
