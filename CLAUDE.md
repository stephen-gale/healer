# Working on healer (Dungeon Healer)

A World of Warcraft healer crossed with Hades: you heal a five-person dungeon group. The **WoW Priest** inspires the
spells and mechanics; **Hades** inspires the gameplay loop and progression. Design and roadmap: `docs/design.md`.
Combat rules and numbers: `docs/mechanics.md`.

- Merge changes to `main` straight away unless Steve says otherwise. Pushing to `main` deploys to GitHub Pages
  (`.github/workflows/deploy.yml`, tests must pass).
- Keep the engine (`src/engine`) pure: no DOM, no timing, no `Math.random`. Each action returns a new state plus a list
  of `GameEvent`s; the UI (`src/ui`, `src/main.ts`) turns events into effects. New mechanics = new event types plus how
  the UI shows them.
- All randomness goes through the seeded generator in `src/engine/rng.ts`, kept in the state.
- Content (spells, party, enemies, rooms) lives in `src/data/`, not in the engine.
- Tips and warnings only mention spells the player knows: put spell advice in a room's `spellTips`, never in `tip`
  (a test checks), and check `known` before suggesting a spell in a warning.
- Keep `docs/mechanics.md` in step with the engine, and record Steve's decisions in the table in `docs/design.md`.
- Run `npm test` before shipping. The balance tests play every room with the bot in `src/engine/bot.ts`: if a change
  makes a room unwinnable for the bot, or winnable without healing, rebalance it.
- Check visual changes with `npm run shot` (builds, plays the start of Room 1 headlessly, screenshots into `shots/`,
  checks the app is still installable) and look at the screenshots before shipping. `#autotest` in the URL exposes
  `__combat()`, `__run()`, `__profile()`, `__account()`, `__set(fn)` (change the fight, then it carries on) and
  `__play(dungeon, room, level)` (jump into any room).
- Steve plays on an Android phone: design for a portrait phone screen first, with 44 px tap targets. Everything down to
  the spell bar must fit in 393 × 744 (his screen with Chrome's address bar) without scrolling; `npm run shot` checks it.
- The build is one self-contained `dist/index.html` (shareable as a file) plus `public/` (manifest, icons, service
  worker). Bump `VERSION` in `public/sw.js` when adding or removing files in `public/`.
- Spells use the WoW Priest's own names and work like them (Steve's call). Everything else (enemies, places, patrons,
  art) is our own; Hades is inspiration for the loop, not a source of names or art.
- Uses UK English.
