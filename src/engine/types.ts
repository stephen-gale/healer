// Shapes shared by the engine, the content tables and the UI.

export type SpellId = 'lesserHeal' | 'heal' | 'flashHeal' | 'renew' | 'shield' | 'fade' | 'dispel' | 'prayer' | 'plea' | 'clarity';

/** Kinds of harmful effect an enemy can leave on the party, each removed by its own spell. */
export type DebuffKind = 'disease' | 'magic';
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
  /** Heals every living party member (the amount is per person). */
  group?: boolean;
  /** Removes every disease and magic effect from the target. */
  dispels?: boolean;
  /** Drops all your threat, so enemies go back to the tank (no target needed). */
  dropsThreat?: boolean;
  /** Learned from a talent (by id), not from levelling. */
  talent?: string;
  /** Always lands on you (no target needed). */
  selfOnly?: boolean;
  /** Your next spell costs no mana and is 25% likelier to crit; off the global cooldown. */
  empowers?: boolean;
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
/** A disease or magic effect an enemy leaves on someone: damage every second until it wears off or is removed. */
export interface AfflictDef { name: string; kind: DebuffKind; every: number; first: number; perTick: number; seconds: number }
export interface AoeDef { name: string; every: number; damage: Range; first: number; warnAt: number }

export type EnemyKind =
  | 'goblin' | 'shroom' | 'ogre'
  | 'skeleton' | 'ghoul' | 'lich'
  | 'imp' | 'golem' | 'overseer'
  | 'wolf' | 'treant' | 'thornback'
  | 'crab' | 'tidecaller' | 'brinescale'
  | 'harpy' | 'stormling' | 'stormlord'
  | 'sentinel' | 'acolyte' | 'vaelith'
  | 'troll' | 'wisp' | 'queen'
  // Added with the longer runs (two new kinds and a sub boss per dungeon).
  | 'slinger' | 'bat' | 'fungalking'
  | 'skelwarrior' | 'drowned' | 'ossin'
  | 'slime' | 'gargoyle' | 'scorchwing'
  | 'spider' | 'adder' | 'gnarlfang'
  | 'raider' | 'wraith' | 'brann'
  | 'corsair' | 'urchin' | 'bloated'
  | 'wasp' | 'archer' | 'voltwing'
  | 'paladin' | 'stalker' | 'nyx';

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
  afflict?: AfflictDef;
}

export interface RoomDef {
  id: string;
  name: string;
  /** Shown at the start of the room. Never mention a spell here: put spell advice in spellTips. */
  tip: string;
  /** Extra advice added to the tip only if you know that spell. */
  spellTips?: Partial<Record<SpellId, string>>;
  boss?: boolean;
  /** A sub boss halfway through the run (boss is set too): about three quarters of the boss, and its own loot. */
  sub?: boolean;
  /** An end-game boss (level 30): tuned to need the best gear there is (blues and its epic), not just greens. */
  endgame?: boolean;
  /** A named epic this boss can drop (an id in UNIQUES, src/data/items.ts). */
  epic?: string;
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
  /** A named item (key in UNIQUES), such as Vaelith's epic staff. */
  unique?: string;
  /** The enchant on it (an id in ENCHANTS, src/data/enchants.ts): extra points of one attribute. */
  enchant?: string;
}

/** Gear sets: each dungeon has a blue set, keyed by the dungeon's id (src/data/items.ts). */
export type SetId = string;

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
  /** Talent: multiplies the threat your healing makes. */
  threat?: number;
  /** Talent: multiplies every spell's mana cost. */
  cost?: number;
  /** Talent: seconds off Lesser Mend's and Mend's cast. */
  castCut?: number;
  /** Talent: multiplies Renewal's healing. */
  hotMult?: number;
  /** Talent: multiplies Word of Warding's absorb. */
  absorbMult?: number;
  /** Talent: share of your fast mana regen you keep while casting. */
  castRegen?: number;
  /** Talent: seconds off Recede's cooldown. */
  fadeCd?: number;
  // Set bonuses (src/data/items.ts SETS):
  /** Per spell: multiplies its healing (and Renewal's). */
  spellHeal?: Partial<Record<SpellId, number>>;
  /** Per spell: multiplies its mana cost. */
  spellCost?: Partial<Record<SpellId, number>>;
  /** Per spell: seconds off its cast. */
  spellCast?: Partial<Record<SpellId, number>>;
  /** A critical heal heals this many times over (1.5 normally). */
  critMult?: number;
  /** A critical heal gives back this share of the spell's mana. */
  critRefund?: number;
  /** Seconds off Frayed Soul. */
  lockoutCut?: number;
  /** Renewal also removes a disease from its target. */
  renewCleanses?: boolean;
  /** A direct heal also heals the most hurt other party member for this share. */
  splash?: number;
  /** Heals on someone below `below` of their health are multiplied by `mult`. */
  lowBoost?: { below: number; mult: number };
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
  /** Three rooms of mobs, then the boss. */
  rooms: RoomDef[];
  /** The level 30 end-game dungeon: never picked by Start run, only from Dungeon select. */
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
  /** Diseases and magic effects on them. */
  debuffs: Debuff[];
}

export interface Debuff { name: string; kind: DebuffKind; perTick: number; left: number; tickTimer: number }

export interface Enemy {
  def: EnemyDef;
  hp: number;
  maxHp: number;
  dead: boolean;
  attackTimer: number;
  bigTimer: number;
  boltTimer: number;
  afflictTimer: number;
  /** Winding up its big hit. */
  casting: { elapsed: number } | null;
}

/** Damage on its way (a projectile in flight). */
export interface PendingHit { target: number; damage: number; delay: number; source: string }

export interface Cast { spell: SpellId; rank: number; target: number; elapsed: number; /** Empowered (free, likelier to crit). */ free?: boolean }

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
  /** The dungeon's blue set (its boss can drop pieces). */
  lootSet?: string;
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
  /** Your next spell is free and likelier to crit (Inner Clarity). */
  empowered?: boolean;
  aoeTimer: number;
  aoeWarned: boolean;
  pending: PendingHit[];
  /** Threat on the shared table, by party index (only the tank and you build it). */
  threat: number[];
  /** Who the enemies were attacking at the end of the last step (to report changes). */
  aggroOn: number;
  /** Seconds the enemies have been on you while the tank lives (he taunts them back). */
  pulled: number;
  /** Seconds until the tank can taunt again. */
  tauntCd: number;
  stats: CombatStats;
  outcome: Outcome | null;
}

export type RejectReason = 'busy' | 'oom' | 'cooldown' | 'locked' | 'dead' | 'fallen' | 'unknown' | 'over' | 'nothing';

export type GameEvent =
  | { type: 'damage'; target: number; amount: number; absorbed: number; source: string }
  /** The enemies turned on you (your healing out-threatened the tank), or went back to the tank. */
  | { type: 'aggro'; on: number }
  /** An enemy left a disease or magic effect on someone; or it was removed (cleansed) or wore off. */
  | { type: 'afflict'; target: number; name: string; kind: DebuffKind }
  | { type: 'cleansed'; target: number; name: string; kind: DebuffKind; byYou: boolean }
  /** The tank taunted the enemies back off you. */
  | { type: 'taunt' }
  /** A set bonus triggered: faster casting for a while, or the next cast instant. */
  | { type: 'buff'; buff: 'quick' | 'instant' | 'empowered' }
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
