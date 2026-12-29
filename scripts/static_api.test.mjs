import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactSizeLabel, hostVersionLabel } from '../src/lib/presentation.mjs';
import { buildDirectory, buildLegacySnapshot, buildStaticPage } from './static_api.mjs';

const release = (channel) => ({
  version: channel === 'stable' ? '1.0.0' : '1.1.0-dev.1',
  channel,
  published_at: '2026-09-15T00:00:00Z',
  host_version: { min: '0.0.1', max_exclusive: '0.1.0' },
  artifacts: [{ os: 'linux', arch: 'amd64', url: 'https://example.invalid/package', size: 1, sha256: 'a'.repeat(64) }],
});

const snapshot = {
  snapshot_version: `sha256:${'b'.repeat(64)}`,
  generated_at: '2026-09-15T00:00:00Z',
  products: [{
    id: 'org.example.bridge',
    name: 'Bridge',
    release_feed: [release('dev')],
    targets: [
      { host: 'zboard', releases: [release('stable'), release('dev')] },
      { host: 'znet-sink', releases: [] },
    ],
  }],
};

test('static API fixes host and channel but retains client compatibility metadata', () => {
  const page = buildStaticPage(snapshot, 'zboard', 'stable');
  assert.equal(page.page, 1);
  assert.equal(page.page_size, 1000);
  assert.equal(page.total, 1);
  assert.equal(page.items[0].targets.length, 1);
  assert.equal(page.items[0].targets[0].host, 'zboard');
  assert.equal(page.items[0].targets[0].releases.length, 1);
  assert.deepEqual(page.items[0].targets[0].releases[0].host_version, {
    min: '0.0.1',
    max_exclusive: '0.1.0',
  });
});

test('static API omits hosts and channels without validated artifacts', () => {
  assert.equal(buildStaticPage(snapshot, 'znet-sink', 'stable').total, 0);
  assert.equal(buildStaticPage(snapshot, 'zboard', 'rc').total, 0);
});

test('a single-host product is published only for its declared host', () => {
  const zboardOnly = structuredClone(snapshot);
  zboardOnly.products[0].targets = [zboardOnly.products[0].targets[0]];
  assert.equal(buildStaticPage(zboardOnly, 'zboard', 'stable').total, 1);
  assert.equal(buildStaticPage(zboardOnly, 'znet-sink', 'stable').total, 0);
});

test('small package sizes are readable instead of rounding to zero MiB', () => {
  assert.equal(artifactSizeLabel(1324), '1.29 KiB');
  assert.equal(artifactSizeLabel(2532), '2.47 KiB');
  assert.equal(artifactSizeLabel(2 * 1024 * 1024), '2 MiB');
});

test('host version text includes only compatibility bounds supplied by the publisher', () => {
  assert.equal(hostVersionLabel({ min: '0.0.2' }), '≥ 0.0.2');
  assert.equal(
    hostVersionLabel({ min: '0.0.2', max_exclusive: '0.1.0' }),
    '≥ 0.0.2 且 < 0.1.0',
  );
});


test('permission expansion remains in host API without granting another release its permissions', () => {
  const data = structuredClone(snapshot);
  const target = data.products[0].targets[0];
  target.surfaces = ['admin'];
  target.capabilities = ['zboard.config.v1', 'zboard.account.self.read.v1'];
  target.releases[0].capabilities = ['zboard.config.v1'];
  target.releases[1].capabilities = ['zboard.config.v1', 'zboard.account.self.read.v1'];
  const dev = buildStaticPage(data, 'zboard', 'dev').items[0].targets[0];
  assert.deepEqual(dev.releases[0].capabilities, target.releases[1].capabilities);
  assert.ok(dev.releases[0].capabilities.every((value) => dev.capabilities.includes(value)));
  const stable = buildStaticPage(data, 'zboard', 'stable').items[0].targets[0];
  assert.deepEqual(stable.releases[0].capabilities, ['zboard.config.v1']);
});

test('discovery preserves registered identities without releases and excludes withdrawals', () => {
  const product = { id: 'org.example.product', targets: [{ host: 'zboard', package_id: 'example.board',
    capabilities: [], surfaces: [] }], publisher: { id: 'example' } };
  const registry = { schema_version: 3, products: [product, { ...product, withdrawn: true }] };
  const { plugins } = buildDirectory(registry, 'zboard');
  assert.equal(plugins.length, 1);
  assert.equal(plugins[0].product_id, product.id);
  assert.equal(plugins[0].id, 'example.board');
  assert.deepEqual(plugins[0].publisher, product.publisher);
  assert.equal('releases' in plugins[0], false);
  assert.deepEqual(buildDirectory(registry, 'znet-sink').plugins, []);
  assert.throws(() => buildDirectory(registry, 'other'));
});

test('legacy views omit unsupported requirements without hiding the sibling package or older releases', () => {
  const data = structuredClone(snapshot);
  const [first, second] = data.products[0].targets;
  first.releases[1].api_version = 1;
  first.releases[1].ui_bridge = 1;
  second.releases = [
    { ...release('dev'), api_version: 1, requires_methods: ['example_method'] },
    { ...release('stable'), requires_methods: [] },
  ];
  const original = structuredClone(data);
  const legacy = buildLegacySnapshot(data);
  assert.deepEqual(data, original);
  assert.deepEqual(legacy.products[0].targets[0], first);
  assert.deepEqual(legacy.products[0].targets[1].releases, [second.releases[1]]);
  assert.equal(buildStaticPage(legacy, second.host, 'dev').total, 0);
  assert.equal(buildStaticPage(legacy, second.host, 'stable').total, 1);
  assert.equal(buildStaticPage(legacy, first.host, 'dev').total, 1);
  assert.deepEqual(legacy.products[0].release_feed, data.products[0].release_feed);
});

test('legacy discovery keeps registrations but excludes future APIs even on stale products', () => {
  const data = structuredClone(snapshot);
  data.sources = { stale_products: [data.products[0].id] };
  const target = data.products[0].targets[0];
  target.releases[0].api_version = 2;
  target.releases[1].ui_bridge = 2;
  const legacy = buildLegacySnapshot(data);
  assert.deepEqual(legacy.products[0].targets[0].releases, []);
  assert.equal(legacy.products[0].id, data.products[0].id);
  assert.equal(legacy.snapshot_version, data.snapshot_version);
  assert.deepEqual(legacy.sources, data.sources);
});
