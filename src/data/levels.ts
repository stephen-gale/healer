// The level ramp: total XP (kept between runs) sets your level, 1 to 30 for now (60 like Classic WoW later).
// XP to go from level L to L+1 = 100 + 40(L-1) + 2(L-1)², rounded to the nearest 10:
// quick early levels (level 2 after about one run), steadily longer after that.
// Tune the curve here; docs/mechanics.md has the table.

export const MAX_LEVEL = 30;

/** XP needed to go from `level` to the next one (0 at the cap). */
export function xpToNext(level: number): number {
  if (level >= MAX_LEVEL) return 0;
  const k = level - 1;
  return Math.round((100 + 40 * k + 2 * k * k) / 10) * 10;
}

/** Total XP needed to reach each level: TOTAL_FOR[level]. */
export const TOTAL_FOR: number[] = (() => {
  const t = [0, 0];
  for (let l = 1; l < MAX_LEVEL; l++) t[l + 1] = t[l] + xpToNext(l);
  return t;
})();

export interface LevelInfo {
  level: number;
  /** XP earned since reaching this level. */
  into: number;
  /** XP this level takes in all (0 at the cap). */
  needed: number;
  /** 0–1 through this level (1 at the cap). */
  progress: number;
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  while (level < MAX_LEVEL && xp >= TOTAL_FOR[level + 1]) level++;
  const needed = xpToNext(level);
  const into = xp - TOTAL_FOR[level];
  return { level, into, needed, progress: needed ? into / needed : 1 };
}
