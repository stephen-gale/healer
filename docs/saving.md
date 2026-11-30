# Saving

Everything is saved in the browser (`localStorage`). With a GitHub token linked, the same data is also saved to the
repo, so progress survives a cleared browser and moves between devices.

| What | Browser key | Code |
|---|---|---|
| The character: XP, Stats counts, spell bar, gear worn (with enchants), bag and bank, Enchanting skill and reagents, talents, achievements (with dates), set pieces ever collected, enemies met (for the Guide), what's been seen (for the red dots), last dungeon, lifetime records | `healer-profile` | `src/data/profile.ts`, `items.ts`, `tracking.ts`, `hotbar.ts` |
| Account totals shared by every character: time in dungeons, first and last played, sessions | `healer-account` | `src/data/account.ts` |
| The run in progress (so a phone unloading the game doesn't lose it) | `healer-run` | `src/data/runSave.ts` |
| Save counter and time of the last local save | `healer-save-rev`, `healer-saved-at` | `src/data/cloud.ts` |
| GitHub token (this device only, never uploaded) | `healer-github-token` | `src/data/github.ts` |
| 3D graphics on or off (this device only; on unless switched off) | `healer-3d` | `src/ui/prefs.ts` |

## GitHub

- **Link a token** in Settings (home screen): a fine-grained token with repository access to `stephen-gale/healer` only
  and **Contents: Read and write**. The game checks it can write to the repo before keeping it.
- Saves go to **`progress.json` on the `saves` branch** (created from `main` the first time), as one bundle of the three
  saves above plus the save counter. The `saves` branch never deploys.
- **Uploads** happen a few seconds after anything is saved (a room ending, leaving a run, changing the spell bar,
  pausing or hiding the game), one upload per burst of changes. A failed upload shows a short message; the next save
  tries again. Settings also has **Save to GitHub now**.
- Uploads go one at a time (a second waits for the first). Each write remembers the file's new version (sha), because
  GitHub can still report the old one for a moment after a write; on a conflict it re-reads and retries up to 3 times.
- **Loading**: when the game opens, it loads GitHub's copy if it has been saved more times than this device's (the
  save counter, not the clock, decides), then restarts once. Settings has **Load from GitHub**, which asks first. When a
  token is linked and GitHub already has a newer save, the game offers to load it rather than overwrite it.
- The service worker never caches GitHub, so saves are always read fresh.

## Lifetime records

Kept per character for future stats screens (nothing displays them yet): runs won, wiped and left; rooms cleared and
wiped; XP earned; healing, overhealing, absorbed, mana spent, time in combat; biggest heal; casts by spell and rank;
refused casts by reason; kills by enemy kind; boss kills; deaths and damage taken and healing received by party member;
where wipes happened; items found by rarity; per dungeon: runs, wins, wipes, leaves, rooms cleared and the fastest full clear; and the last 100
runs (date, dungeon, level, outcome, rooms, XP, time, healing, overhealing, deaths).

## Characters

The character being played lives in `healer-profile` and `healer-run`. Other characters wait in `healer-roster`
(`{ active, chars: { id: { profile, run, created } } }`, `src/data/roster.ts`). New character, Select character and
Delete character (Settings) swap saves between them and reload the game. `healer-account` is shared by every
character. The roster is part of the GitHub save bundle too.
