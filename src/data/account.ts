// Account-wide totals, shared by every character on this device (alts come later; each will have its own profile
// in src/data/profile.ts). Saved in this browser under `healer-account`.

export interface Account {
  /** Seconds spent fighting in dungeons, across all characters. */
  timeInDungeons: number;
  /** When this device first opened the game, and most recently (ISO dates). */
  firstPlayed: string | null;
  lastPlayed: string | null;
  /** Times the game has been opened. */
  sessions: number;
}

const KEY = 'healer-account';
const empty = (): Account => ({ timeInDungeons: 0, firstPlayed: null, lastPlayed: null, sessions: 0 });

export function parseAccount(raw: string | null): Account {
  const a = empty();
  if (!raw) return a;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (typeof v.timeInDungeons === 'number' && Number.isFinite(v.timeInDungeons) && v.timeInDungeons >= 0) a.timeInDungeons = v.timeInDungeons;
    if (typeof v.sessions === 'number' && Number.isFinite(v.sessions) && v.sessions >= 0) a.sessions = Math.floor(v.sessions);
    if (typeof v.firstPlayed === 'string') a.firstPlayed = v.firstPlayed;
    if (typeof v.lastPlayed === 'string') a.lastPlayed = v.lastPlayed;
  } catch { /* corrupt save: start fresh */ }
  return a;
}

export function loadAccount(): Account {
  try { return parseAccount(localStorage.getItem(KEY)); } catch { return empty(); }
}

export function saveAccount(a: Account) {
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage unavailable */ }
}

/** Count a new session (the game being opened). */
export const newSession = (a: Account, now = new Date()): Account => ({ ...a, sessions: a.sessions + 1, firstPlayed: a.firstPlayed ?? now.toISOString(), lastPlayed: now.toISOString() });

export const addDungeonTime = (a: Account, seconds: number): Account => ({ ...a, timeInDungeons: a.timeInDungeons + Math.max(0, seconds) });

/** "45s", "12m", "3h 05m". */
export function formatDuration(seconds: number): string {
  const s = Math.floor(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
