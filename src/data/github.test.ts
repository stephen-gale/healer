import { afterEach, describe, expect, it, vi } from 'vitest';
import { b64, putFile } from './github';

// A fake GitHub: the file's sha changes with every write, but reads lag one write behind (as GitHub can just after a
// write), and a write with the wrong sha is refused with 409.
function fakeGitHub() {
  let version = 1, lagged = 1;
  const writes: string[] = [];
  const fetch = vi.fn(async (_url: string, init: RequestInit = {}) => {
    if (init.method === 'PUT') {
      const body = JSON.parse(String(init.body)) as { sha?: string; content: string };
      if (body.sha !== `v${version}`) return new Response('{}', { status: 409 });
      lagged = version; version++;
      writes.push(body.content);
      return new Response(JSON.stringify({ content: { sha: `v${version}` } }), { status: 200 });
    }
    const sha = `v${lagged}`; lagged = version;
    return new Response(JSON.stringify({ content: b64('{}'), sha }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetch);
  return writes;
}

describe('saving to GitHub', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('saves twice in a row although GitHub still reports the old version just after a write', async () => {
    const writes = fakeGitHub();
    await putFile('t', 'progress.json', 'one', 'm');
    await putFile('t', 'progress.json', 'two', 'm');
    await putFile('t', 'progress.json', 'three', 'm');
    expect(writes).toEqual([b64('one'), b64('two'), b64('three')]);
  });
});
