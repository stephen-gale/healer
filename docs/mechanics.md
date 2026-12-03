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

Spells are modelled on the Classic WoW Priest's, with **our own names**, and you learn them, and every rank, at the same
levels as a Classic Priest at the trainer (our cap of 30 is WoW's first 30 levels: Classic's group heal comes at 30). Your level, spells and ranks update
at the start of each room, so anything learned mid-run is ready for the next room.


Cooldowns are scaled to our rooms (a pack lasts about 20 s, a boss about 35 s, a whole dungeon under 2 minutes),
not WoW's minutes.

| Ours | Modelled on | Cast | Effect (rank I, level 1 numbers) | Ranks at levels |
|---|---|---|---|---|
| Lesser Mend | Lesser Heal | 1.5 s | Heals 280 for 110 mana | 1, 4, 10 |
| Word of Warding | Power Word: Shield | Instant | Absorbs 320 for 90; leaves **Frayed Soul** (Weakened Soul): that person can't be warded again for 15 s, heals still land | 6, 12, 18, 24, 30 |
| Renewal | Renew | Instant | Heals 250 over 10 ticks (one a second) for 70; recasting replaces it | 8, 14, 20, 26 |
| Recede | Fade | Instant | Wipes your threat so the enemies go back to the tank; 20 s cooldown; no target needed | 8 |
| Mend | Heal | 2.5 s | Heals 600 for 200: the most healing per mana | 16, 22, 28 |
| Unravel | Cure Disease and Dispel Magic in one | Instant | Removes every disease and magic effect from the target, 70 mana | 14 |
| Desperate Plea | Desperate Prayer | Instant | Talent (tier 1). Heals you 700 (rank scaled to level 10); no mana; 40 s cooldown; lands on you whoever is targeted | talent |
| Inner Clarity | Inner Focus | Instant, off the global cooldown | Talent (tier 3). Your next spell costs no mana and is 25% likelier to crit; 45 s cooldown | talent |
| Rapid Mend | Flash Heal | 1 s | Heals 280 for 150: fast but expensive | 20, 26 |
| Litany of Mending | Prayer of Healing | 3 s | Heals everyone alive 500 each for 520 | 30 |

Cleansing a target with nothing to remove is refused ("Nothing to remove").

**Ranks** (`src/engine/ranks.ts`): each rank heals or wards more and costs more mana, both scaled to the level it's learned
at (power at that level, see Level scaling). For example Lesser Mend: rank I 280 for 110, rank II (level 4) 364 for 143,
rank III (level 10) 532 for 209. Mana and costs are taken when a cast finishes.

- Instant spells trigger a 1 s global cooldown; a finished cast a 0.3 s pause.
- A spell tapped up to 1 s before you're free is queued and cast the moment you are (the latest tap wins), as in WoW.
- While Renewal is on someone, small pluses drift along their health bar and it glows green.
- You can't start a spell while casting, during the global cooldown, on a dead target, without enough mana, while it's
  on cooldown, a rank you haven't learned, or (Word of Warding) on someone with Frayed Soul.
- The frame shows Frayed Soul as ⊘ with the seconds left; a Word of Warding button's sweep shows it for your target.
- Healing past full health counts as **overhealing**.

## Spellbook and spell bar

- The spell bar has **eight slots** (two rows of four): icon on top, short name and cost below. Each shows the spell's pixel icon with its rank in Roman
  numerals in the corner, its name and its mana cost; the Spellbook uses the same icons. Each slot holds one rank of one spell, so a cheap low rank and an
  expensive high rank of the same spell can sit side by side.
- The **Spellbook** (from the home screen, or the pause menu mid-fight) lists every rank of every spell you've learned,
  and nothing you haven't learned yet.
  Tap a rank, then a slot, to place it; tap a spell on the bar to pick it up, then another slot to move it (swapping), or
  **Remove from bar**. **Reset bar** goes back to one of each spell at its highest rank. Changes save as you make them
  (`src/data/hotbar.ts`, saved with the character in `healer-profile`).
- Like WoW, a new spell goes into the first empty slot (with the bar full, over Lesser Mend, outgrown by then), and a new rank upgrades slots holding the rank below it; a lower
  rank you placed on purpose stays.

## Mana

- **1000 × power at your level** maximum (1000 at level 1, 2900 at level 20, 3900 at level 30), full at the start of each room.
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
- **Disease or magic effect** (Thornwood Hollow and up): an enemy leaves it on someone alive who hasn't got it; it
  hurts every second until it wears off (10–12 s) or you remove it with Unravel (which removes every effect on its target at once).
  The frame shows its name in place of the role, tinted green (disease) or purple (magic), and its seconds left on a
  chip on the health bar.

### Threat

As in WoW, the enemies attack whoever has the most threat (`src/engine/combat.ts`):

- The tank starts with a head start and builds threat steadily while he fights (2 × his damage per second).
- You build threat from **effective healing** (half of it, split across the living enemies; overhealing makes none).
  Your Spell Power is left out (the tank gears up alongside you), so better gear doesn't make you pull more.
- If your threat passes **130%** of the tank's, the enemies turn on you (your frame shows ⚔; "The enemies turn on
  you!"). Their hits do 1.5× to you, and big hits land on you.
- **Recede** wipes your threat at once. If you can't, the tank **taunts** them back after 3 s (every 10 s at most).
- Damage dealers make no threat; they only get aggro once the tank has fallen (see Winning and losing).

See **Dungeons** below for every room's enemies.

## Winning and losing

- **Wipe:** the **whole party** is dead. **The run ends**; the next run starts again from Room 1.
- **The tank falls:** the fight goes on. Enemies turn on whoever has the most threat: the hardest-hitting damage
  dealer still standing (Ysolde, then Kestrel, then Fenn), and you last. Hits meant for the tank do **1.5×** to anyone
  else (no armour), so damage dealers drop fast. Their frame shows ⚔ while they have aggro.
- **You fall:** the party fights on, but nobody can heal them; spells are greyed out. A spell being cast is lost.
- After a clear, **everyone is revived at full health** (and you at full mana) for the next room.
- **Clear:** every enemy is dead. Clearing the boss wins the run.
- **Leave:** after any cleared room you can **Leave with your XP and loot** instead of going on (also offered on the "Welcome back"
  screen between rooms). The run ends safely; the XP is already banked as each room ends.
- **Change gear:** the Room cleared screen has a **Character** button, so you can equip new loot before the next room
  (the next room uses whatever you're wearing; mana carries over as a fraction).

## Pause and saving

- The pause button (top right) freezes the fight: no time passes until you tap Resume. **Give up the run** ends it as a
  wipe (you keep the XP from kills so far).
- Leaving the game (swiping away, locking the phone, switching tabs) pauses it automatically.
- The run in progress is saved in this browser (`src/data/runSave.ts`, key `healer-run`): at the start of each room,
  when pausing, when the game is hidden or closed, and between rooms. If the phone unloads the game, it comes back
  paused exactly where it was ("Welcome back"). The save is cleared when the run ends, and ignored if it's from an older
  version of the game (`SAVE_VERSION`).

## Gear and loot

Like WoW, you run dungeons for XP and loot, and **everything you find is kept**, win, wipe or leave
(`src/data/items.ts`, `src/engine/loot.ts`).

- **Slots:** Helm, Shoulders, Robe, Staff, Gloves, Boots. A new character wears only a grey **Tattered Robe**.
- **Rarities (WoW's colours):** Poor (grey), Common (white), Uncommon (green), Rare (blue), Epic (purple), Legendary
  (orange). Each item has an **item level** and **attribute points**; legendaries have one fixed name per slot.

### Attributes

| Attribute | Does |
|---|---|
| Spirit (Spr) | Mana regen |
| Intellect (Int) | Max mana |
| Spell Power (SP) | How much you heal and ward |
| Haste (Hst) | Cast speed (cast times are divided by it) |
| Critical Strike (Crit) | Chance a direct heal (Lesser Mend, Mend, Rapid Mend) crits for 1.5×: 5% with no gear, 10% in full greens of your level. Renewal and wards never crit, as in Classic |

- **Item level** = the level it dropped at + its rarity's lift (grey −10, white −7, green 0, blue +9, purple +15,
  orange +20), at least 1. As in later WoW, a blue outranks a green from the same dungeon.
- **Item points** = slot weight × 1.336 × 1.08^(item level − 1), rounded (at least 1): set only by slot and item level,
  so a higher item level never has fewer points in the same slot. Items saved under older rules are rescaled to their
  item level's points, keeping their mix (the starting robe stays at 1 Int). Poor and common items put
  them in **one** attribute (1–2 points at low levels); uncommon in one or two; rare two; epic three or four; legendary all five.
  Staves always include Spell Power.
- **Your attributes** = a base from your level + your gear. "Par" is what a full green set of your level gives per
  attribute; base Spell Power is 4 × par, Critical Strike 1 × par, the others 9 × par.
- **Effect** of each attribute = your total ÷ (base + par): exactly **1× with a full green set of your level**, the
  balance every dungeon is tuned and tested at. Spell Power swings the most; the others about half as much.

| Your gear (all of your level) | Healing | Max mana | Dungeons of your level feel |
|---|---|---|---|
| Just the grey robe | 0.8× | ~0.92× | Hard |
| All green | 1× | 1× | Medium |
| All blue | ~1.15× | ~1.12× | Easy |
| All legendary (none drop yet) | ~1.65× | ~1.35× | Very easy |

- (No longer shown on the Character screen.) "Feel" uses a score: healing × (½ + ¼ mana + ¼ regen) × (0.8 + 0.2 haste): under 0.9 hard, under 1.15 medium,
  under 1.6 easy, otherwise very easy. Gear for a lower level counts for less as you level (its points stay, your base
  grows).
- **Drops** (`src/engine/loot.ts`, `rollDrops`): every pack enemy has an 8% chance of an item: grey 45%, white 40%,
  green 14%, blue 1% (a blue is about one pack kill in 1,250), random slot. A **sub-boss** always drops a random blue and
  a grey or white. A **boss** always drops one piece of its dungeon's **set** (random slot, purple) and a grey or white.
  **Vaelith** also drops the **legendary** staff **Fallen Star** 20% of kills (on top of the set piece). No other
  legendaries or standalone epics drop. **Drop level** = your level, held within the dungeon's bracket (so out-levelled
  dungeons drop their own level of gear). Drops are rolled by the engine from the fight's seed.
- **Mass disenchant** (Bag tab, shown when you have any): disenchants every grey and white in the bag (never the bank)
  after a Yes/No check, with one toast totalling the reagents. Each item counts as a disenchant for skill and records.
- The drop's name floats under the enemy in its rarity colour; room and run screens list the loot.
- The Character screen shows each attribute's total, what it gives you as a real number (regen per second, max mana,
  healing and cast time as what gear adds against wearing nothing, crit chance), and the points from gear.
- **Sets** (`SETS` in `src/data/items.ts`): every dungeon has one, six pieces (Cowl, Mantle, Robes, Staff, Handwraps,
  Treads) dropped by its boss. Set pieces **show as epic (purple)** so they're easy to spot, but are about as strong as
  blues: 3 item levels above a blue of their level, with fixed stat mixes. Greens and blues are standalone pieces. Each set has its own bonuses, suited to its dungeon; the full set's is the strongest:

| Set (dungeon) | (2) | (4) | (6) |
|---|---|---|---|
| Tunnelrunner's Garb (Gorvak's Den) | +5% max mana | Lesser Mend casts 0.3 s faster | Lesser Mend heals 30% more and costs 20% less |
| Gravewarden's Vestments (Sunken Crypt) | +8% mana regen | Wards absorb 15% more | Frayed Soul lasts 8 s instead of 15, wards absorb 15% more again |
| Emberwoven Regalia (Ashen Forge) | +3% crit | Crits heal 1.75× instead of 1.5× | Crits give back half their mana |
| Thornweave Garb (Thornwood Hollow) | Renewal heals 10% more | Renewal costs 25% less | Renewal also cures a disease, and heals 15% more again |
| Rimeguard Vestments (Frostspire Keep) | +6% max mana | Unravel costs no mana | Mend casts 0.5 s faster and heals 15% more |
| Tidebound Raiment (Saltmire Grotto) | +10% mana regen | Keep 30% of fast regen while casting | Heals also heal the most hurt other member for 30% |
| Galeborn Garb (Stormreach Aerie) | +5% cast speed | Rapid Mend costs 25% less | Heals on anyone under 35% health heal 40% more |
| Starward Regalia (Starfall Sanctum) | Renewal ticks twice as fast | A crit speeds casting 20% for 8 s | A crit makes the next cast instant (no chaining) |

- Starward pieces saved while the set was epic load as blues.
- **Guide** (`src/ui/guide.ts`, from Home): each dungeon's rooms, enemies and drops with their chances, computed from
  the content and the loot constants, so it always matches the game. It only shows enemies you've met (and the
  dungeons and rooms they're in); past kills count.
- **Bank** (Character screen, a tab beside the bag): store items (set pieces and the like) out of the bag. Tap a bag item
  for Equip, Bank or Disenchant (red, it can't be undone); a banked one for Equip, Take out or Disenchant. Banked set pieces
  count for set achievements.
- **Enchanting** (`src/data/enchanting.ts`, `src/data/enchants.ts`; a Home tile, and a Reagents tab after Bank):
  - Disenchanting replaces discarding: the item becomes Dust or Essence, in three qualities each (Faint, Shimmering,
    Radiant Dust; Lesser, Greater, Prismatic Essence). Rarity sets the odds: greys always and whites mostly give Dust;
    greens split Dust and Essence (Lesser 30%, Greater 20%); blues mostly Greater Essence; epics and legendaries always
    give Prismatic Essence (legendaries two) plus Radiant Dust or Greater Essence. Each item always gives the same.
  - Skill 1 to 50; each disenchant or enchant adds 1. New enchants unlock at 1 and then every 5 levels.
  - An enchant adds points of one attribute to one slot's item (Robe: Minor Intellect +2 … Staff: Greater Spell Power
    +10), replacing any enchant it had; it works on worn items or ones in the bag or bank. Higher enchants need better
    reagents rather than more: levels 1–14 Faint Dust and Lesser Essence, 15–29 Shimmering Dust and Greater Essence,
    30–44 Radiant Dust and Greater Essence, 45–50 Radiant Dust and Prismatic Essence (never more than 6 reagents).
  - The Enchanting tile gets a red dot when new enchants unlock, or when an enchant you know (with a worn item to put it
    on) becomes affordable since you last opened Enchanting (`marks.reagents` keeps what you had then).
  - Disenchanting shows a toast listing each reagent made, with its icon.
  - **Fuse and break** (tap a reagent in the Reagents tab): 5 of one make 1 of the next quality of the same kind
    (Faint → Shimmering → Radiant Dust; Lesser → Greater → Prismatic Essence), and 1 breaks into 5 of the one below.
    Neither raises your skill.
- **Red dots** on Home tiles (`src/data/discovery.ts`): Character (an item you haven't looked at), Talents (a point to
  spend), Achievements (a new one), Spellbook (a new spell or rank), Guide (a new enemy). Opening the page clears it.
- **Achievement details:** tap an achievement for a sheet with its name, what it needs and the date earned. Counts
  (levels, clears, kills, healing, crits, absorbs, enchanting skill, disenchants) show a progress bar and "have / need".
  Gear ones list what's needed: each slot (your item in full if it's good enough, otherwise e.g. "Green gloves" greyed),
  each set piece (Dressed for the Part shows the set you're closest to wearing), each dungeon for Every Door Opened, each
  slot's enchant for Fully Enchanted. Data: `detail` on each achievement in `src/data/achievements.ts`.
- **Achievements** (`src/data/achievements.ts`, from Home): Defeated each boss, Full Uncommon gear (green or better in
  every slot), Full Rare gear (blue or better), and Set acquired for each dungeon (all six pieces collected, even if
  some were discarded since). Earned ones keep their date and pop up when earned; past boss kills count. Each is worth **10 points**; the page shows
  your total (not the most you could get). Enchanting ones: First disenchant, First enchant, Prismatic (get Prismatic
  Essence), Journeyman Enchanter (25), Master Enchanter (50), Dust to Dust (disenchant 100), Fully Enchanted (an
  enchant in every worn slot).
  Progress: Level 10, 20 and 30; Dungeon Cleared (1), Seasoned (25), Veteran (100); Flawless (a clear with no one
  falling); Every Door Opened (every dungeon); Pest Control (100 enemies) and Thousand Fallen (1,000). Healing: Mender
  (100,000 healed), Lifeline (1,000,000), Critical Care (100 crits), Unbreakable (50,000 absorbed). Gear: Full Epic
  gear, Dressed for the Part (wear a whole set), Legendary! (find one). Groups in order: Progress, Bosses, Healing,
  Gear, Sets, Enchanting.
- **Talents** (`src/data/talents.ts`, the Talents screen from Home or pause): one point per level from 10 (21 at 30).
  Tiers open at 0, 5, 10 and 15 points spent. Reset is free. Changes apply from the next room. The screen is a WoW-style
  tree: a row per tier, talent icons with their rank, an arrow where one needs another maxed (Swift Retreat needs
  Quiet Grace 5/5). Tap a talent for what it does, then Learn.

| Tier | Talent | Ranks | Each rank |
|---|---|---|---|
| 1 | Focused Mind | 5 | Spells cost 2% less |
| 1 | Blessed Hands | 5 | +1% crit chance |
| 1 | Desperate Plea | 1 | Learn Desperate Plea |
| 2 | Swift Prayers | 5 | Lesser Mend and Mend cast 0.1 s faster |
| 2 | Lasting Light | 3 | Renewal heals 5% more |
| 2 | Sturdy Wards | 3 | Word of Warding absorbs 5% more |
| 3 | Quiet Grace | 5 | Your healing makes 4% less threat |
| 3 | Inner Clarity | 1 | Learn Inner Clarity |
| 3 | Calm Mind | 3 | Keep 10% of fast mana regen while casting |
| 4 | Radiant Healing | 5 | Heals and wards 2% stronger |
| 4 | Swift Retreat (needs Quiet Grace 5/5) | 2 | Recede's cooldown 4 s shorter |

- **Item icons:** one pixel icon per slot, the cloth dyed by rarity (worn brown, white, green, blue, purple, gold), in a
  frame coloured by rarity, on the Character screen and in loot lists.
- **Character** (Home, and the pause menu): your four attributes with what each does now, how dungeons of your level
  will feel, what you wear in each slot, and your bag. Tap a bag item to see its attribute changes against what you
  wear, then **Equip** (what you wore goes to the bag) or **Discard**; tap a worn item to **Take off**. Mid-run changes
  apply from the next room. Items saved before attributes existed get points made up from their id (they never change).

## Home screen and Stats

- The game opens on the home screen: **Start run**, **Talents** (spending talent points; shows "Coming soon" for now)
  and **Stats**. After a win (or leaving with your XP) the only option is **Home**; after a wipe, Start a new run or Home.
- Stats shows **Runs started** (counted when a run starts) and **Bosses defeated** (each boss kill), saved with XP in
  `healer-profile` (one character), and **Time in dungeons** (fighting time, counted as each room ends), saved in
  `healer-account` and shared by every character on the device, ready for alts.

## XP

- Every kill gives XP. `RUN_XP` in `src/data/content.ts` sets what one full clear of each dungeon is worth, and each
  kill's XP is scaled so the dungeon adds up to it: about **four full clears** take you from a dungeon's level to the
  next dungeon's (a test checks within 8%). Den 170, Crypt 380, Forge 660, Thornwood 720, Frostspire 1,700,
  Saltmire 2,440, Stormreach 2,570, Sanctum 2,600.
- XP is kept whether the run is won or wiped. It's banked as each room ends (`src/data/profile.ts`, saved in this
  browser under `healer-profile` with the Stats counts), so closing the game mid-run loses only the room in
  progress.
- XP sets your **level** (below). Spending it (talent points) comes later.

## Dungeons

Each run is one dungeon of **eight rooms**: packs 1–3, a **sub-boss**, packs 4–6, then the boss. Brackets overlap, so
most levels have a choice.

- **Sub-bosses** (`sub(...)` and `subRoom(...)` in `src/data/content.ts`) are about three quarters of the boss: 75% of its
  health, 85% of its hits, big hit and bolt, a room-wide attack every 9 s, no affliction, and 60% of its XP. A sub-boss
  isn't the dungeon's boss: beating it doesn't clear the dungeon or count as a boss kill.

**Mana through the packs** (`src/engine/run.ts`): as in WoW, where a healer conserves on packs so the group isn't
waiting while they drink, your mana and cooldowns carry from one mob room to the next with no regen between them
(you still regen during fights). Everyone's health is topped up between rooms. The sub-boss, the pack after it and the
boss start with full mana and every cooldown ready, so packs 1–3 and 4–6 are two stretches on one pool each. The Room cleared screen shows the mana you carry in. Packs hit lighter than bosses so a careful
healer's mana lasts: `PACK_DAMAGE` in `src/data/content.ts` scales the packs of the Ashen Forge (0.8), Saltmire Grotto
(0.8), Stormreach Aerie (0.7) and Starfall Sanctum (0.75). The balance tests play each three-pack stretch back to back with
the bot healing sparingly (later, and not topping everyone off); without healing a pack costs at least two of the
party, and a boss is a wipe.

- **Unlocking:** the first dungeon is open from the start; each later one opens once you've cleared (beaten the boss
  of) the one before it, whatever your level. Clears come from the lifetime record (`dungeons[id].won`, or a kill of
  its boss in older saves).
- A new character's **Start run** picks the highest open dungeon at or below your level.
- After that the button is **Run again**: the dungeon of your last run (saved with the character as `lastDungeon`).
- **Dungeon select** (only shown when more than one is open) lists the open dungeons, easiest first (as in the Guide),
  with the suggested one marked.
- Clearing your furthest dungeon announces the newly unlocked one on the win screen and makes it Home's **Start run**.
  The Dungeons tile has a red dot, and Dungeon select tags it "new", while an open dungeon has never been run.
- A wipe (not giving up) in any dungeon but the first shows a tip to gear up in the one before it.
- Home only shows **Talents** from level 10 and **Enchanting** once you've disenchanted something. All content is in
`src/data/content.ts`.

The table shows the original rooms; each dungeon's extra packs and sub-boss are listed after it.

| Dungeon | Levels | Scaled to | Room 1 | Room 2 | Boss | Full clear (before RUN_XP) |
|---|---|---|---|---|---|---|
| Gorvak's Den (goblin caves) | 1–6 | 1 | 3 Goblins | 3 Sporelings + Spore Burst | **Gorvak**: Crushing Blow, Shadow Bolt | 160 XP |
| The Sunken Crypt (undead) | 4–10 | 5 | 3 Skeletons | 3 Ghouls + Grave Chill | **Lady Morvane**: Soul Rend, frequent Death Bolts | 240 XP |
| The Ashen Forge (fire) | 8–14 | 9 | 3 Fire Imps that Firebolt the party | 2 Molten Golems (slow, very hard hits) + Slag Wave | **Overseer Kragg**: Hammerfall (2 s wind-up), Molten Floor | 395 XP |
| Thornwood Hollow (forest) | 12–17 | 13 | 4 Wolves (fast, small hits) | 3 Treants, Blight (disease) + Thorn Volley | **The Elder Thornback**: Uproot, Thorn Spit, Thorn Volley | 490 XP |
| Frostspire Keep (ice) | 15–20 | 16 | 3 Ice Trolls | 3 Frost Wisps that Frostbolt the party, Frostbite (magic) + Biting Wind | **Queen Hrimvale**: Glacial Spike, Frostbolt, Blizzard | 640 XP |
| Saltmire Grotto (sea caves) | 19–25 | 21 | 3 Reef Crabs | 3 Tidecallers: Brine Bolt, Drowning Curse (magic) + Tidal Surge | **Mother Brinescale**: Crushing Claw, Brine Bolt, Rotting Bite (disease), Riptide | 800 XP |
| Stormreach Aerie (storm cliffs) | 23–30 | 26 | 4 Storm Harpies, Festering Talons (disease) | 3 Stormlings: Shock + Chain Lightning | **Kaldris Stormcaller**: Thunderclap, Shock, Static Charge (magic), Tempest | 1084 XP |
| Starfall Sanctum (fallen star), **end game** | 30 | 30 | 3 Star Sentinels | 3 Void Acolytes: Void Bolt, Unmaking (magic) + Starfall | **Vaelith the Fallen**: Collapsing Star (600, 2.5 s wind-up), Void Lance, Starburn (magic), Starfall. Drops Fallen Star (legendary staff) or Starward Regalia (its set) | 1350 XP |

| Dungeon | Extra packs (rooms 3–5) | Sub-boss |
|---|---|---|
| Gorvak's Den | Slinger Ledge (Rock Throw), Bat Roost (4 bats), Goblin Barracks | **The Fungal King** (Fungal Slam, Spore Cloud) |
| The Sunken Crypt | Drowned Chapel, Bone Barracks (skeleton warriors), Sunken Stair | **Ossin** |
| The Ashen Forge | Cinder Roost (gargoyles), Slag Trench (slimes + Magma Splash), Foundry | **Scorchwing** |
| Thornwood Hollow | Webbed Hollow (spiders, Venom disease), Adder Pit, Overgrown Path | **Gnarlfang** (Savage Maul, Bark Shard, Thorn Volley) |
| Frostspire Keep | Raider Camp, Wraith Crypts (Chill Touch + Biting Wind), Armoury | **Huskarl Brann** (Cleave, Frost Shout) |
| Saltmire Grotto | Wreck, Urchin Bed, Smugglers' Cove | **The Bloated One** (Belly Flop, Bile, Tidal Surge) |
| Stormreach Aerie | Archer Ridge (Lightning Arrows), Wasp Hive, Storm Gate | **Voltwing** |
| Starfall Sanctum | Paladin Watch, Shadowed Cloister (stalkers + Starfall), Reliquary | **Nyx** |

Starfall Sanctum is only in Dungeon select (Start run never picks it). Vaelith needs excellent gear: in the bot tests
greens win about 1 in 4, blues about half the time, the full Starward set with Fallen Star (legendary) nearly always.

That's about 4–8 full clears per bracket.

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

The "runs" column assumes ~120 XP a run; in practice each dungeon takes about four full clears to reach the next (see XP).

## Balance checks

`src/engine/combat.test.ts` plays each room of each dungeon 30 times with a simple healer bot (`src/engine/bot.ts`). The bot must clear
each room at least 24 times, and a party with no healing must wipe. If a change breaks either, the room is too hard or
too easy. Every room of every dungeon is tested at the dungeon's own level. Last measured (1 Dec 2026, eight-room dungeons): every pack, sub-boss and boss clears at least 26/30 for the bot, each three-pack stretch at least 26/30, and no-heal parties lose two or more in every pack. Earlier (40 seeds, 28 Nov 2026): the bot cleared
every room every time; Queen Hrimvale is the tightest (about one party death in two fights, ~80 mana left); with no
healing every room is a wipe.
