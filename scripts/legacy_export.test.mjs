import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('legacy export is isolated, rejects stale identities and filters both installation endpoints', async t => {
  const root = await mkdtemp(join(tmpdir(), 'legacy-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'catalogs', 'schemas', '.generated']) await mkdir(join(root, dir));
  for (const path of ['scripts/publish_snapshot.mjs', 'scripts/static_api.mjs', 'schemas/marketplace-snapshot.schema.json']) {
    await copyFile(new URL('../' + path, import.meta.url), join(root, path));
  }
  const product = {
    id: 'demo', name: 'Demo', repository: 'https://github.com/publisher/demo',
    release_source: { type: 'github-releases', metadata_asset: 'demo.json' },
    publisher: { id: 'publisher', public_key: 'test' }, targets: [{ host: 'zboard', package_id: 'demo' }],
  };
  const current = structuredClone(product);
  current.targets[0].releases = [
    { version: '2', channel: 'dev', requires_methods: ['new_method'], artifacts: [{}] },
    { version: '1', channel: 'dev', artifacts: [{}] },
  ];
  const snapshot = { schema_version: 1, snapshot_version: 'example', products: [current] };
  await writeFile(join(root, '.generated/marketplace-snapshot.json'), JSON.stringify(snapshot));
  const run = async entry => {
    await writeFile(join(root, 'catalogs/plugins.json'), JSON.stringify({ schema_version: 3, products: [entry] }));
    return spawnSync(process.execPath, ['scripts/publish_snapshot.mjs'], { cwd: root, encoding: 'utf8' });
  };
  for (const change of [{ withdrawn: true }, { publisher: { ...product.publisher, public_key: 'other' } },
    { repository: product.repository + '2' }, { targets: [{ host: 'zboard', package_id: 'other' }] },
    { release_source: { ...product.release_source, metadata_asset: 'other.json' } }]) {
    const result = await run({ ...product, ...change });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /does not match active registrations/);
  }
  const read = async path => JSON.parse(await readFile(join(root, '.generated/legacy', path), 'utf8'));
  await assert.rejects(read('api/plugins.json'), { code: 'ENOENT' });
  const result = await run(product);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(await read('marketplace-snapshot.json'), snapshot);
  assert.deepEqual((await read('api/plugins.json')).products[0].targets[0].releases, current.targets[0].releases.slice(1));
  for (const host of ['zboard', 'znet-sink']) {
    for (const channel of ['stable', 'rc', 'dev']) {
      const page = await read('api/plugins/' + host + '/' + channel + '.json');
      assert.equal(page.snapshot_version, snapshot.snapshot_version);
      if (host === 'zboard' && channel === 'dev') {
        assert.deepEqual(page.items[0].targets[0].releases, current.targets[0].releases.slice(1));
      } else {
        assert.equal(page.total, 0);
      }
    }
  }
  await assert.rejects(readFile(join(root, 'dist/api/plugins.json')), { code: 'ENOENT' });
});
