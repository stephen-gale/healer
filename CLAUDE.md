# Working on healer (Dungeon Healer)

WoW-style healing on your phone: you heal a five-person dungeon group and, as in WoW, run dungeons for **XP and loot**
(all kept). The **WoW Priest** inspires the spells and mechanics. (It began as a Hades-style roguelike; that's parked.) Design and roadmap: `docs/design.md`.
Combat rules and numbers: `docs/mechanics.md`. On hold while work is on Warrior: where we left off is `docs/handover.md`.

- Merge changes to `main` straight away unless Steve says otherwise. Pushing to `main` deploys to GitHub Pages
  (`.github/workflows/deploy.yml`, tests must pass).
- Keep the engine (`src/engine`) pure: no DOM, no timing, no `Math.random`. Each action returns a new state plus a list
  of `GameEvent`s; the UI (`src/ui`, `src/main.ts`) turns events into effects. New mechanics = new event types plus how
  the UI shows them.
- All randomness goes through the seeded generator in `src/engine/rng.ts`, kept in the state.
- Content (spells, party, enemies, rooms) lives in `src/data/`, not in the engine.
- Keep on-screen text minimal: short labels, tips and warnings; no explanatory paragraphs unless really needed.
- Tips and warnings only mention spells the player knows: put spell advice in a room's `spellTips`, never in `tip`
  (a test checks), and check `known` before suggesting a spell in a warning.
- What's saved where (browser keys, GitHub `saves` branch, lifetime records): `docs/saving.md`. When adding something
  worth knowing later, record it in `src/data/tracking.ts`. Bump `SAVE_VERSION` in `src/data/runSave.ts` when the run or
  combat state changes shape.
- Keep `docs/mechanics.md` in step with the engine, and record Steve's decisions in the table in `docs/design.md`.
- Run `npm test` before shipping. The balance tests play every room with the bot in `src/engine/bot.ts` at the
  dungeon's level in a full set of green gear (healing power 1), the three mob packs back to back on one pool of
  mana: if a change makes a room unwinnable for the bot, or a boss winnable without healing (or a pack survivable
  without healing losing fewer than two of the party), rebalance it. Gear gives attributes (`src/data/items.ts`: Spirit, Intellect, Spell Power, Haste): grey robe
  hard, greens medium (all effects 1×), blues easy. Each dungeon drops greens and its own blue set; epics come only
  from named boss drops (Vaelith's staff so far).
- Check visual changes with `npm run shot` (builds, plays the start of Room 1 headlessly, screenshots into `shots/`,
  checks the app is still installable) and look at the screenshots before shipping. `#autotest` in the URL exposes
  `__combat()`, `__run()`, `__profile()`, `__account()`, `__set(fn)` (change the fight, then it carries on) and
  `__play(dungeon, room, level)` (jump into any room).
- Steve plays on an Android phone: design for a portrait phone screen first, with 44 px tap targets. Everything down to
  the spell bar must fit in 393 × 744 (his screen with Chrome's address bar) without scrolling; `npm run shot` checks it.
- The build is one self-contained `dist/index.html` (shareable as a file) plus `public/` (manifest, icons, service
  worker). Bump `VERSION` in `public/sw.js` when adding or removing files in `public/`.
- Spells are modelled on the Classic WoW Priest's and learned at the same levels, but with **our own names** that keep
  the feel (Lesser Mend, Mend, Rapid Mend, Renewal, Word of Warding, Frayed Soul, Recede, Unravel, Litany of Mending, Desperate Plea, Inner Clarity): never reuse WoW's spell names.
  Enemy, place and patron names are our own too; Hades inspires the loop, not names.
- 3D models: `public/models/*.glb`, built by `scripts/build-models.mjs` from the CC0 packs (raw files on the `models`
  branch, KayKit packs on GitHub); see the script's header. Keep every pack collected, even unused models.
- Uses UK English.
