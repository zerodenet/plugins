import assert from 'node:assert/strict';
import test from 'node:test';
import { loadReleases, parseReleases } from '../src/lib/releases.mjs';

const repo = 'https://github.com/example/demo';
const record = (tag = 'v1', repository = repo) => ({
  tag_name: tag, published_at: '2026-01-01T00:00:00Z', draft: false, prerelease: false,
  html_url: repository + '/releases/tag/' + tag, body: 'notes',
  assets: [{ name: 'demo-any.zspkg', state: 'uploaded', size: 42,
    browser_download_url: repository + '/releases/download/' + tag + '/demo-any.zspkg' }],
});

test('includes prereleases by publication date and skips drafts and unpublished releases', () => {
  const fresh = { ...record('v2-rc.1'), prerelease: true, published_at: '2026-02-01T00:00:00Z', body: 'x'.repeat(4200) };
  const list = parseReleases(repo, [record(), { draft: true }, { published_at: null }, fresh]);
  assert.deepEqual(list.map(r => r.tag), ['v2-rc.1', 'v1']);
  assert.equal(list[0].notes.length, 4096);
  assert.ok(list[0].truncated && list[0].prerelease);
  assert.deepEqual(parseReleases(repo, []), []);
  assert.deepEqual(parseReleases(repo, [{ draft: true }]), []);
  for (const data of [{}, [null], [{}], [record('..')], Array(21).fill(record())]) {
    assert.throws(() => parseReleases(repo, data));
  }
});

test('only uploaded assets anchored to the registered repository and displayed tag are linked', () => {
  const data = record();
  const first = data.assets[0];
  data.assets.push({ ...first, state: 'new' }, { ...first, size: -1 },
    { ...first, name: '..', browser_download_url: repo + '/releases/download/v1/..' },
    { ...first, browser_download_url: 'javascript:alert(1)' },
    record('v2').assets[0], record('v1', repo + '2').assets[0]);
  const list = parseReleases(repo, [{ ...data, html_url: 'https://example.org/' }, data]);
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].assets, [{ name: first.name, size: first.size, url: first.browser_download_url }]);
});

test('repository casing and default port normalize without changing tag identity', () => {
  const source = 'https://GitHub.com:443/Example/Demo';
  assert.equal(parseReleases(source, [record()])[0].assets.length, 1);
  assert.throws(() => parseReleases(source, [{ ...record(), tag_name: 'V1' }]));
});

test('untrusted repository paths cannot initiate requests', async () => {
  let calls = 0;
  for (const url of [repo + '?', repo + '/..', repo + '/extra', 'https://github.com/u/..',
    'https://github.com@other.org/u/r', 'http://github.com/u/r']) {
    await assert.rejects(loadReleases(url, { fetcher: () => calls++ }), /Invalid repository/);
  }
  assert.equal(calls, 0);
});

test('session cache is optional, scoped, expiring, validated and bypassed on explicit refresh', async t => {
  const saved = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value), removeItem: key => saved.delete(key),
  } });
  t.after(() => delete globalThis.sessionStorage);
  let calls = 0;
  const fetcher = async (url, options) => {
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    calls++;
    return Response.json([record('v' + calls, url.includes('/demo2/') ? repo + '2' : repo)]);
  };
  assert.equal((await loadReleases(repo, { fetcher })).cached, false);
  assert.equal((await loadReleases(repo, { fetcher })).cached, true);
  assert.equal((await loadReleases(repo + '2', { fetcher })).releases[0].tag, 'v2');
  assert.equal((await loadReleases(repo, { fetcher, refresh: true })).releases[0].tag, 'v3');
  const key = [...saved.keys()].find(k => k.endsWith('/demo'));
  for (const entry of ['{', JSON.stringify({ time: Date.now(), records: [record('v1', repo + '2')] }),
    JSON.stringify({ time: Date.now() - 300000, records: [] })]) {
    saved.set(key, entry);
    assert.equal((await loadReleases(repo, { fetcher })).cached, false);
  }
  assert.equal(calls, 6);
  globalThis.sessionStorage.getItem = globalThis.sessionStorage.setItem = () => { throw Error('denied'); };
  assert.equal((await loadReleases(repo, { fetcher })).releases[0].tag, 'v7');
});

test('rate limits, offline, invalid, oversized and stalled responses fail without a fallback fetch', async () => {
  for (const status of [429, 403, 500]) {
    await assert.rejects(loadReleases(repo, { fetcher: () => new Response('', { status }) }),
      status === 500 ? /request failed/ : /rate-limit/);
  }
  await assert.rejects(loadReleases(repo, { fetcher: () => { throw Error('offline'); } }), /offline/);
  await assert.rejects(loadReleases(repo, { fetcher: () => new Response('<html>') }), SyntaxError);
  await assert.rejects(loadReleases(repo, { fetcher: () => new Response(' '.repeat(2097153)) }), /too large/);
  await assert.rejects(loadReleases(repo, { timeout: 5, fetcher: (_, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))) }), { name: 'AbortError' });
});
