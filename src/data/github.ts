// GitHub access for saving progress to the repo's `saves` branch, using this device's fine-grained token
// (Contents: read and write, on stephen-gale/healer only). The token is kept in this browser only, never in the repo.

export const REPO = 'stephen-gale/healer';
export const BRANCH = 'saves';
const TOKEN_KEY = 'healer-github-token';
const API = 'https://api.github.com';

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage unavailable */ }
};

export const getToken = () => read(TOKEN_KEY);
/** Set (or with null, forget) this device's token. */
export const setToken = (token: string | null) => write(TOKEN_KEY, token?.trim() || null);

export class AuthError extends Error {}

export async function gh(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  const r = await fetch(API + path, {
    ...init,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...init.headers },
  });
  if (r.status === 401 || r.status === 403) throw new AuthError(String(r.status));
  return r;
}

export const b64 = (text: string) => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''));
export const unb64 = (data: string) => new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, '')), c => c.charCodeAt(0)));

/** Check a token before keeping it: can it read and write this repo? */
export async function checkToken(token: string): Promise<'ok' | 'bad-token' | 'no-access' | 'offline'> {
  try {
    const r = await gh(token.trim(), `/repos/${REPO}`);
    if (r.status === 404) return 'no-access';
    if (!r.ok) return 'offline';
    const repo = (await r.json()) as { permissions?: { push?: boolean } };
    return repo.permissions?.push === false ? 'no-access' : 'ok';
  } catch (e) {
    return e instanceof AuthError ? 'bad-token' : 'offline';
  }
}

/** Make the `saves` branch (from main) the first time. */
async function createBranch(token: string) {
  const main = await gh(token, `/repos/${REPO}/git/ref/heads/main`);
  if (!main.ok) throw new Error(`GitHub ${main.status}`);
  const { object } = (await main.json()) as { object: { sha: string } };
  const r = await gh(token, `/repos/${REPO}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: object.sha }) });
  if (!r.ok && r.status !== 422) throw new Error(`GitHub ${r.status}`); // 422: it already exists
}

/** A file on the saves branch, or null if it isn't there yet. */
export async function getFile(token: string, path: string): Promise<{ text: string; sha: string } | null> {
  const r = await gh(token, `/repos/${REPO}/contents/${path}?ref=${BRANCH}`, { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const j = (await r.json()) as { content: string; sha: string };
  return { text: unb64(j.content), sha: j.sha };
}

/** Write a file on the saves branch (creating the branch the first time). */
export async function putFile(token: string, path: string, text: string, message: string) {
  const attempt = async () => {
    const existing = await getFile(token, path).catch(() => null);
    return gh(token, `/repos/${REPO}/contents/${path}`, {
      method: 'PUT',
      body: JSON.stringify({ message, content: b64(text), branch: BRANCH, ...(existing ? { sha: existing.sha } : {}) }),
    });
  };
  let r = await attempt();
  if (r.status === 404 || r.status === 422) { await createBranch(token); r = await attempt(); }
  if (r.status === 409) r = await attempt(); // changed underneath us: retry once with the new sha
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
}
