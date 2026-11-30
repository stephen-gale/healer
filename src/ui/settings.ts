// Settings: link a GitHub token so progress is saved to the repo (and can be loaded on another device).
import { set3d, use3d } from './prefs';
import { addTopBack } from './hud';
import { iconSvg } from './icons';
import { REPO, checkToken, getToken, setToken } from '../data/github';
import { applyBundle, isNewer, lastPushedAt, localBundle, markSaved, pullBundle, pushNow } from '../data/cloud';
import { characters, deleteCharacter, newCharacter, switchCharacter } from '../data/roster';

const esc = (v: unknown) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never');

export function openSettings(onDone: () => void, build = '', on3d?: (on: boolean) => Promise<void>) {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let status = '';

  const render = () => {
    const token = getToken();
    ov.innerHTML = `<div class="card settings"><h2>Settings</h2>
      <h3 class="shead">Character</h3>
      <div class="btns charbtns">
        <button class="btn alt" id="newchar">New character</button>
        <button class="btn alt" id="selchar">Select character</button>
        <button class="btn danger" id="delchar">Delete character</button>
      </div>
      <hr class="srule">
      <h3 class="shead">GitHub</h3>
      ${token ? `<p>Linked to GitHub.</p>
        <p class="hint">Last saved: ${when(lastPushedAt())}</p>
        <div class="btns">
          <button class="btn main" id="push">Save to GitHub now</button>
          <button class="btn alt" id="pull">Load from GitHub</button>
          <button class="btn alt" id="unlink">Unlink token</button>
        </div>`
      : `<p>Save your progress to GitHub.</p>
        <ol class="steps"><li>On GitHub: Settings → Developer settings → Fine-grained tokens → Generate new token.</li>
        <li>Repository access: only <b>${REPO}</b>. Permissions: <b>Contents: Read and write</b>.</li>
        <li>Paste it here.</li></ol>
        <input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="GitHub token">
        <div class="btns"><button class="btn main" id="link">Link token</button></div>`}
      <p class="status" role="status">${esc(status)}</p>
      <hr class="srule">
      <h3 class="shead">Graphics</h3>
      <div class="btns charbtns"><button class="btn alt" id="t3d">3D view: ${use3d() ? 'On' : 'Off'}</button></div>
      <div class="btns"><button class="btn alt withico" id="done">${iconSvg('tick')}<span class="lbl">Done</span></button></div>
      ${build ? `<span id="built">${esc(build)}</span>` : ''}</div>`;
    ov.hidden = false;
    addTopBack('#done');
    const on = (id: string, fn: () => void) => ov.querySelector(`#${id}`)?.addEventListener('click', fn);
    on('t3d', () => { set3d(!use3d()); void (on3d?.(use3d()) ?? Promise.resolve()).then(render); });
    on('done', () => { ov.hidden = true; onDone(); });
    on('link', async () => {
      const value = ov.querySelector<HTMLInputElement>('#token')!.value.trim();
      if (!value) { status = 'Paste a token first.'; return render(); }
      status = 'Checking the token…'; render();
      const r = await checkToken(value);
      if (r !== 'ok') {
        status = r === 'bad-token' ? "GitHub didn't accept that token." : r === 'no-access' ? `That token can't write to ${REPO}. Give it Contents: Read and write on that repo.` : "Couldn't reach GitHub. Check your connection and try again.";
        return render();
      }
      setToken(value);
      // If GitHub already has a newer save (from another device), offer it instead of overwriting it.
      const remote = await pullBundle().catch(() => null);
      if (remote && isNewer(remote)) return offerRemote(remote.savedAt);
      status = (await pushNow()) === 'saved' ? 'Linked, and your progress is saved to GitHub.' : 'Linked, but the first upload failed. Try Save to GitHub now.';
      render();
    });
    on('push', async () => {
      status = 'Saving…'; render();
      const r = await pushNow();
      status = r === 'saved' ? 'Saved to GitHub.' : r === 'bad-token' ? 'GitHub rejected the token. Unlink it and link a new one.' : "Couldn't save. Check your connection and try again.";
      render();
    });
    on('pull', async () => {
      status = 'Checking GitHub…'; render();
      const remote = await pullBundle().catch(() => null);
      if (!remote) { status = 'There is no save on GitHub yet.'; return render(); }
      offerRemote(remote.savedAt);
    });
    on('newchar', () => swap(() => newCharacter()));
    on('selchar', selectCharacter);
    on('delchar', confirmDelete);
    on('unlink', () => { setToken(null); status = 'Token removed from this device. Your progress stays here and on GitHub.'; render(); });
  };

  /** Switch characters: the saves swap over, then the game reloads as that character. */
  const swap = (change: () => void) => {
    change();
    markSaved();
    window.dispatchEvent(new Event('healer-reloading'));
    location.reload();
  };

  /** Your characters, with level and achievement points; tap one to play it. */
  const selectCharacter = () => {
    const list = characters();
    ov.innerHTML = `<div class="card settings"><h2>Characters</h2>
      <div class="chars">${list.map(c => `<button class="charrow${c.active ? ' on' : ''}" data-id="${c.id}"${c.active ? ' disabled' : ''}>
        <b>Character ${c.n}${c.active ? ' <i>playing</i>' : ''}</b><span>Level ${c.level} · ${c.points} points</span></button>`).join('')}</div>
      <div class="btns"><button class="btn alt" id="back">Back</button></div></div>`;
    addTopBack('#back');
    ov.querySelectorAll<HTMLButtonElement>('.charrow:not(.on)').forEach(el => el.addEventListener('click', () => swap(() => switchCharacter(el.dataset.id!))));
    ov.querySelector('#back')!.addEventListener('click', render);
  };

  /** Deleting can't be undone, so ask first. */
  const confirmDelete = () => {
    ov.insertAdjacentHTML('beforeend', `<div class="modal" role="dialog" aria-modal="true"><div class="mbox"><h3>Are you sure?</h3>
      <p>This character will be deleted for good.</p>
      <div class="mbtns"><button class="btn danger" id="yes">Yes</button><button class="btn main" id="no">No</button></div></div></div>`);
    ov.querySelector('#yes')!.addEventListener('click', () => swap(() => deleteCharacter()));
    ov.querySelector('#no')!.addEventListener('click', () => ov.querySelector('.modal')?.remove());
  };

  /** Ask before replacing this device's progress with GitHub's. */
  const offerRemote = (remoteAt: string) => {
    ov.innerHTML = `<div class="card settings"><h2>Load from GitHub?</h2>
      <p>GitHub has a save from <b>${when(remoteAt)}</b>. This device's progress is from <b>${when(localBundle().savedAt)}</b>.</p>
      <p>Loading replaces this device's progress with GitHub's.</p>
      <div class="btns"><button class="btn main" id="load">Load GitHub's save</button><button class="btn alt" id="keep">Keep this device's (upload it)</button></div></div>`;
    ov.querySelector('#load')!.addEventListener('click', async () => {
      const remote = await pullBundle().catch(() => null);
      if (remote) { applyBundle(remote); window.dispatchEvent(new Event('healer-reloading')); location.reload(); }
    });
    ov.querySelector('#keep')!.addEventListener('click', async () => {
      status = (await pushNow()) === 'saved' ? "This device's progress is saved to GitHub." : "Couldn't save. Try again.";
      render();
    });
  };

  render();
  ov.scrollTop = 0;
}
