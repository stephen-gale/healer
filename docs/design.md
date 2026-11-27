# Design and roadmap

Dungeon Healer is a **World of Warcraft healer crossed with Hades**:

- **Spells and healing mechanics** take their inspiration from the **WoW Priest** (Holy and Discipline).
- **Gameplay loop and progression** take theirs from **Hades**: short runs through a dungeon where each room offers a
  reward, and permanent upgrades between runs that make the next attempt stronger.

You play the healer; the party fights on its own.

Names below are working names. Everything is original to this game (no names or art from World of Warcraft or Hades).

## Decisions (Steve)

| Date | Decision |
|---|---|
| 2026-11-27 | Roguelike structure inspired by Hades: permanent upgrades from a Mirror between runs; each room gives a boon, gold or something else. |
| 2026-11-27 | On a wipe you keep **XP earned and resources found**. Everything else from the run (gear, boons, gold, spells learned in the run) is lost. |
| 2026-11-27 | Hosted on GitHub Pages, installable as an app. |
| 2026-11-27 | **WoW healer × Hades:** the WoW Priest inspires the spells and mechanics, Hades the gameplay and progression. |
| 2026-11-27 | **Ward leaves a debuff** (like Weakened Soul): Ward Fatigue, 15 s, stops the same person being Warded again; heals still land. Ward's 8 s cooldown is gone. |
| 2026-11-27 | **Target first, then spell** (like World of Warcraft): tap a party member, then the spell. Everything down to the spell bar must fit on Steve's phone screen without scrolling; tips float over the scene instead of taking a row. |
| 2026-11-27 | **First release stays very simple:** the 2 mob rooms and the boss. A wipe ends the run; XP is kept after a wipe or a win (10 per basic mob, 100 for the boss). Everything else is added one piece at a time so each can be tested properly. |

## Spells: inspired by the WoW Priest

Our names are original; the Priest spell each one is modelled on is in brackets. ✅ = in the game.

| Spell | Modelled on | Idea |
|---|---|---|
| ✅ Mend | Heal | Steady, efficient direct heal with a cast time. |
| ✅ Rejuvenate | Renew | Instant heal over time. |
| ✅ Ward | Power Word: Shield + Weakened Soul | Instant absorb; Ward Fatigue stops re-shielding the same person for 15 s. |
| Swift Mend | Flash Heal | Fast cast, expensive: for emergencies. |
| Greater Mend | Greater Heal | Slow, big, the most healing per mana. |
| Echoing Prayer | Prayer of Mending | Heals whoever is hit next, then jumps to another party member. |
| Radiant Circle | Circle of Healing | Instant heal on the most injured few; cooldown. |
| Last Rite | Guardian Spirit | Stops the target dying once and boosts heals on them; long cooldown. |
| Clarity | Inner Focus | Next spell costs no mana. |
| Shade | Shadowfiend | Summons a shade that restores mana over a few seconds; long cooldown. |
| Cleanse | Purify / Dispel Magic | Removes a harmful effect (for enemies that apply debuffs). |

Mechanics from the Priest to draw on:

- ✅ **Mana regen that rewards not casting** (the five-second rule): already how our mana works.
- **Spirit of Redemption:** when you die you keep healing for a few seconds as a spirit, instead of an instant wipe.
- **Atonement** (Discipline): damage you deal heals the party, a possible patron theme.
- **Holy Words:** casting one spell shortens another's cooldown.

Boon patrons (Hades' gods) can follow Priest themes, for example a Holy patron (direct and group heals), a Discipline
patron (shields and Atonement) and a Shadow-touched patron (mana and damage-into-healing).

## The loop

1. **Hub** (between runs, like the House of Hades): the Mirror, your level, and later other things to spend on.
2. **Run:** a wing of the dungeon, room by room. After each cleared room you pick the next door; **each door shows the
   reward behind it**. Every few rooms a mini-boss; the wing ends in a boss. Later wings follow.
3. **Wipe or win:** back to the hub, keeping XP and resources. A win unlocks the next wing.

## Room rewards (shown on the door)

| Reward | What it does | Kept after the run? |
|---|---|---|
| **Boon** | Pick 1 of 3 upgrades from a patron (see below). | No |
| **Gold** | Spend at shops during the run. | No |
| **Gear** | Pick 1 of 3 items for an equipment slot. | No |
| **New spell** | Learn a spell for this run. | No |
| **Restoration** | Heal the party and raise your max mana for the run. | No |
| **Resources** | The currency spent at the Mirror. | **Yes** |
| **Shop** | Spend gold on boons, gear and restoration. | No |

XP is earned from every room cleared (more for elites and bosses) and is always kept.

## Boons and patrons

Like Hades' gods: a few patrons, each with a theme, offering upgrades to your spells. Each offer is 3 boons from one
patron, with rarities (common → rare → epic → legendary) that scale the numbers. Ideas:

- **The Dawn** (direct healing): Mend heals more; Mend critical heals refund mana; Mend also heals a second target.
- **The Grove** (heals over time): Rejuvenate lasts longer; it jumps to a new target when it ends; ticks can crit.
- **The Tide** (mana and shields): Ward absorbs more; Ward breaking restores mana; faster regen after a Ward.
- Duo boons later, when you hold boons from two patrons.

## Stats and gear

- **Healer stats:** Intellect (max mana), Spirit (regen), Spell Power (heal size), Haste (cast speed and global cooldown),
  Crit (chance for 1.5× heals).
- **Gear slots:** weapon, head, chest, legs, trinket. Rarity grey → green → blue → purple → orange, with random stat rolls.
- Gear only lasts for the run.

## The Mirror (permanent upgrades)

Spend resources on permanent talents, each with several ranks, for example: more max mana, faster fast regen, start the
run with Rejuvenate, a free revive for one party member per run, more choices when offered a boon, more gold. XP raises
your level, which unlocks more Mirror talents.

## Roadmap

Each milestone ends playable, merged to main and deployed. Steve wants these added one at a time, tested properly
before the next.

1. ✅ **Port.** Vite + TypeScript, a pure seeded engine with events, engine tests with a balance bot, deployment.
1b. ✅ **First release.** The 2 mob rooms and the boss; a wipe ends the run; XP per kill, kept between runs.
2. **Run structure.** Door choices with the reward shown, randomised encounters from a pool of rooms, a wing of ~8 rooms
   plus a mini-boss and the boss. Rewards: gold, restoration and new spells to start with.
3. **Boons.** Patrons, offers of 3 with rarities, the first boon effects.
4. **Stats and gear.** Healer stats, gear drops and choices, a character sheet.
5. **The hub and the Mirror.** Resources and XP kept on a wipe, permanent talents, saving (this browser, plus optional
   sync to the repo like ptcgp).
6. **More.** Shops, elites, more wings and bosses, party variety (different tanks and damage dealers), more spells.

## Open questions

- How long a run should take (a commute: 10–15 minutes?).
- Whether the party roster changes between runs or within a run.
- Patron names and the lore of the dungeon.
