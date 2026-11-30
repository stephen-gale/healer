// A simple healer AI, used by the balance tests (and handy for an auto-play demo later).
// It plays sensibly but not perfectly: if it can't clear a room, the room is too hard.
import { TANK } from '../data/content';
import { aggroTarget, cast, spellNow, step } from './combat';
import { HEALER } from '../data/content';
import type { CombatState, Result, SpellId } from './types';

const can = (s: CombatState, spell: SpellId) =>
  s.known.includes(spell) && !s.cast && s.gcd <= 0 && (s.cooldowns[spell] ?? 0) <= 0 && s.mana >= spellNow(s, spell).cost;

/** The bot's choice this moment, if any. */
export function botChoice(s: CombatState): { spell: SpellId; target: number } | null {
  if (s.cast || s.gcd > 0 || s.party[4].hp <= 0) return null;
  const alive = s.party.map((m, i) => ({ m, i, pct: m.hp / m.def.maxHp })).filter(x => x.m.hp > 0);
  const tank = s.party[TANK];
  const bigComing = s.enemies.some(e => e.casting);
  if (bigComing && tank.absorb <= 0 && tank.weakenedSoul <= 0 && can(s, 'shield')) return { spell: 'shield', target: TANK };
  // Healing pulled the enemies onto you: shed the threat.
  if (aggroTarget(s) === HEALER && tank.hp > 0 && can(s, 'fade')) return { spell: 'fade', target: HEALER };
  // On packs mana has to last three rooms, so it heals later and leaves people part-hurt (as a WoW healer would);
  // on a boss it heals freely.
  const thrifty = !s.room.boss;
  const lowest = [...alive].sort((a, b) => a.pct - b.pct)[0];
  if (lowest && lowest.pct < (thrifty ? 0.25 : 0.3) && can(s, 'flashHeal')) return { spell: 'flashHeal', target: lowest.i };
  // Several hurt at once: the group heal.
  if (alive.filter(x => x.pct < 0.7).length >= 3 && can(s, 'prayer')) return { spell: 'prayer', target: HEALER };
  if (lowest && lowest.pct < (thrifty ? 0.45 : 0.55)) {
    if (can(s, 'heal')) return { spell: 'heal', target: lowest.i };
    if (can(s, 'lesserHeal')) return { spell: 'lesserHeal', target: lowest.i };
  }
  // Remove diseases and magic effects you can.
  const hit = alive.find(x => x.m.debuffs.some(d => d.left > 3));
  if (hit && can(s, 'dispel')) return { spell: 'dispel', target: hit.i };
  const needsHot = alive.filter(x => x.pct < (thrifty ? 0.65 : 0.85) && !x.m.hot).sort((a, b) => a.pct - b.pct)[0];
  if (needsHot && s.mana > 0.3 * s.maxMana && can(s, 'renew')) return { spell: 'renew', target: needsHot.i };
  return null;
}

/** Play a fight to the end with the bot (or with no healing at all). */
export function autoPlay(start: CombatState, heals = true, limit = 600): Result {
  let s = start;
  const events: Result['events'] = [];
  while (!s.outcome && s.time < limit) {
    if (heals) {
      const c = botChoice(s);
      if (c) { const r = cast(s, c.spell, c.target); s = r.state; events.push(...r.events); }
    }
    const r = step(s);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}
