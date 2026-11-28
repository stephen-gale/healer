# Dungeon Healer

A World of Warcraft healer crossed with Hades: a 2D pixel-art browser game where you play the healer in a five-person dungeon group. Your party fights on its own, and your only job is to keep them alive through the rooms and the boss without running out of mana.

**Play:** https://stephen-gale.github.io/healer/

<img src="docs/screenshot.png" alt="Dungeon Healer gameplay" width="320">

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

Each run is a dungeon: two rooms of mobs, then a boss. Start run picks one for your level; the brackets overlap.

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

## Spells

You learn spells as you level up, like visiting your class trainer, and higher ranks of them every few levels: each rank heals more and costs more mana. Your mana pool grows with your level. The numbers below are rank I.

| Spell | Learned at | Cost | Effect |
|---|---|---|---|
| Heal | Level 1 | 110 | Heals 280 · 1.5s cast |
| Renew | Level 4 | 70 | Heals 250 over 10s · instant |
| Power Word: Shield | Level 2 | 90 | Absorbs 320 · instant · leaves Weakened Soul (can't be shielded again for 15s; heals still work) |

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

A Hades-style roguelike: pick a door by the reward behind it (boons, gold, gear, spells), keep XP and resources when you
wipe, and spend them on permanent upgrades in Talents. See [docs/design.md](docs/design.md).
