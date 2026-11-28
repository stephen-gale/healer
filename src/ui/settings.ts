// Settings: link a GitHub token so progress is saved to the repo (and can be loaded on another device).
import { iconSvg } from './icons';
import { REPO, BRANCH, checkToken, getToken, setToken } from '../data/github';
import { FILE, applyBundle, isNewer, lastPushedAt, localBundle, pullBundle, pushNow } from '../data/cloud';

const esc = (v: unknown) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never');

export function openSettings(onDone: () => void) {
  const ov = document.querySelector<HTMLElement>('#ov')!;
  let status = '';

  const render = () => {
    const token = getToken();
    ov.innerHTML = `<div class="card settings"><h2>Settings</h2>
      <h3>Save to GitHub</h3>
      ${token ? `<p>Linked. Progress saves to <b>${REPO}</b> (branch <b>${BRANCH}</b>, ${FILE}) a few seconds after anything changes,
        and loads from there when the game opens if it's newer.</p>
        <p class="hint">Last uploaded from this device: ${when(lastPushedAt())}</p>
        <div class="btns">
          <button class="btn main" id="push">Save to GitHub now</button>
          <button class="btn alt" id="pull">Load from GitHub</button>
          <button class="btn alt" id="unlink">Unlink token</button>
        </div>`
      : `<p>Link a GitHub token to save your progress to <b>${REPO}</b> and carry it between devices.</p>
        <ol class="steps"><li>On GitHub: Settings → Developer settings → Fine-grained tokens → Generate new token.</li>
        <li>Repository access: only <b>${REPO}</b>. Permissions: <b>Contents: Read and write</b>.</li>
        <li>Paste it here. It's kept on this device only.</li></ol>
        <input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="GitHub token">
        <div class="btns"><button class="btn main" id="link">Link token</button></div>`}
      <p class="status" role="status">${esc(status)}</p>
      <div class="btns"><button class="btn alt withico" id="done">${iconSvg('tick')}<span class="lbl">Done</span></button></div></div>`;
    ov.hidden = false;
    const on = (id: string, fn: () => void) => ov.querySelector(`#${id}`)?.addEventListener('click', fn);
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
    on('unlink', () => { setToken(null); status = 'Token removed from this device. Your progress stays here and on GitHub.'; render(); });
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
