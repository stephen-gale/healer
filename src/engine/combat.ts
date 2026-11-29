// One room's fight. Pure: every function takes a state and returns a new state plus the events that happened,
// with no DOM and no clock. The UI calls step() with a fixed timestep and plays the events.
import { HEALER, PARTY, SPELLS, TANK } from '../data/content';
import { roll } from './rng';
/** A critical heal heals this much more (kept here so the engine doesn't depend on item data). */
const CRIT_HEAL = 1.5;
import { power, scaleMember, scaleRoom } from './scaling';
import { rankAt, spellRank } from './ranks';
import { rollDrop } from './loot';
import type { CombatState, GameEvent, Member, Mods, Result, RoomDef, SpellId } from './types';

/** Fixed simulation timestep, in seconds. */
export const STEP = 0.05;
export const MAX_MANA = 1000;
/** Seconds without spending mana before fast regen starts. */
export const FOCUS_DELAY = 4;
export const REGEN_SLOW = 5;
export const REGEN_FAST = 24;
/** Global cooldown after an instant spell, and the short pause after a cast finishes. */
export const GCD = 1;
export const CAST_RECOVERY = 0.3;
/** Seconds between party attack animations. */
export const ATTACK_ANIM = 1.2;
/** Hits meant for the tank do this much more to anyone else: they have no armour. */
export const NO_ARMOUR = 1.5;

/**
 * Who the enemies hit: the tank while he stands, then whoever has the most threat, which is the hardest-hitting
 * damage dealer still alive, and you last.
 */
export function aggroTarget(s: CombatState): number {
  if (s.party[TANK].hp > 0) return TANK;
  const alive = s.party.map((m, i) => ({ m, i })).filter(({ m }) => m.hp > 0);
  if (!alive.length) return TANK;
  return alive.sort((a, b) => (a.i === HEALER ? 1 : 0) - (b.i === HEALER ? 1 : 0) || b.m.def.dps - a.m.def.dps)[0].i;
}

/** You can cast while you're alive. */
export const healerAlive = (s: CombatState) => s.party[HEALER].hp > 0;

export interface Levels {
  /** Your level: scales you (your health, mana and spell ranks). */
  party?: number;
  /** The dungeon's level: scales its enemies and the rest of your party, who are always at the dungeon's level. */
  room?: number;
  /** Your attributes' effects (from level and gear). Missing = 1 each: a full set of green gear of your level. */
  mods?: Partial<Mods>;
  /** Item level of anything that drops in this fight (0 = no drops, as in most tests). */
  lootLevel?: number;
}

export function createCombat(baseRoom: RoomDef, known: SpellId[], seed: number, levels: Levels = {}): CombatState {
  const roomPower = power(levels.room ?? 1);
  const room = scaleRoom(baseRoom, roomPower);
  const level = levels.party ?? 1;
  const yourPower = power(level);
  const mods: Mods = { heal: 1, mana: 1, regen: 1, haste: 1, crit: 0, ...levels.mods };
  const maxMana = Math.round(MAX_MANA * yourPower * mods.mana);
  const s: CombatState = {
    rng: seed >>> 0, time: 0, room, known: [...known], level, mods, lootLevel: levels.lootLevel ?? 0, loot: [],
    party: [], enemies: [],
    mana: maxMana, maxMana, lastSpend: -99, gcd: 0, cooldowns: {}, quick: 0, instant: false,
    cast: null, aoeTimer: room.aoe?.first ?? 0, aoeWarned: false, pending: [],
    stats: { healing: 0, overhealing: 0, manaSpent: 0, absorbed: 0, time: 0, xp: 0 }, outcome: null,
  };
  // Power levelling: the tank and damage dealers are at the dungeon's level, only you grow with yours. Out-levelling a
  // dungeon makes healing easy, but fights still take as long, because nobody else hits harder.
  s.party = PARTY.map((base, i) => scaleMember(base, i === HEALER ? yourPower : roomPower)).map(def => ({ def, hp: def.maxHp, absorb: 0, hot: null, weakenedSoul: 0, attackTimer: roll(s, 0, ATTACK_ANIM) }));
  s.enemies = room.enemies.map(def => ({
    def, hp: def.hp, maxHp: def.hp, dead: false, attackTimer: roll(s, 0.4, def.every),
    bigTimer: def.big?.first ?? 0, boltTimer: def.bolt?.first ?? 0, casting: null,
  }));
  return s;
}

/** What a spell costs and does for you in this fight: a chosen rank, or by default your highest, boosted by your gear. */
export function spellNow(s: CombatState, spell: SpellId, rank?: number) {
  const r = spellRank(spell, rank ?? rankAt(spell, s.level));
  const g = (n: number) => Math.round(n * s.mods.heal);
  return { ...r, heal: g(r.heal), hot: g(r.hot), absorb: g(r.absorb) };
}

/** A spell's cast time for you, sped up by Haste. */
/** Cast time now: base ÷ Haste, and faster while a set bonus's quickening lasts. */
export const castTime = (s: CombatState, spell: SpellId) =>
  SPELLS[spell].cast / (s.mods.haste * (s.quick > 0 ? 1 + (s.mods.critHaste ?? 0) : 1));
/** How long a set bonus's faster casting lasts. */
export const QUICK_SECONDS = 8;

/** A direct heal lands: it can be critical (1.5×), which can trigger set bonuses. Renewal's ticks and wards can't crit, as in Classic. */
function land(s: CombatState, ev: GameEvent[], amount: number | undefined, spell: SpellId, target: number, fromInstant = false) {
  if (!amount) return;
  const crit = roll(s) < s.mods.crit;
  heal(s, ev, target, crit ? Math.round(amount * CRIT_HEAL) : amount, spell, crit);
  if (!crit) return;
  if (s.mods.critHaste) { s.quick = QUICK_SECONDS; ev.push({ type: 'buff', buff: 'quick' }); }
  // A heal made instant by the bonus can't make the next one instant too (no endless chains).
  if (s.mods.critInstant && !s.instant && !fromInstant) { s.instant = true; ev.push({ type: 'buff', buff: 'instant' }); }
}

/** Fast regen is on: no mana spent for FOCUS_DELAY seconds. */
export const isFocused = (s: CombatState) => s.time - s.lastSpend > FOCUS_DELAY;

/** Seconds left on a heal over time, for display. */
export const hotRemaining = (m: Member) => (m.hot ? m.hot.ticksLeft * (m.hot.every ?? 1) - m.hot.tickTimer : 0);

/** Start casting a spell on a party member: a chosen rank (from the spell bar), or your highest. */
export function cast(state: CombatState, spell: SpellId, target: number, chosenRank?: number): Result {
  const s = structuredClone(state);
  const ev: GameEvent[] = [];
  const def = SPELLS[spell];
  const m = s.party[target];
  const reject = (reason: Extract<GameEvent, { type: 'rejected' }>['reason']) => ({ state, events: [{ type: 'rejected', spell, reason } as GameEvent] });
  if (s.outcome) return reject('over');
  if (!healerAlive(s)) return reject('fallen');
  if (!s.known.includes(spell)) return reject('unknown');
  if (chosenRank !== undefined && (chosenRank < 1 || chosenRank > rankAt(spell, s.level))) return reject('unknown');
  if (!m || m.hp <= 0) return reject('dead');
  if (s.cast || s.gcd > 0) return reject('busy');
  if ((s.cooldowns[spell] ?? 0) > 0) return reject('cooldown');
  if (def.lockout && m.weakenedSoul > 0) return reject('locked');
  const rank = spellNow(s, spell, chosenRank);
  if (s.mana < rank.cost) return reject('oom');

  if (def.cast > 0 && s.instant) {
    // Set bonus: this cast is instant.
    s.instant = false;
    spend(s, rank.cost);
    s.gcd = GCD;
    ev.push({ type: 'instant', spell, rank: rank.rank, target });
    land(s, ev, rank.heal, spell, target, true);
    return { state: s, events: ev };
  }
  if (def.cast > 0) {
    s.cast = { spell, rank: rank.rank, target, elapsed: 0 };
    ev.push({ type: 'castStart', spell, rank: rank.rank, target });
    return { state: s, events: ev };
  }
  spend(s, rank.cost);
  s.gcd = GCD;
  if (def.cooldown) s.cooldowns[spell] = def.cooldown;
  if (rank.hot && def.ticks) {
    m.hot = { ticksLeft: def.ticks, tickTimer: 0, perTick: rank.hot / def.ticks, every: 1 / (s.mods.hotRate ?? 1) };
  }
  if (rank.absorb) m.absorb = rank.absorb;
  if (def.lockout) m.weakenedSoul = def.lockout.seconds;
  ev.push({ type: 'instant', spell, rank: rank.rank, target });
  return { state: s, events: ev };
}

/** Advance the fight by dt seconds (use STEP). */
export function step(state: CombatState, dt = STEP): Result {
  if (state.outcome) return { state, events: [] };
  const s = structuredClone(state);
  const ev: GameEvent[] = [];
  s.time += dt;
  s.stats.time += dt;

  // Regen grows with your mana pool (both scale with your level).
  // Regen grows with your level (as your mana pool does) and with Spirit.
  s.mana = Math.min(s.maxMana, s.mana + (isFocused(s) ? REGEN_FAST : REGEN_SLOW) * power(s.level) * s.mods.regen * dt);
  s.gcd = Math.max(0, s.gcd - dt);
  for (const k of Object.keys(s.cooldowns) as SpellId[]) s.cooldowns[k] = Math.max(0, (s.cooldowns[k] ?? 0) - dt);
  s.quick = Math.max(0, s.quick - dt);

  // Your cast.
  if (s.cast && !healerAlive(s)) s.cast = null;
  if (s.cast) {
    s.cast.elapsed += dt;
    if (s.cast.elapsed >= castTime(s, s.cast.spell)) {
      const { spell, target, rank: castRank } = s.cast;
      s.cast = null;
      s.gcd = CAST_RECOVERY;
      const rank = spellNow(s, spell, castRank);
      if (s.mana >= rank.cost) {
        spend(s, rank.cost);
        ev.push({ type: 'castEnd', spell, rank: castRank, target });
        land(s, ev, rank.heal, spell, target);
      }
    }
  }

  // Heals over time, and debuffs wearing off.
  s.party.forEach((m, i) => {
    m.weakenedSoul = Math.max(0, m.weakenedSoul - dt);
    if (!m.hot) return;
    m.hot.tickTimer += dt;
    const every = m.hot.every ?? 1;
    if (m.hot.tickTimer >= every) {
      m.hot.tickTimer -= every;
      m.hot.ticksLeft -= 1;
      heal(s, ev, i, m.hot.perTick, 'renew');
    }
    if (m.hot && m.hot.ticksLeft <= 0) m.hot = null;
  });

  // The party fights the first enemy still standing.
  const targetIdx = s.enemies.findIndex(e => !e.dead);
  if (targetIdx >= 0) {
    const tgt = s.enemies[targetIdx];
    s.party.forEach((m, i) => {
      if (m.hp <= 0 || !m.def.dps) return;
      tgt.hp -= m.def.dps * dt;
      m.attackTimer -= dt;
      if (m.attackTimer <= 0) { m.attackTimer = ATTACK_ANIM; ev.push({ type: 'memberAttack', member: i, enemy: targetIdx }); }
    });
    if (tgt.hp <= 0) {
      tgt.hp = 0; tgt.dead = true; s.stats.xp += tgt.def.xp;
      ev.push({ type: 'enemyDied', enemy: targetIdx, xp: tgt.def.xp });
      const item = rollDrop(s, !!s.room.boss, !!s.room.endgame);
      if (item) { s.loot.push(item); ev.push({ type: 'loot', enemy: targetIdx, item }); }
    }
  }

  // Enemies.
  s.enemies.forEach((e, ei) => {
    if (e.dead) return;
    e.attackTimer -= dt;
    if (e.attackTimer <= 0 && !e.casting) {
      e.attackTimer = e.def.every;
      ev.push({ type: 'enemyAttack', enemy: ei });
      hitAggro(s, ev, roll(s, ...e.def.hit), e.def.name);
    }
    const big = e.def.big;
    if (big) {
      if (e.casting) {
        e.casting.elapsed += dt;
        if (e.casting.elapsed >= big.cast) {
          e.casting = null;
          e.bigTimer = big.every;
          ev.push({ type: 'bigHit', enemy: ei, name: big.name });
          hitAggro(s, ev, big.damage, big.name);
        }
      } else {
        e.bigTimer -= dt;
        if (e.bigTimer <= 0) { e.casting = { elapsed: 0 }; ev.push({ type: 'enemyCastStart', enemy: ei, name: big.name, duration: big.cast }); }
      }
    }
    const bolt = e.def.bolt;
    if (bolt) {
      e.boltTimer -= dt;
      if (e.boltTimer <= 0) {
        e.boltTimer = bolt.every;
        const alive = s.party.map((m, i) => ({ m, i })).filter(({ m }) => m.hp > 0);
        const pool = alive.some(x => x.i !== TANK) ? alive.filter(x => x.i !== TANK) : alive;
        if (pool.length) {
          const { i } = pool[Math.floor(roll(s) * pool.length)];
          s.pending.push({ target: i, damage: roll(s, ...bolt.damage), delay: bolt.travel, source: bolt.name });
          ev.push({ type: 'bolt', enemy: ei, target: i, travel: bolt.travel });
        }
      }
    }
  });

  // Projectiles landing.
  for (const p of s.pending) p.delay -= dt;
  for (const p of s.pending.filter(p => p.delay <= 0)) damage(s, ev, p.target, p.damage, p.source);
  s.pending = s.pending.filter(p => p.delay > 0);

  // Room-wide attacks.
  const aoe = s.room.aoe;
  if (aoe && s.enemies.some(e => !e.dead)) {
    s.aoeTimer -= dt;
    if (!s.aoeWarned && s.aoeTimer <= aoe.warnAt) { s.aoeWarned = true; ev.push({ type: 'aoeWarning', name: aoe.name, in: s.aoeTimer }); }
    if (s.aoeTimer <= 0) {
      s.aoeTimer = aoe.every;
      s.aoeWarned = false;
      ev.push({ type: 'aoe', name: aoe.name });
      s.party.forEach((_, i) => damage(s, ev, i, roll(s, ...aoe.damage), aoe.name));
    }
  }

  // Outcome.
  // Only the whole party falling is a wipe: without the tank or you, the rest fight on.
  if (s.party.every(m => m.hp <= 0)) s.outcome = 'wipe';
  else if (s.enemies.every(e => e.dead)) s.outcome = 'clear';
  if (s.outcome) { s.cast = null; s.pending = []; ev.push({ type: 'outcome', outcome: s.outcome }); }
  return { state: s, events: ev };
}

/** Give up the fight: it ends as a wipe (the run ends, XP from kills so far is kept). */
export function concede(state: CombatState): Result {
  if (state.outcome) return { state, events: [] };
  const s = structuredClone(state);
  s.outcome = 'wipe';
  s.cast = null;
  s.pending = [];
  return { state: s, events: [{ type: 'outcome', outcome: 'wipe' }] };
}

/** A hit aimed at the tank: lands on whoever has aggro, harder if they aren't the tank. */
function hitAggro(s: CombatState, ev: GameEvent[], raw: number, source: string) {
  const t = aggroTarget(s);
  damage(s, ev, t, t === TANK ? raw : raw * NO_ARMOUR, source);
}

function spend(s: CombatState, cost: number) {
  s.mana -= cost;
  s.lastSpend = s.time;
  s.stats.manaSpent += cost;
}

function heal(s: CombatState, ev: GameEvent[], target: number, amount: number, source: string, crit = false) {
  const m = s.party[target];
  if (m.hp <= 0) return;
  const eff = Math.min(amount, m.def.maxHp - m.hp);
  m.hp += eff;
  s.stats.healing += eff;
  s.stats.overhealing += amount - eff;
  ev.push({ type: 'heal', target, amount: eff, overheal: amount - eff, source, ...(crit ? { crit } : {}) });
}

function damage(s: CombatState, ev: GameEvent[], target: number, raw: number, source: string) {
  const m = s.party[target];
  if (m.hp <= 0) return;
  let amount = Math.round(raw);
  const absorbed = Math.min(m.absorb, amount);
  m.absorb -= absorbed;
  amount -= absorbed;
  s.stats.absorbed += absorbed;
  m.hp = Math.max(0, m.hp - amount);
  ev.push({ type: 'damage', target, amount, absorbed, source });
  if (m.hp <= 0) { m.hot = null; m.absorb = 0; m.weakenedSoul = 0; ev.push({ type: 'death', target }); }
}
