# Dungeon Healer

A 2D pixel-art browser game where you play the healer in a five-person dungeon group. Your party fights on its own, and your only job is to keep them alive through the rooms and the boss without running out of mana.

**Play:** https://stephen-gale.github.io/healer/

<img src="docs/screenshot.png" alt="Dungeon Healer gameplay" width="320">

## Install as an app

Open the play link in Chrome on Android and choose **Install app** (or ⋮ → **Add to Home screen**). On iPhone, use Safari's Share → **Add to Home Screen**. Once installed it opens full screen and works offline.

## How to play

- Pick a spell from the spell bar, then **tap a party member** to cast it on them.
- If **Brom (the tank)** or **you** die, the party wipes. If a damage dealer dies, the party just kills more slowly.
- **Mana:** it comes back slowly while you're casting and about **5× faster** once you've gone 4 seconds without casting. Only heal when it counts.
- After each room you see your stats, including **overhealing %**, which shows how efficiently you healed.

## The run

| Room | Threat | New spell |
|---|---|---|
| 1 · Goblin Warren | Three goblins hitting the tank | — |
| 2 · Fungal Hollow | **Spore Burst** hits everyone every 7s | Rejuvenate |
| Boss · Gorvak the Crusher | **Crushing Blow** (2.5s cast, 520 to tank) and **Shadow Bolt** on random party members | Ward |

## Spells

| Spell | Cost | Effect |
|---|---|---|
| Mend | 110 | Heals 280 · 1.5s cast |
| Rejuvenate | 70 | Heals 250 over 10s · instant |
| Ward | 90 | Absorbs 320 · instant · 8s cooldown |

## Project structure

```
index.html        Page layout and HUD
css/style.css     Styling
js/data.js        Spells, party and rooms (add content here)
js/sprites.js     Pixel-art maps, palettes and drawing
js/game.js        Game loop, combat, UI and rendering
manifest.webmanifest  App name, colours and icons for installing
sw.js             Service worker (offline play; bump VERSION when files change)
icons/            App icons
docs/             README assets
```

There's no build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server
```

## Roadmap

- More spells and a talent choice between runs
- Tank mechanics (positioning, taunt swaps, standing in bad stuff)
- Dispels and debuffs
- More dungeons and bosses
- Difficulty tuning and a score or ranking per run
