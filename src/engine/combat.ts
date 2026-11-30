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
// Threat, as in WoW: the tank builds it from his damage (times his tanking bonus), you from effective healing
// (half of it, split across the living enemies; overhealing adds none). The enemies attack you if your threat passes
// 130% of the tank's. He taunts them back after a few seconds; Recede wipes your threat at once.
export const TANK_THREAT = 2;
/** The tank's head start from pulling, per point of his damage per second. */
export const TANK_OPENER = 15;
export const HEAL_THREAT = 0.5;
export const PULL = 1.3;
export const TAUNT_DELAY = 3;
export const TAUNT_COOLDOWN = 10;

/**
 * Who the enemies hit: the tank while he stands, then whoever has the most threat, which is the hardest-hitting
 * damage dealer still alive, and you last.
 */
export function aggroTarget(s: CombatState): number {
  if (s.party[TANK].hp > 0) return healerAlive(s) && s.threat[HEALER] > s.threat[TANK] * PULL ? HEALER : TANK;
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
  /** The dungeon's blue set, which its boss can drop. */
  lootSet?: string;
}

export function createCombat(baseRoom: RoomDef, known: SpellId[], seed: number, levels: Levels = {}): CombatState {
  const roomPower = power(levels.room ?? 1);
  const room = scaleRoom(baseRoom, roomPower);
  const level = levels.party ?? 1;
  const yourPower = power(level);
  const mods: Mods = { heal: 1, mana: 1, regen: 1, haste: 1, crit: 0, ...levels.mods };
  const maxMana = Math.round(MAX_MANA * yourPower * mods.mana);
  const s: CombatState = {
    rng: seed >>> 0, time: 0, room, known: [...known], level, mods, lootLevel: levels.lootLevel ?? 0, lootSet: levels.lootSet, loot: [],
    party: [], enemies: [],
    mana: maxMana, maxMana, lastSpend: -99, gcd: 0, cooldowns: {}, quick: 0, instant: false,
    cast: null, aoeTimer: room.aoe?.first ?? 0, aoeWarned: false, pending: [], threat: [0, 0, 0, 0, 0], aggroOn: TANK, pulled: 0, tauntCd: 0,
    stats: { healing: 0, overhealing: 0, manaSpent: 0, absorbed: 0, time: 0, xp: 0 }, outcome: null,
  };
  // Power levelling: the tank and damage dealers are at the dungeon's level, only you grow with yours. Out-levelling a
  // dungeon makes healing easy, but fights still take as long, because nobody else hits harder.
  s.party = PARTY.map((base, i) => scaleMember(base, i === HEALER ? yourPower : roomPower)).map(def => ({ def, hp: def.maxHp, absorb: 0, hot: null, weakenedSoul: 0, attackTimer: roll(s, 0, ATTACK_ANIM), debuffs: [] }));
  s.threat[TANK] = s.party[TANK].def.dps * TANK_OPENER;
  s.enemies = room.enemies.map(def => ({
    def, hp: def.hp, maxHp: def.hp, dead: false, attackTimer: roll(s, 0.4, def.every),
    bigTimer: def.big?.first ?? 0, boltTimer: def.bolt?.first ?? 0, afflictTimer: def.afflict?.first ?? 0, casting: null,
  }));
  return s;
}

/** What a spell costs and does for you in this fight: a chosen rank, or by default your highest, boosted by your gear. */
export function spellNow(s: CombatState, spell: SpellId, rank?: number) {
  const r = spellRank(spell, rank ?? rankAt(spell, s.level));
  const g = (n: number) => Math.round(n * s.mods.heal);
  const sh = s.mods.spellHeal?.[spell] ?? 1;
  return {
    ...r, heal: r.heal && Math.round(g(r.heal) * sh), hot: Math.round(g(r.hot) * (s.mods.hotMult ?? 1) * sh), absorb: Math.round(g(r.absorb) * (s.mods.absorbMult ?? 1)),
    cost: Math.round(r.cost * (s.mods.cost ?? 1) * (s.mods.spellCost?.[spell] ?? 1)),
  };
}

/** A spell's cast time for you, sped up by Haste. */
/** Cast time now: base ÷ Haste, and faster while a set bonus's quickening lasts. */
export const castTime = (s: CombatState, spell: SpellId) =>
  (SPELLS[spell].cast && Math.max(0.5, SPELLS[spell].cast - (spell === 'lesserHeal' || spell === 'heal' ? s.mods.castCut ?? 0 : 0) - (s.mods.spellCast?.[spell] ?? 0))) / (s.mods.haste * (s.quick > 0 ? 1 + (s.mods.critHaste ?? 0) : 1));
/** How long a set bonus's faster casting lasts. */
export const QUICK_SECONDS = 8;
/** Inner Clarity's extra crit chance on the spell it empowers. */
export const CLARITY_CRIT = 0.25;

/** A direct heal lands: it can be critical (1.5×), which can trigger set bonuses. Renewal's ticks and wards can't crit, as in Classic. */
function land(s: CombatState, ev: GameEvent[], rank: { heal?: number; cost: number; critBonus?: number }, spell: SpellId, target: number, fromInstant = false) {
  const amount = rank.heal;
  if (!amount) return;
  // A group heal lands on everyone alive (each can crit on its own).
  if (SPELLS[spell].group) {
    const was = s.instant;
    s.party.forEach((m, i) => { if (m.hp > 0) landOne(s, ev, amount, rank.cost, spell, i, fromInstant || (s.instant && !was), rank.critBonus); });
    return;
  }
  landOne(s, ev, amount, rank.cost, spell, target, fromInstant, rank.critBonus);
  // Set bonus: some of it splashes onto the most hurt other party member.
  if (s.mods.splash) {
    const other = s.party.map((m, i) => ({ m, i })).filter(({ m, i }) => i !== target && m.hp > 0 && m.hp < m.def.maxHp)
      .sort((a, b) => a.m.hp / a.m.def.maxHp - b.m.hp / b.m.def.maxHp)[0];
    if (other) heal(s, ev, other.i, Math.round(amount * s.mods.splash), 'splash');
  }
}

function landOne(s: CombatState, ev: GameEvent[], amount: number, cost: number, spell: SpellId, target: number, fromInstant: boolean, critBonus = 0) {
  const m = s.party[target];
  // Set bonus: heals on someone low heal more.
  if (s.mods.lowBoost && m.hp / m.def.maxHp < s.mods.lowBoost.below) amount = Math.round(amount * s.mods.lowBoost.mult);
  const crit = roll(s) < s.mods.crit + critBonus;
  heal(s, ev, target, crit ? Math.round(amount * (s.mods.critMult ?? CRIT_HEAL)) : amount, spell, crit);
  if (!crit) return;
  if (s.mods.critRefund) s.mana = Math.min(s.maxMana, s.mana + cost * s.mods.critRefund);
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
  if (def.selfOnly) target = HEALER;
  const m = s.party[target];
  const reject = (reason: Extract<GameEvent, { type: 'rejected' }>['reason']) => ({ state, events: [{ type: 'rejected', spell, reason } as GameEvent] });
  if (s.outcome) return reject('over');
  if (!healerAlive(s)) return reject('fallen');
  if (!s.known.includes(spell)) return reject('unknown');
  if (chosenRank !== undefined && (chosenRank < 1 || chosenRank > rankAt(spell, s.level))) return reject('unknown');
  if (!def.dropsThreat && (!m || m.hp <= 0)) return reject('dead');
  // Inner Clarity is off the global cooldown (as Inner Focus is), but not usable mid-cast.
  if (s.cast || (s.gcd > 0 && !def.empowers)) return reject('busy');
  if ((s.cooldowns[spell] ?? 0) > 0) return reject('cooldown');
  if (def.lockout && m.weakenedSoul > 0) return reject('locked');
  const rank = spellNow(s, spell, chosenRank);
  // Inner Clarity: this spell is free and likelier to crit.
  const free = !!s.empowered && !def.empowers && rank.cost > 0;
  if (free) { rank.cost = 0; rank.critBonus = CLARITY_CRIT; s.empowered = false; }
  if (s.mana < rank.cost) return reject('oom');

  if (def.empowers) {
    s.empowered = true;
    if (def.cooldown) s.cooldowns[spell] = def.cooldown;
    ev.push({ type: 'instant', spell, rank: rank.rank, target: HEALER });
    ev.push({ type: 'buff', buff: 'empowered' });
    return { state: s, events: ev };
  }

  if (def.dispels) {
    if (!m.debuffs.length) return reject('nothing');
    spend(s, rank.cost);
    s.gcd = GCD;
    ev.push({ type: 'instant', spell, rank: rank.rank, target });
    for (const gone of m.debuffs) ev.push({ type: 'cleansed', target, name: gone.name, kind: gone.kind, byYou: true });
    m.debuffs = [];
    return { state: s, events: ev };
  }
  if (def.dropsThreat) {
    spend(s, rank.cost);
    s.gcd = GCD;
    if (def.cooldown) s.cooldowns[spell] = def.cooldown - (spell === 'fade' ? s.mods.fadeCd ?? 0 : 0);
    const had = aggroTarget(s);
    s.threat[HEALER] = 0;
    ev.push({ type: 'instant', spell, rank: rank.rank, target: HEALER });
    if (had === HEALER) { ev.push({ type: 'aggro', on: aggroTarget(s) }); s.aggroOn = aggroTarget(s); }
    return { state: s, events: ev };
  }
  if (def.cast > 0 && s.instant) {
    // Set bonus: this cast is instant.
    s.instant = false;
    spend(s, rank.cost);
    s.gcd = GCD;
    ev.push({ type: 'instant', spell, rank: rank.rank, target });
    land(s, ev, rank, spell, target, true);
    return { state: s, events: ev };
  }
  if (def.cast > 0) {
    s.cast = { spell, rank: rank.rank, target, elapsed: 0, ...(free ? { free } : {}) };
    ev.push({ type: 'castStart', spell, rank: rank.rank, target });
    return { state: s, events: ev };
  }
  spend(s, rank.cost);
  s.gcd = GCD;
  if (def.cooldown) s.cooldowns[spell] = def.cooldown;
  if (rank.hot && def.ticks) {
    m.hot = { ticksLeft: def.ticks, tickTimer: 0, perTick: rank.hot / def.ticks, every: 1 / (s.mods.hotRate ?? 1) };
    // Set bonus: Renewal also lifts a disease.
    const k = s.mods.renewCleanses ? m.debuffs.findIndex(d => d.kind === 'disease') : -1;
    if (k >= 0) { const [gone] = m.debuffs.splice(k, 1); ev.push({ type: 'cleansed', target, name: gone.name, kind: gone.kind, byYou: true }); }
  }
  if (rank.absorb) m.absorb = rank.absorb;
  if (def.lockout) m.weakenedSoul = Math.max(0, def.lockout.seconds - (s.mods.lockoutCut ?? 0));
  ev.push({ type: 'instant', spell, rank: rank.rank, target });
  // An instant direct heal (Desperate Plea) lands at once.
  if (rank.heal) land(s, ev, rank, spell, target);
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
  // Fast regen after a few seconds without spending; a talent keeps some of it while casting.
  const rate = isFocused(s) ? REGEN_FAST : REGEN_SLOW + (REGEN_FAST - REGEN_SLOW) * (s.mods.castRegen ?? 0);
  s.mana = Math.min(s.maxMana, s.mana + rate * power(s.level) * s.mods.regen * dt);
  s.gcd = Math.max(0, s.gcd - dt);
  for (const k of Object.keys(s.cooldowns) as SpellId[]) s.cooldowns[k] = Math.max(0, (s.cooldowns[k] ?? 0) - dt);
  s.quick = Math.max(0, s.quick - dt);

  // Your cast.
  if (s.cast && !healerAlive(s)) s.cast = null;
  if (s.cast) {
    s.cast.elapsed += dt;
    if (s.cast.elapsed >= castTime(s, s.cast.spell)) {
      const { spell, target, rank: castRank, free } = s.cast;
      s.cast = null;
      s.gcd = CAST_RECOVERY;
      const rank = spellNow(s, spell, castRank);
      if (free) { rank.cost = 0; rank.critBonus = CLARITY_CRIT; }
      if (s.mana >= rank.cost) {
        spend(s, rank.cost);
        ev.push({ type: 'castEnd', spell, rank: castRank, target });
        land(s, ev, rank, spell, target);
      }
    }
  }

  // Heals over time, and debuffs wearing off.
  s.party.forEach((m, i) => {
    m.weakenedSoul = Math.max(0, m.weakenedSoul - dt);
    for (const d of [...m.debuffs]) {
      if (m.hp <= 0) break;
      d.tickTimer += dt;
      if (d.tickTimer >= 1) { d.tickTimer -= 1; d.left -= 1; damage(s, ev, i, d.perTick, d.name); }
      if (d.left <= 0) { m.debuffs = m.debuffs.filter(x => x !== d); ev.push({ type: 'cleansed', target: i, name: d.name, kind: d.kind, byYou: false }); }
    }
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
      const item = rollDrop(s, !!s.room.boss);
      if (item) { s.loot.push(item); ev.push({ type: 'loot', enemy: targetIdx, item }); }
    }
  }

  // Threat: the tank builds it while he fights; he taunts the enemies off you after a few seconds.
  if (s.party[TANK].hp > 0 && s.enemies.some(e => !e.dead)) s.threat[TANK] += s.party[TANK].def.dps * TANK_THREAT * dt;
  s.tauntCd = Math.max(0, s.tauntCd - dt);
  if (aggroTarget(s) === HEALER && s.party[TANK].hp > 0) {
    s.pulled += dt;
    if (s.pulled >= TAUNT_DELAY && s.tauntCd <= 0) {
      s.threat[TANK] = s.threat[HEALER] * 1.1;
      s.tauntCd = TAUNT_COOLDOWN;
      ev.push({ type: 'taunt' });
    }
  } else s.pulled = 0;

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
    const af = e.def.afflict;
    if (af) {
      e.afflictTimer -= dt;
      if (e.afflictTimer <= 0) {
        e.afflictTimer = af.every;
        // Anyone alive without it already (the tank too).
        const pool = s.party.map((m, i) => ({ m, i })).filter(({ m }) => m.hp > 0 && !m.debuffs.some(d => d.name === af.name));
        if (pool.length) {
          const { m, i } = pool[Math.floor(roll(s) * pool.length)];
          m.debuffs.push({ name: af.name, kind: af.kind, perTick: Math.round(af.perTick), left: af.seconds, tickTimer: 0 });
          ev.push({ type: 'afflict', target: i, name: af.name, kind: af.kind });
        }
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

  const now = aggroTarget(s);
  if (now !== s.aggroOn && s.party[TANK].hp > 0 && (now === HEALER || s.aggroOn === HEALER)) ev.push({ type: 'aggro', on: now });
  s.aggroOn = now;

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
  const foes = s.enemies.filter(e => !e.dead).length;
  // Threat ignores your Spell Power (the tank gears up alongside you), so better gear doesn't make you pull more.
  if (foes) s.threat[HEALER] += (eff * HEAL_THREAT * (s.mods.threat ?? 1)) / (foes * Math.max(1, s.mods.heal));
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
  if (m.hp <= 0) { m.hot = null; m.absorb = 0; m.weakenedSoul = 0; m.debuffs = []; ev.push({ type: 'death', target }); }
}
