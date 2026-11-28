# Dungeon Healer

WoW-style healing on your phone: a 2D pixel-art browser game where you play the healer in a five-person dungeon group, running dungeons for XP and loot. Your party fights on its own, and your only job is to keep them alive through the rooms and the boss without running out of mana.

**Play:** https://stephen-gale.github.io/healer/

<img src="docs/screenshot.png" alt="Dungeon Healer gameplay" width="320">

## Saving

Progress saves on your device. Link a GitHub token in **Settings** to also save it to this repo (`saves` branch) and carry
it between devices. See [docs/saving.md](docs/saving.md).

## Install as an app

Open the play link in Chrome on Android and choose **Install app** (or ⋮ → **Add to Home screen**). On iPhone, use Safari's Share → **Add to Home Screen**. Once installed it opens full screen and works offline.

## How to play

The game opens on the home screen: **Start run**, **Talents** (coming soon) and **Stats**.


- **Tap a party member** to target them, then **tap a spell** to cast it on them. Your target stays selected, and each room starts with the tank targeted.
- A wipe is the **whole party** dying. If Brom (the tank) falls, the enemies plough through the damage dealers, who have no armour. If you fall, the party fights on without healing. Clear the room and everyone is back at full health.
- **Mana:** it comes back slowly while you're casting and about **5× faster** once you've gone 4 seconds without casting. Only heal when it counts.
- After each room you see your stats, including **overhealing %**, which shows how efficiently you healed.
- **A wipe ends the run.** Every kill earns XP (10 per mob, 100 for the boss), and you keep it whether you win or wipe.
- XP raises your **level**, from 1 to 20 for now. Level 2 takes 100 XP, and each level takes a little more than the last.

## Dungeons

Each run is a dungeon: two rooms of mobs, then a boss. Your first run picks one for your level; after that **Run again** repeats your last dungeon, and **Dungeon select** lets you pick any dungeon open to you (the brackets overlap).

| Dungeon | Levels | Boss |
|---|---|---|
| Gorvak's Den | 1–6 | Gorvak the Crusher |
| The Sunken Crypt | 4–10 | Lady Morvane |
| The Ashen Forge | 8–14 | Overseer Kragg |
| Thornwood Hollow | 12–17 | The Elder Thornback |
| Frostspire Keep | 15–20 | Queen Hrimvale |

Your level (up to 20 for now) makes you stronger: more health and mana, higher spell ranks. Each dungeon's enemies, and the rest of your party, are set to the dungeon's level, so going back to an easy dungeon makes healing easy without the fights becoming one-hit.

## The first dungeon

| Room | Threat |
|---|---|
| 1 · Goblin Warren | Three goblins hitting the tank |
| 2 · Fungal Hollow | **Spore Burst** hits everyone every 7s |
| Boss · Gorvak the Crusher | **Crushing Blow** (2.5s cast, 520 to tank) and **Shadow Bolt** on random party members |

## Loot

Bosses always drop an item and other enemies sometimes do: Helm, Shoulders, Robe, Staff, Gloves and Boots in WoW's rarities, from grey to legendary orange. You keep everything you find. Gear carries attributes: **Spirit** (mana regen), **Intellect** (max mana), **Spell Power** (healing) and **Haste** (cast speed). In a full set of greens of your level, dungeons of your level are medium; in blues, easy; in legendaries, very easy. You start with just a grey robe. See your attributes and manage gear on the **Character** screen (home screen or pause menu).

## Spells

Your spells are modelled on a WoW Priest's and learned at the same levels, with our own names. Every few levels you also
learn a higher rank of a spell, which heals more and costs more mana. Arrange any rank of any spell on your six-slot bar
in the **Spellbook** (from the home screen or the pause menu).

| Spell | Learned at | Effect (rank I) |
|---|---|---|
| Lesser Mend | Level 1 (ranks at 4, 10) | Heals 280 · 1.5s cast · 110 mana |
| Word of Warding | Level 6 (ranks at 12, 18) | Absorbs 320 · instant · leaves Frayed Soul (can't be warded again for 15s; heals still work) |
| Renewal | Level 8 (ranks at 14, 20) | Heals 250 over 10s · instant · 70 mana |
| Mend | Level 16 | Big heal: 600 · 2.5s cast · 200 mana |
| Rapid Mend | Level 20 | Fast heal: 280 · 1s cast · 150 mana |

## Development

```
npm install
npm run dev      # local dev server (also on your phone over Wi-Fi)
npm test         # engine and balance tests
npm run build    # dist/index.html (one self-contained file) plus the app files
npm run shot     # build, play the start of Room 1 headlessly, screenshot into shots/
```

Pushing to `main` runs the tests and deploys to GitHub Pages.

## Project structure

```
src/engine/   Pure, seeded game logic: combat, runs, the balance bot (no DOM, no timing)
src/data/     Content: spells, party, enemies, rooms
src/ui/       Canvas scene, sprites, HUD and styles
src/main.ts   Game loop: feeds the engine fixed steps and plays its events
public/       App manifest, icons and service worker
docs/         Design and roadmap, combat mechanics
scripts/      Headless screenshot check
```

## Roadmap

Like WoW: more dungeons and a level 20 end-game boss, more gear stats, talents, more Priest-style spells, and the level
cap rising. See [docs/design.md](docs/design.md).
