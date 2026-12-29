import { isDeepStrictEqual } from 'node:util';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildLegacySnapshot, buildStaticPage } from './static_api.mjs';

const dist = new URL('../.generated/legacy/', import.meta.url);
const snapshotSource = new URL('../.generated/marketplace-snapshot.json', import.meta.url);
const snapshot = JSON.parse(await readFile(snapshotSource, 'utf8'));
// A cached export must still match every active registration before any files are written.
const registry = JSON.parse(await readFile(new URL('../catalogs/plugins.json', import.meta.url), 'utf8'));
function identities(products) {
  return products.map(({ id, repository, publisher, release_source, targets }) => ({
    id, repository, publisher, release_source,
    packages: targets.map(({ host, package_id }) => [host, package_id]).sort(),
  })).sort((a, b) => a.id.localeCompare(b.id));
}
if (snapshot.schema_version !== 1 || !snapshot.snapshot_version ||
    !isDeepStrictEqual(identities(snapshot.products), identities(registry.products.filter(p => !p.withdrawn)))) {
  throw new Error('legacy snapshot does not match active registrations');
}
await mkdir(new URL('schemas/', dist), { recursive: true });
await copyFile(new URL('../schemas/marketplace-snapshot.schema.json', import.meta.url),
  new URL('schemas/marketplace-snapshot.schema.json', dist));
await mkdir(new URL('api/plugins/', dist), { recursive: true });
await copyFile(snapshotSource, new URL('marketplace-snapshot.json', dist));
const legacy = buildLegacySnapshot(snapshot);
await writeFile(new URL('api/plugins.json', dist), JSON.stringify(legacy) + '\n');
for (const host of ['zboard', 'znet-sink']) {
  await mkdir(new URL(`api/plugins/${host}/`, dist), { recursive: true });
  for (const channel of ['stable', 'rc', 'dev']) {
    const page = buildStaticPage(legacy, host, channel);
    await writeFile(
      new URL(`api/plugins/${host}/${channel}.json`, dist),
      `${JSON.stringify(page, null, 2)}\n`,
    );
  }
}

const fullSnapshot = JSON.parse(await readFile(new URL('marketplace-snapshot.json', dist), 'utf8'));
const exported = JSON.parse(await readFile(new URL('api/plugins.json', dist), 'utf8'));
function verifyLegacyTargets(products) {
  for (const product of products) {
    for (const target of product.targets) {
      for (const release of target.releases) {
        if (release.requires_methods?.length || (release.api_version ?? 1) !== 1 || (release.ui_bridge ?? 1) !== 1) {
          throw new Error('unsupported requirement in legacy installation API');
        }
      }
    }
  }
}
if (exported.snapshot_version !== fullSnapshot.snapshot_version) throw new Error('legacy snapshot version mismatch');
verifyLegacyTargets(exported.products);
for (const host of ['zboard', 'znet-sink']) {
  for (const channel of ['stable', 'rc', 'dev']) {
    const path = `api/plugins/${host}/${channel}.json`;
    const page = JSON.parse(await readFile(new URL(path, dist), 'utf8'));
    if (page.snapshot_version !== fullSnapshot.snapshot_version) throw new Error(`${path}: snapshot version mismatch`);
    if (page.page !== 1 || page.page_size !== 1000 || page.total !== page.items.length) {
      throw new Error(`${path}: invalid static page envelope`);
    }
    verifyLegacyTargets(page.items);
    for (const product of page.items) {
      if (product.targets.length !== 1 || product.targets[0].host !== host) {
        throw new Error(`${path}: contains a target for another host`);
      }
      if (!product.targets[0].releases.length || product.targets[0].releases.some((release) => release.channel !== channel)) {
        throw new Error(`${path}: contains a release for another channel`);
      }
    }
  }
}
