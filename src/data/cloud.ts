// Saving progress to GitHub. Everything the game keeps in this browser (the character, the account totals and any run
// in progress) goes into one file, progress.json, on the repo's `saves` branch. With a token linked, the game uploads
// a few seconds after anything changes and, when opened, loads the GitHub copy if it's newer than this device's.
// "Newer" is a save counter that goes up with every save, so a wrong clock on one device can't decide it.
import { AuthError, getFile, getToken, putFile } from './github';

export const FILE = 'progress.json';
/** The browser keys that make up a save. */
const KEYS = { profile: 'healer-profile', account: 'healer-account', run: 'healer-run', roster: 'healer-roster' } as const;
const SAVED_AT = 'healer-saved-at';
const REV = 'healer-save-rev';
const PUSHED_AT = 'healer-pushed-at';

export interface Bundle { v: 1; rev: number; savedAt: string; profile: string | null; account: string | null; run: string | null; /** Other characters. */ roster?: string | null }

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage unavailable */ }
};

export const localSavedAt = () => read(SAVED_AT);
export const localRev = () => Number(read(REV)) || 0;
export const lastPushedAt = () => read(PUSHED_AT);

/** This device's save, as one bundle. */
export function localBundle(): Bundle {
  return { v: 1, rev: localRev(), savedAt: localSavedAt() ?? new Date(0).toISOString(), profile: read(KEYS.profile), account: read(KEYS.account), run: read(KEYS.run), roster: read(KEYS.roster) };
}

/** Read a bundle from GitHub's copy, or null if it's not one. */
export function parseBundle(text: string): Bundle | null {
  try {
    const b = JSON.parse(text) as Bundle;
    if (b?.v !== 1 || typeof b.savedAt !== 'string') return null;
    const str = (x: unknown) => (typeof x === 'string' ? x : null);
    return { v: 1, rev: typeof b.rev === 'number' ? b.rev : 0, savedAt: b.savedAt, profile: str(b.profile), account: str(b.account), run: str(b.run), roster: str(b.roster) };
  } catch { return null; }
}

/** Replace this device's save with a bundle (the caller reloads the game afterwards). */
export function applyBundle(b: Bundle) {
  write(KEYS.profile, b.profile);
  write(KEYS.account, b.account);
  write(KEYS.run, b.run);
  if (b.roster !== undefined) write(KEYS.roster, b.roster);
  write(SAVED_AT, b.savedAt);
  write(REV, String(b.rev));
}

export type SyncResult = 'saved' | 'no-token' | 'bad-token' | 'failed';
type Listener = (r: SyncResult) => void;
let listener: Listener = () => {};
/** Hear about uploads finishing (for a status line or a toast). */
export const onSync = (fn: Listener) => { listener = fn; };

let queue: Promise<SyncResult> = Promise.resolve('saved');
/** Upload this device's save now (one upload at a time: a second waits for the first, then sends the latest save). */
export function pushNow(): Promise<SyncResult> {
  queue = queue.then(upload, upload);
  return queue;
}

async function upload(): Promise<SyncResult> {
  const token = getToken();
  if (!token) return 'no-token';
  try {
    const b = localBundle();
    await putFile(token, FILE, JSON.stringify(b, null, 1), `Save progress (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`);
    write(PUSHED_AT, new Date().toISOString());
    listener('saved');
    return 'saved';
  } catch (e) {
    const r = e instanceof AuthError ? 'bad-token' : 'failed';
    listener(r);
    return r;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Something was saved locally: stamp it, and upload a few seconds later (one upload for a burst of changes). */
export function markSaved(now = new Date()) {
  write(SAVED_AT, now.toISOString());
  write(REV, String(localRev() + 1));
  if (!getToken()) return;
  clearTimeout(timer);
  timer = setTimeout(() => void pushNow(), 3000);
}

/** GitHub's copy, if there is one. */
export async function pullBundle(): Promise<Bundle | null> {
  const token = getToken();
  if (!token) return null;
  const f = await getFile(token, FILE);
  return f ? parseBundle(f.text) : null;
}

/** Is GitHub's copy newer than this device's (saved more times)? */
export const isNewer = (remote: Bundle, rev = localRev()) => remote.rev > rev;
