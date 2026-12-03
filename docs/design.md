# Design and roadmap

Dungeon Healer is **World of Warcraft healing in your pocket**: you heal a five-person group through dungeons, and,
as in WoW, **XP and loot are why you run them**. Levels bring new spells and ranks; dungeons drop gear that makes you
stronger; better gear lets you take on harder dungeons.

- **Spells and healing mechanics** are modelled on the **WoW Priest** (our own names).
- It started as a Hades-style roguelike (Steve, 27 Nov); on 28 Nov Steve made it **WoW-like instead**: progress (XP,
  levels, gear) is kept, and you play dungeons for it. Hades-style ideas below (boons, door rewards) are parked.

You play the healer; the party fights on its own.

Spells are modelled on the WoW Priest's, with our own names. Other names (patrons, places) are working names. Art may come from free asset packs.

## Decisions (Steve)

| Date | Decision |
|---|---|
| 2026-11-27 | Roguelike structure inspired by Hades: permanent upgrades from a Mirror between runs (now **Talents**); each room gives a boon, gold or something else. |
| 2026-11-27 | On a wipe you keep **XP earned and resources found**. *(Superseded 28 Nov: loot is kept too.)* |
| 2026-11-27 | Hosted on GitHub Pages, installable as an app. |
| 2026-11-27 | **WoW healer × Hades:** the WoW Priest inspires the spells and mechanics, Hades the gameplay and progression. For now the only healer is a Priest; other healer classes may come later. Spells use the Priest's own names (Heal, Renew, Power Word: Shield, Weakened Soul). |
| 2026-11-28 | **Power levelling:** only you scale with your level; the tank and damage dealers are always at the dungeon's level. A level 20 in a level 1 dungeon finds healing very easy, but enemies aren't one-shot. |
| 2026-11-28 | **Attributes:** Spirit (regen), Intellect (max mana), Spell Power (healing), Haste (cast speed) on gear and the character. Low gear has 1–2 points in one attribute; better gear combines them. Inventory renamed **Character**, showing attributes too. |
| 2026-11-28 | **Less helper text:** only what's really needed (short tips and warnings, no explanatory paragraphs). |
| 2026-11-28 | **Button icons:** WoW-inspired pixel art beside every menu button, in dark framed squares like WoW action-bar icons (`src/ui/icons.ts`). |
| 2026-11-28 | **WoW-like, not a roguelike:** loot and XP are why you run dungeons; everything you find is kept, win or wipe. |
| 2026-11-28 | **Loot:** Helm, Shoulders, Robe, Staff, Gloves, Boots in WoW's rarities (poor, common, uncommon, rare, epic, legendary). Start with only a grey robe. Bosses always drop an item; mobs sometimes do. Gear sets difficulty: all greens of your level = medium, all blues = easy, all legendaries = very easy. Inventory on Home and in the pause menu. |
| 2026-11-28 | **End-game boss at level 20** (built 2026-11-29: Vaelith the Fallen, Starfall Sanctum): tuned to need excellent gear even with legendaries in mind. Level 16 Queen Hrimvale stays a normal boss. |
| 2026-11-28 | **Choose your dungeon:** Run again (your last dungeon) and Dungeon select (only the dungeons open to you, and only when there's more than one). |
| 2026-11-28 | **Track all useful data** for future features (lifetime records and run history, `docs/saving.md`). **Save progress to GitHub** with a linked token. |
| 2026-11-28 | **Leave with your XP and loot:** after any cleared room you can end the run and keep what you've earned. |
| 2026-11-28 | **Spells and ranks at the Classic Priest's levels**, level for level (Lesser Heal 1/4/10, Shield 6/12/18, Renew 8/14/20, Heal 16, Flash Heal 20), so they feel as spread out as WoW. Heal and Flash Heal added. |
| 2026-11-28 | **Our own spell names** with the same feel: Lesser Mend, Mend, Rapid Mend, Renewal, Word of Warding, Frayed Soul. |
| 2026-11-28 | **Spellbook:** every learned rank; place any rank in any of six slots (low and high ranks side by side). Open from Home and the pause menu. Learning a rank upgrades the bar like WoW. |
| 2026-11-28 | **Spell ranks:** levelling up teaches higher ranks that heal more and cost more mana, scaled with level (Heal ranks at 1/5/9/13/17, Shield 2/6/10/14/18, Renew 4/8/12/16/20). Mana pool and regen grow with level. |
| 2026-11-28 | **Spells learned by level** like a WoW class trainer (levels later matched to Classic, see above). No more learning spells during a run. |
| 2026-11-28 | **Dungeons with level brackets:** five themed dungeons (own mobs and boss), overlapping brackets so there are options; Start run picks one for your level (manual choice later). **Level cap 20 for now.** |
| 2026-11-28 | **Time in dungeons** stat, shared across characters (alts later). |
| 2026-11-28 | **Not instant game over:** a wipe is the whole party dying. If the tank falls, enemies plough through the damage dealers (no armour, 1.5× damage); if you fall, the party fights on without healing. A clear revives everyone at full health. |
| 2026-11-28 | **Level ramp:** levels 1–60 from total XP; 100 XP to level 2, each level about 40 XP more than the last and growing (formula in `docs/mechanics.md`). |
| 2026-11-27 | **Home screen:** Start run, **Talents** (spend talent points; "Coming soon" for now) and Stats (runs started, bosses defeated). Hades' Mirror becomes WoW's Talents. |
| 2026-11-27 | **Pick up and play:** a pause button, and leaving the game (swiping away, locking the phone) pauses it. The run in progress is saved, so it comes back paused even if the phone unloaded the game. |
| 2026-11-27 | **Power Word: Shield leaves Weakened Soul** (15 s): the same person can't be shielded again; heals still land. Its 8 s cooldown is gone. |
| 2026-11-27 | **Target first, then spell** (like World of Warcraft): tap a party member, then the spell. Everything down to the spell bar must fit on Steve's phone screen without scrolling; tips float over the scene instead of taking a row. |
| 2026-11-27 | **First release stays very simple:** the 2 mob rooms and the boss. A wipe ends the run; XP is kept after a wipe or a win (10 per basic mob, 100 for the boss). Everything else is added one piece at a time so each can be tested properly. |
| 2026-11-29 | Item level includes rarity (a blue outranks a green from the same dungeon) and alone sets an item's points: more points always means a higher item level. Renewal shows as pluses drifting along the health bar. Spells tapped slightly early are queued. Out-levelling kept as is (a level 9 clears Gorvak's Den with Renewal and a few Lesser Mend IIs). |
| 2026-11-29 | Buttons that end a dungeon (Leave with your XP and loot, Give up the run) sit at the top of their screen, away from the spell bar; end-of-fight screens ignore taps for half a second. |
| 2026-11-29 | Fifth attribute, Critical Strike: direct heals crit for 1.5× (5% base, 10% in full greens); Renewal and wards don't crit. Crits float bigger with a "!". |
| 2026-11-29 | Character screen is a paper doll: you in the middle, wearing your gear in its rarity colours, with Helm, Shoulders, Robe down the left and Staff, Gloves, Boots down the right; attributes and bag below. |
| 2026-11-29 | End-game: Starfall Sanctum (level 20, Dungeon select only) and Vaelith the Fallen, who drops the epic **Starward Regalia** set (farmed, one random piece per kill). Set bonuses from Steve's ideas: (2) Renewal ticks twice as fast, (4) a crit speeds casting 20% for 8 s, (6) a crit makes the next cast instant. |
| 2026-11-30 | **Level cap 30** (Classic's group heal comes at 30), with Classic ranks to 30, two new dungeons (Saltmire Grotto 21, Stormreach Aerie 26) and the end game (Starfall Sanctum, Vaelith) moved to 30. Added, from WoW: dispelling (Cleanse Blight 14, Unravel 18; diseases and magic from Thornwood up), healing threat with Recede (8) and the tank's taunt, Litany of Mending (30), and talents from level 10. Spell bar now 8 slots. |
| 2026-11-30 | Tips and warnings sit in a line just above the spell bar (easiest to see). Text on health bars sits on dark outlined chips. |
| 2026-11-30 | Numbers use Jersey 10 (Silkscreen's and Pixelify's 2 looked like S). Rank numerals stay in Pixelify. |
| 2026-11-30 | Talents shown as a WoW-style tree (tiers as rows, icon nodes with ranks, prerequisite arrow). All digits, in any text, use Jersey 10. |
| 2026-11-30 | Loot: each dungeon has random greens and a blue set (from its boss). Vaelith (level 30) is the first boss that can drop an epic: the staff Fallen Star. No other epics yet (the next dungeon brings more). Starward Regalia becomes the Sanctum's blue set, keeping its bonuses. Achievements: each boss, full green, full blue, each dungeon's blue set. |
| 2026-11-30 | Home: one big Start run button under the level box, everything else a grid of icon tiles with labels underneath. How to play removed; the gear Difficulty line removed from Character. New **Guide** (a mini Wowhead): every dungeon's rooms, enemies (health, attacks, abilities, XP) and drops with their chances, at the dungeon's level, read straight from the content and loot rules. |
| 2026-11-30 | Home's level box larger and centred, with space above and below Start run. Every page has a back arrow pinned to the top left of the screen (it does what the page's Back or Done does). |
| 2026-11-30 | Every blue set has its own bonuses, suited to its dungeon, with a strong full-set (6) bonus (table in mechanics.md). Starward keeps Steve's three. |
| 2026-11-30 | **Three mob packs before each boss.** Mana and cooldowns carry through the packs with no regen between (as in WoW, where healers conserve on packs to avoid drink breaks); health tops up; the boss starts with everything full. One dispel, Unravel (14), removes every effect. Cooldowns from Classic as talents: Desperate Plea (Desperate Prayer) and Inner Clarity (Inner Focus). Red dots on Home for new things; the Guide shows only what you've found. Set names in white. |
| 2026-11-30 | A Bank under the bag on the Character screen. Item actions: Equip, Bank (or Take out), Discard in red. Red dots and discoveries are per character. |
| 2026-11-30 | Cooldowns fit our short rooms (packs ~20 s, bosses ~35 s): Recede 20 s (Swift Retreat −4 s a rank), Desperate Plea 40 s, Inner Clarity 45 s. |
| 2026-11-30 | Vaelith's Fallen Star is legendary (orange). |
| 2026-11-30 | Character attributes show what they give, as real numbers (regen per second, max mana, healing and cast time as what gear adds against wearing nothing, crit chance), under the attribute name, with the gear points beside it. No more percentages against a green set. |
| 2026-11-30 | **Enchanting** profession (Home tile): Disenchant replaces Discard, giving Dust or Essence by rarity (greys/whites/greens mostly Dust, greens/blues Essence, epics/legendaries the best Essence); skill 1–50 from disenchanting and enchanting; new enchants every 5 levels, each adding stats to a slot's item; higher enchants need better reagents, not more. Reagents tab after Bank. |
| 2026-11-30 | Achievement points: 10 each, total at the top of the page (no maximum shown). Enchanting achievements. Settings: New character (fresh level 1), Select character (list with level and points), Delete character (red, with an Are you sure? Yes/No). |
| 2026-11-30 | Standalone blues are back: rare from mobs (3% of their drops), common from bosses (40% of kills). Set pieces (the epics) about one kill in three. Settings has a Character section, a rule, then a GitHub section. |
| 2026-11-30 | Stats grouped into Runs, Healing, Party and Loot, adding total healed, biggest heal, critical heals, enemies defeated, healing per mana, favourite spell and more. Home tiles are a 3 × 3 grid. Enchanting unlocks read "At Enchanting N". |
| 2026-11-30 | Dungeons unlock by clearing the previous one, regardless of level; a wipe suggests gearing up in the previous dungeon. Home shows Talents from level 10, Enchanting after the first disenchant, Dungeons once two are open. |
| 2026-11-30 | More achievements: Full Epic gear, a whole set worn, a legendary, levels 10/20/30, dungeon clears (1/25/100, flawless, every dungeon), enemies defeated, healing, crits and absorbs. |
| 2026-11-30 | Room cleared screen has a Character button to change gear before the next room. |
| 2026-11-30 | Enchanting dot also when an enchant becomes affordable; disenchant toast lists reagents with icons. A newly unlocked dungeon is announced and becomes Start run, with a dot on Dungeons until run. Build number moved to Settings. |
| 2026-11-30 | Stats only shows positive things: no wipes, deaths or overhealing (still recorded), no favourite spell, runs started or achievement points. |
| 2026-11-30 | Reagents can be fused (5 → 1 of the next quality) or broken down (1 → 5 of the one below), from the Reagents tab. |
| 2026-11-30 | **Test:** a 3D view of Room 1 of Gorvak's Den (Three.js, shapes built in code, no model files), off by default, switched in Settings → Graphics. Easily reversible: it lives in `src/ui/scene3d.ts` plus the toggle (`src/ui/prefs.ts`); to remove it, delete those, the `view` lines in `src/main.ts`, the Test section in Settings, the `.gl3d` CSS and the `three` dependency. |
| 2026-11-30 | The 3D test now covers every dungeon, room and boss (each enemy kind has its own shape: goblins, mushrooms, skeletons, constructs, wolves, trees, wisps, crabs, winged casters…) and the empty room between fights. Still off by default behind Settings → Graphics. |
| 2026-11-30 | The 3D test also covers the paper doll (you in your gear, turning gently), item and reagent icons, and every menu, spell and dungeon icon (rendered once as small pictures, in the same rarity frames). Same toggle; with it off, the pixel art is untouched. Code: `src/ui/icons3d.ts`. |
| 2026-11-30 | 3D is on by default (the Settings section is now **Graphics**; switching it off brings back the pixel art). Phones without WebGL fall back to pixels. |
| 2026-11-30 | Head gear is a wizard's hat (in 3D on you and as the item icon). 3D gear uses the softer cloth dyes, and the green dye is calmer. Character's Home tile is a portrait of you instead of the helm. |
| 2026-11-30 | Art no longer has to be our own: free asset packs (e.g. CC0) are fine. Names stay our own. |
| 2026-11-30 | **3D models:** the party is KayKit's adventurers (Brom Knight, Kestrel hooded Rogue, Fenn Rogue with crossbow, Ysolde and you Mage), enemies are Quaternius monsters and characters plus KayKit skeletons, all CC0 and animated (idle, attack, hit, death, cast). Casting: Den goblins, Mushnubs, Gorvak = Big Orc; Crypt KayKit skeletons, zombies, Morvane = skeleton mage; Forge imps = little dragons, golems = Big Blue Demon, Kragg = Big Demon; Thornwood rats, Cactoros, Thornback = Big Tribal; Frostspire Yetis, ghosts, Hrimvale = Witch; Saltmire frogs, Big Fish, Brinescale = Squidle; Stormreach Big Birbs, Hywirls, Kaldris = Wizard; Sanctum golden knights, ninjas, Vaelith = Big Alien. Your gear shows on the mage: hat and staff when worn, robe, gloves and boots in their dye. Keep every pack we collect (raw files on the `models` branch). |
| 2026-11-30 | The Guide shows each enemy as a portrait of its 3D model (pixel sprite with 3D off or until the model loads). |
| 2026-12-01 | **Longer dungeons:** eight rooms: packs 1–3, a sub-boss (about 75% of the boss), packs 4–6, boss. Loot: boss = 1 set piece + a grey or white; sub-boss = a blue + a grey or white; packs mostly grey/white, some green, a blue very occasionally. Dungeon XP scaled so about four clears reach the next dungeon. 24 new enemy types (one sub-boss and new pack mobs per dungeon), each a 3D model from the collected packs. Bag has **Mass disenchant** for every grey and white. |
| 2026-12-03 | Tapping an achievement opens more detail: a progress bar for kills, clears, heals and other counts; for gear and sets, every needed piece listed, the ones you have in full and the missing ones greyed. |

## Spells: modelled on the WoW Priest

Spells work like the Classic WoW Priest's and are learned at the same levels, but have our own names that keep the feel
(Steve, 28 Nov 2026). ✅ = in the game.

| Ours | Modelled on | Learned at |
|---|---|---|
| ✅ Lesser Mend | Lesser Heal | 1 (ranks 4, 10) |
| ✅ Word of Warding (+ Frayed Soul) | Power Word: Shield (+ Weakened Soul) | 6 (ranks 12, 18) |
| ✅ Renewal | Renew | 8 (ranks 14, 20) |
| ✅ Mend | Heal | 16 |
| ✅ Rapid Mend | Flash Heal | 20 |
| Greater Mend | Greater Heal | 40 (when the cap rises) |
| Circle of Prayer | Prayer of Healing | 30 |
| Echoing Prayer | Prayer of Mending | later |
| Radiant Circle | Circle of Healing | later |
| Spirit Ward | Guardian Spirit | later |
| Clarity | Inner Focus | later |
| Shade | Shadowfiend | later |
| Cleanse | Purify / Dispel Magic | later |

Mechanics from the Priest to draw on:

- ✅ **Mana regen that rewards not casting** (the five-second rule): already how our mana works.
- **Spirit of Redemption:** when you die you keep healing for a few seconds as a spirit, instead of an instant wipe.
- **Atonement** (Discipline): damage you deal heals the party, a possible patron theme.
- **Holy Words:** casting one spell shortens another's cooldown.

Boon patrons (Hades' gods) can follow Priest themes, for example a Holy patron (direct and group heals), a Discipline
patron (shields and Atonement) and a Shadow-touched patron (mana and damage-into-healing).

## The loop

1. **Home screen** (between runs, like the House of Hades): Start run, Talents, Stats; later other things to spend on.
2. **Run:** a wing of the dungeon, room by room. After each cleared room you pick the next door; **each door shows the
   reward behind it**. Every few rooms a mini-boss; the wing ends in a boss. Later wings follow.
3. **Wipe or win:** back to the home screen, keeping XP and resources. A win unlocks the next wing.

## Room rewards (shown on the door)

| Reward | What it does | Kept after the run? |
|---|---|---|
| **Boon** | Pick 1 of 3 upgrades from a patron (see below). | No |
| **Gold** | Spend at shops during the run. | No |
| **Gear** | Pick 1 of 3 items for an equipment slot. | No |
| **New spell** | Learn a spell for this run. | No |
| **Restoration** | Heal the party and raise your max mana for the run. | No |
| **Resources** | Spent on Talents. | **Yes** |
| **Shop** | Spend gold on boons, gear and restoration. | No |

XP is earned from every room cleared (more for elites and bosses) and is always kept.

## Boons and patrons

Like Hades' gods: a few patrons, each with a theme, offering upgrades to your spells. Each offer is 3 boons from one
patron, with rarities (common → rare → epic → legendary) that scale the numbers. Ideas:

- **The Dawn** (direct healing): Mend heals more; critical Mends refund mana; Mend also heals a second target.
- **The Grove** (heals over time): Renewal lasts longer; it jumps to a new target when it ends; ticks can crit.
- **The Tide** (mana and shields): Word of Warding absorbs more; a ward breaking restores mana; faster regen after a ward.
- Duo boons later, when you hold boons from two patrons.

## Gear and loot

In the game (see `docs/mechanics.md`): six slots, WoW rarities, item levels, healing power from gear, drops from bosses
and mobs, Inventory. Ideas for later: Stamina for your health, set bonuses, a vendor for greys, bag space, item tooltips comparing stats.

## Talents (permanent upgrades)

Spend talent points (earned with XP) and resources on permanent talents, each with several ranks, for example: more max mana, faster fast regen, start the
run with Renew, a free revive for one party member per run, more choices when offered a boon, more gold. XP raises
your level, which unlocks more talents.

## Roadmap

Each milestone ends playable, merged to main and deployed. Steve wants these added one at a time, tested properly
before the next.

1. ✅ **Port.** Vite + TypeScript, a pure seeded engine with events, engine tests with a balance bot, deployment.
1b. ✅ **First release.** The 2 mob rooms and the boss; a wipe ends the run; XP per kill, kept between runs.
2. **Run structure.** Door choices with the reward shown, randomised encounters from a pool of rooms, a wing of ~8 rooms
   plus a mini-boss and the boss. Rewards: gold, restoration and new spells to start with.
3. **Boons.** Patrons, offers of 3 with rarities, the first boon effects.
4. **Stats and gear.** Healer stats, gear drops and choices, a character sheet.
5. **Talents.** Resources and XP kept on a wipe, permanent talents, saving (this browser, plus optional
   sync to the repo like ptcgp).
6. **More.** Shops, elites, more wings and bosses, party variety (different tanks and damage dealers), more spells.

## Later: other healer classes

The game is Priest-only for now. Other healers (each with its own spell set and mechanics, inspired by another WoW
healing class) could come later, chosen in the hub. Keep spells as data in `src/data/` so a second class is new content,
not new engine code.

## Open questions


- How long a run should take (a commute: 10–15 minutes?).
- Whether the party roster changes between runs or within a run.
- Patron names and the lore of the dungeon.
