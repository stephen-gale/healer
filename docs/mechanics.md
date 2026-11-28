# Combat mechanics

How a room's fight works, with the numbers. The engine (`src/engine/combat.ts`) must match this file; content
numbers live in `src/data/content.ts`. Update both together.

## Time

- The engine runs in fixed steps of 0.05 s (`STEP`). The UI feeds it real time in those steps, so a fight plays out
  the same on any device, and a seed plus the same taps always gives the same result.
- All randomness comes from the seeded generator in `src/engine/rng.ts`, kept in the state. Each room attempt gets its
  own seed, derived from the run's seed and the room.

## The party

| # | Name | Role | HP | Damage/s | Notes |
|---|---|---|---|---|---|
| 0 | Brom | Tank | 1000 | 10 | Takes every auto-attack and big hit. If he dies, the party wipes. |
| 1 | Kestrel | Rogue | 520 | 36 | Melee |
| 2 | Ysolde | Mage | 460 | 3 | Fenn | Hunter | 500 | 34 | Ranged |
| 4 | You | Healer | 480 | 0 | If you die, the party wipes. |

- The party damages the first enemy still standing, continuously. A dead member deals no damage.
- Attack animations play every 1.2 s per member; they're cosmetic.

## Targeting

- Tap a party member to **target** them (gold border), then tap a spell to cast it on them, as in World of Warcraft.
  The target stays selected until you tap someone else; each room starts with the tank targeted.
- Casting on a dead target is refused with a warning.

## Your spells

Spells are **learned by level**, like visiting a WoW class trainer: Heal at level 1, **Power Word: Shield at level 2**,
**Renew at level 4** (the Priest's own order). A run uses the spells you knew when it started; a spell learned mid-run is
ready from the next run. Locked spells show their level on the spell bar; the home screen shows the next spell to learn,
and the level-up banner announces new ones.

**Ranks.** Levelling up also teaches higher ranks of the spells you know, as in WoW (`src/engine/ranks.ts`). A rank heals
(or shields) more and costs more mana, both scaled to the level it's learned at (power at a level, see Level scaling).
The spell bar shows each spell's rank and cost; the level-up banner shows the new numbers.

| Spell | Rank I | II | III | IV | V |
|---|---|---|---|---|---|
| Heal | level 1: 280 for 110 | 5: 392 for 154 | 9: 504 for 198 | 13: 616 for 242 | 17: 728 for 286 |
| Power Word: Shield | 2: 352 for 99 | 6: 480 for 135 | 10: 608 for 171 | 14: 736 for 207 | 18: 864 for 243 |
| Renew | 4: 325 for 91 | 8: 425 for 119 | 12: 525 for 147 | 16: 625 for 175 | 20: 725 for 203 |

The tables below give the rank I numbers at level 1 (the base the ranks scale from).


| Spell | Level | Cost | Cast | Effect |
|---|---|---|---|---|
| Heal | 1 | 110 | 1.5 s | Heals 280 when the cast finishes. Mana is taken at the end of the cast. |
| Renew | 4 | 70 | Instant | Heals 250 over 10 ticks, one per second. Recasting replaces it. |
| Power Word: Shield | 2 | 90 | Instant | Absorbs the next 320 damage. Leaves **Weakened Soul** on the target for 15 s: they can't be shielded again until it wears off, but heals still land. No cooldown, so you can Shield different people back to back. |

- Instant spells trigger a 1 s global cooldown; a finished cast a 0.3 s pause.
- You can't start a spell while casting, during the global cooldown, on a dead target, without enough mana, while
  it's on cooldown, or (Shield) on someone with Weakened Soul.
- The frame shows Weakened Soul as ⊘ with the seconds left, and the Shield button's sweep shows it for your current target.
- Healing past full health counts as **overhealing**.

## Mana

- **1000 × power at your level** maximum (1000 at level 1, 2900 at level 20), full at the start of each room.
- Regenerates **5/s** for 4 s after you last spent mana, then **24/s** (fast regen, shown as a glow on the bar), both
  scaled the same way as the maximum.
- So at your own level a fight allows about the same number of casts; ranks you learn between those levels are a little
  more expensive, and the next level's bigger mana pool catches up.

## Enemies

- Each enemy auto-attacks the tank on its own timer (first attack at a random point in its first interval).
- **Big hit** (bosses): after its timer, the enemy winds up for the cast time (shown as a cast bar), pauses its auto
  attacks, then hits the tank.
- **Bolt**: hits a random living party member other than the tank after a short travel time.
- **Room-wide attack**: hits everyone on a timer, with a warning shortly before.

See **Dungeons** below for every room's enemies.

## Winning and losing

- **Wipe:** the **whole party** is dead. **The run ends**; the next run starts again from Room 1.
- **The tank falls:** the fight goes on. Enemies turn on whoever has the most threat: the hardest-hitting damage
  dealer still standing (Ysolde, then Kestrel, then Fenn), and you last. Hits meant for the tank do **1.5×** to anyone
  else (no armour), so damage dealers drop fast. Their frame shows ⚔ while they have aggro.
- **You fall:** the party fights on, but nobody can heal them; spells are greyed out. A Heal being cast is lost.
- After a clear, **everyone is revived at full health** (and you at full mana) for the next room.
- **Clear:** every enemy is dead. Clearing the boss wins the run.

## Pause and saving

- The pause button (top right) freezes the fight: no time passes until you tap Resume. **Give up the run** ends it as a
  wipe (you keep the XP from kills so far).
- Leaving the game (swiping away, locking the phone, switching tabs) pauses it automatically.
- The run in progress is saved in this browser (`src/data/runSave.ts`, key `healer-run`): at the start of each room,
  when pausing, when the game is hidden or closed, and between rooms. If the phone unloads the game, it comes back
  paused exactly where it was ("Welcome back"). The save is cleared when the run ends, and ignored if it's from an older
  version of the game (`SAVE_VERSION`).

## Home screen and Stats

- The game opens on the home screen: **Start run**, **Talents** (spending talent points; shows "Coming soon" for now)
  and **Stats**. Every end-of-run screen offers Start a new run or Home.
- Stats shows **Runs started** (counted when a run starts) and **Bosses defeated** (each boss kill), saved with XP in
  `healer-profile` (one character), and **Time in dungeons** (fighting time, counted as each room ends), saved in
  `healer-account` and shared by every character on the device, ready for alts.

## XP

- Every kill gives XP, more in higher dungeons: from 10 per mob and 100 for the boss in Gorvak's Den up to 40 and 400
  in Frostspire Keep.
- XP is kept whether the run is won or wiped. It's banked as each room ends (`src/data/profile.ts`, saved in this
  browser under `healer-profile` with the Stats counts), so closing the game mid-run loses only the room in
  progress.
- XP sets your **level** (below). Spending it (talent points) comes later.

## Dungeons

Each run is one dungeon: two rooms of mobs, then the boss. Brackets overlap, so most levels have a choice; for now
**Start run** picks the highest-level dungeon at or below your level (manual choice comes later). All content is in
`src/data/content.ts`.

| Dungeon | Levels | Scaled to | Room 1 | Room 2 | Boss | Full clear |
|---|---|---|---|---|---|---|
| Gorvak's Den (goblin caves) | 1–6 | 1 | 3 Goblins | 3 Sporelings + Spore Burst | **Gorvak**: Crushing Blow, Shadow Bolt | 160 XP |
| The Sunken Crypt (undead) | 4–10 | 5 | 3 Skeletons | 3 Ghouls + Grave Chill | **Lady Morvane**: Soul Rend, frequent Death Bolts | 240 XP |
| The Ashen Forge (fire) | 8–14 | 9 | 3 Fire Imps that Firebolt the party | 2 Molten Golems (slow, very hard hits) + Slag Wave | **Overseer Kragg**: Hammerfall (2 s wind-up), Molten Floor | 395 XP |
| Thornwood Hollow (forest) | 12–17 | 13 | 4 Wolves (fast, small hits) | 3 Treants + Thorn Volley | **The Elder Thornback**: Uproot, Thorn Spit, Thorn Volley | 490 XP |
| Frostspire Keep (ice) | 15–20 | 16 | 3 Ice Trolls | 3 Frost Wisps that Frostbolt the party + Biting Wind | **Queen Hrimvale**: Glacial Spike, Frostbolt, Blizzard | 640 XP |

That's about 4–8 full clears per bracket, roughly 30 from level 1 to 20.

## Level scaling

Like levelling in WoW (`src/engine/scaling.ts`): power at a level = 1 + 0.1 × (level − 1).

- **Your level** multiplies **your** health, mana pool and regen. Your spells grow in steps, through their ranks (above).
- **The dungeon's level** multiplies its enemies' health and damage, **and the rest of your party's** (the tank and the
  damage dealers are always at the dungeon's level, as if you're power-levelling them).
- So at a dungeon's own level a fight plays exactly as written in `content.ts`. Out-levelling a dungeon makes healing
  easy (bigger heals and more mana against the same damage), but enemies aren't one-shot: nobody else hits harder, so
  fights take just as long. Your level is fixed for the whole run (levelling up mid-run counts from the next run).

## Levels

- Level 1 to **20** for now (the cap will rise with more content). Your level comes from your total XP
  (`src/data/levels.ts`).
- XP from level L to L+1 = 100 + 40(L−1) + 2(L−1)², rounded to the nearest 10.
- The home screen, the "Welcome back" screen and every end-of-room screen show your level and a bar towards the next
  one; a **Level up!** banner shows when a room takes you over. The header shows your level and the run's XP.

| Level | XP for this level | Total XP | Runs at ~120 XP |
|---|---|---|---|
| 2 | 100 | 100 | ~1 |
| 3 | 140 | 240 | ~2 |
| 4 | 190 | 430 | ~4 |
| 5 | 240 | 670 | ~6 |
| 10 | 550 | 2,750 | ~23 |
| 15 | 960 | 6,680 | ~56 |
| 20 | 1,470 | 12,960 | ~108 |

The "runs" column assumes ~120 XP a run; higher dungeons give much more (see Dungeons), so in practice level 20 is about
30 full clears.

## Balance checks

`src/engine/combat.test.ts` plays each room of each dungeon 30 times with a simple healer bot (`src/engine/bot.ts`). The bot must clear
each room at least 24 times, and a party with no healing must wipe. If a change breaks either, the room is too hard or
too easy. Every room of every dungeon is tested at the dungeon's own level. Last measured (40 seeds, 28 Nov 2026): the bot cleared
every room every time; Queen Hrimvale is the tightest (about one party death in two fights, ~80 mana left); with no
healing every room is a wipe.
