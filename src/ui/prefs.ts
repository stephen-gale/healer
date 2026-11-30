// Settings kept on this device only (not part of a character or the cloud save).
const KEY_3D = 'healer-3d';

/** TEST: the 3D view of the dungeon scene. */
/** On unless switched off in Settings. */
export const use3d = () => { try { return localStorage.getItem(KEY_3D) !== '0'; } catch { return true; } };
export const set3d = (on: boolean) => { try { localStorage.setItem(KEY_3D, on ? '1' : '0'); } catch { /* private mode */ } };
