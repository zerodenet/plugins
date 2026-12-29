import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildDirectory } from './static_api.mjs';

const dist = new URL('../dist/', import.meta.url);
const registrySource = new URL('../catalogs/plugins.json', import.meta.url);
const registry = JSON.parse(await readFile(registrySource, 'utf8'));
await mkdir(new URL('api/catalogs/', dist), { recursive: true });
registry.products = registry.products.filter(product => !product.withdrawn);
await writeFile(new URL('api/catalogs/plugins.json', dist), JSON.stringify(registry, null, 2) + '\n');
for (const host of ['zboard', 'znet-sink']) {
  await writeFile(new URL(`api/catalogs/${host}.json`, dist),
    JSON.stringify(buildDirectory(registry, host), null, 2) + '\n');
}
await mkdir(new URL('schemas/', dist), { recursive: true });
for (const name of ['product-registry.schema.json', 'release-manifest.schema.json']) {
  await copyFile(new URL('../schemas/' + name, import.meta.url), new URL('schemas/' + name, dist));
}
