# Dungeon Healer: where we left off (4 December 2026)

Work moved to **Warrior** (`stephen-gale/warrior`), a one-handed 3D hack-and-slash using these same models. This
file is the pick-up point if we come back. The rules and numbers live in `docs/mechanics.md`, decisions in the table
in `docs/design.md`, and working rules in `CLAUDE.md`.

## State
Everything is merged to `main` and deployed; tests and `npm run shot` pass. Last changes:
- **Eight-room dungeons:** packs 1–3, a sub-boss (about 75% of the boss), packs 4–6, boss. 24 new enemy types with
  3D models, including the eight sub-bosses (Fungal King, Ossin, Scorchwing, Gnarlfang, Huskarl Brann, The Bloated One,
  Voltwing, Nyx).
- **Loot:** boss = one set piece + a grey or white; sub-boss = a blue + a grey or white; packs 8% a kill, mostly
  grey/white, some green, a blue about one kill in 1,250. Vaelith also drops Fallen Star 20% of kills.
- **XP:** `RUN_XP` in `src/data/content.ts` scales every kill so about four clears reach the next dungeon's level.
- **Mass disenchant** in the Bag (every grey and white, with a Yes/No check and one toast).
- **Achievements:** tap one for details: a progress bar for counts, a checklist for gear and sets (missing pieces
  greyed).
- `SAVE_VERSION` is 15; the service worker is `healer-v8`.

## Why it felt pointless (Steve's question, my answer)
Progress only ever made numbers bigger; in WoW it changes what you can do, where you can go and how others see you.
The gaps, most important first:
1. Gear doesn't change how you play: outgearing a dungeon just makes healing easier, which is more boring.
2. No item worth chasing: random slots and stats with generated names, and the boss always drops a set piece, so no
   jackpot. Fallen Star is the only item with a story.
3. Nobody sees it: the party are faceless bots.
4. Levelling unlocks nothing new to explore: the next dungeon is the same eight-room shape.
5. The game tells you skill isn't needed: the bot clears everything and failure costs little.
6. The grind is plainly required ("four clears per dungeon").
7. No long-term horizon after Sanctum at 30.
8. Small reward moments (level-ups and drops land as a toast).

The three fixes I'd start with: hard modes that outgearing unlocks (Mythic+-style affixes); named party members who
gear up, react and die memorably; a few named, hand-made items per boss with real drop chances.

## Loose ends
- The Slime model was converted from FBX in a session that has gone; its FBX source is on the `models` branch
  (`fbx__Slime.fbx`) if it needs rebuilding (`scripts/build-models.mjs`, after converting to GLB).
- Several loot labels from one enemy can overlap (optional: offset them).
- Steve's Google Drive folder "Healer models (temporary)" was link-shared for copying models: delete it if it's
  still there.
