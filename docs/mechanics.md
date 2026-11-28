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
| 2 | Ysolde | Mage | 460 | 40 | Ranged |
| 3 | Fenn | Hunter | 500 | 34 | Ranged |
| 4 | You | Healer | 480 | 0 | If you die, the party wipes. |

- The party damages the first enemy still standing, continuously. A dead member deals no damage.
- Attack animations play every 1.2 s per member; they're cosmetic.

## Targeting

- Tap a party member to **target** them (gold border), then tap a spell to cast it on them, as in World of Warcraft.
  The target stays selected until you tap someone else; each room starts with the tank targeted.
- Casting on a dead target is refused with a warning.

## Your spells

| Spell | Cost | Cast | Effect |
|---|---|---|---|
| Heal | 110 | 1.5 s | Heals 280 when the cast finishes. Mana is taken at the end of the cast. |
| Renew | 70 | Instant | Heals 250 over 10 ticks, one per second. Recasting replaces it. |
| Power Word: Shield | 90 | Instant | Absorbs the next 320 damage. Leaves **Weakened Soul** on the target for 15 s: they can't be shielded again until it wears off, but heals still land. No cooldown, so you can Shield different people back to back. |

- Instant spells trigger a 1 s global cooldown; a finished cast a 0.3 s pause.
- You can't start a spell while casting, during the global cooldown, on a dead target, without enough mana, while
  it's on cooldown, or (Shield) on someone with Weakened Soul.
- The frame shows Weakened Soul as ⊘ with the seconds left, and the Shield button's sweep shows it for your current target.
- Healing past full health counts as **overhealing**.

## Mana

- 1000 maximum, full at the start of each room.
- Regenerates **5/s** for 4 s after you last spent mana, then **24/s** (fast regen, shown as a glow on the bar).

## Enemies

- Each enemy auto-attacks the tank on its own timer (first attack at a random point in its first interval).
- **Big hit** (bosses): after its timer, the enemy winds up for the cast time (shown as a cast bar), pauses its auto
  attacks, then hits the tank.
- **Bolt**: hits a random living party member other than the tank after a short travel time.
- **Room-wide attack**: hits everyone on a timer, with a warning shortly before.

| Room | Enemies | Hits | Specials |
|---|---|---|---|
| 1 · Goblin Warren | 3 × Goblin, 800 HP, 10 XP each | 80–110 every ~2 s | — |
| 2 · Fungal Hollow | 3 × Sporeling, 900 HP, 10 XP each | 65–90 every ~2.2 s | Spore Burst: 55–80 to everyone every 7 s (first at 5 s, warning 2 s before) |
| Boss · Gorvak the Crusher | 3600 HP, 100 XP | 110–140 every 2 s | Crushing Blow: 520 to the tank, 2.5 s wind-up, every 13 s (first at 8 s). Shadow Bolt: 150–200 to a random non-tank every 6.5 s (first at 4 s). |

## Winning and losing

- **Wipe:** the **whole party** is dead. **The run ends**; the next run starts again from Room 1 with only Heal.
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
  `healer-profile`.

## XP

- Every kill gives XP: **10 per basic mob** (Goblin, Sporeling) and **100 for Gorvak**. A full clear is 160 XP.
- XP is kept whether the run is won or wiped. It's banked as each room ends (`src/data/profile.ts`, saved in this
  browser under `healer-profile` with the Stats counts), so closing the game mid-run loses only the room in
  progress.
- XP sets your **level** (below). Spending it (talent points) comes later.

## Levels

- Level 1 to **60**, like Classic WoW. Your level comes from your total XP (`src/data/levels.ts`).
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
| 30 | 2,790 | 34,570 | ~288 |
| 40 | 4,510 | 71,580 | ~596 |
| 50 | 6,630 | 127,990 | ~1,067 |
| 60 | 9,150 | 207,800 | ~1,732 |

With today's three rooms (up to 160 XP a run), early levels come every run or two and level 10 takes a few dozen runs.
The top end is deliberately long: it's sized for the game once it has more rooms, wings and bosses, so XP per run will
grow. Re-tune the formula if it starts to drag.

## Balance checks

`src/engine/combat.test.ts` plays each room 30 times with a simple healer bot (`src/engine/bot.ts`). The bot must clear
each room at least 24 times, and a party with no healing must wipe. If a change breaks either, the room is too hard or
too easy. Last measured (50 seeds, 28 Nov 2026, after "only a whole-party death is a wipe"): the bot cleared every room
every time with nobody dying; with no healing, every room was a wipe every time.
