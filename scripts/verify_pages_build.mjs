import { existsSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { readdir, readFile, stat } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const configuredBase = process.env.MARKETPLACE_BASE_PATH || '/';
const base = `/${configuredBase.replace(/^\/+|\/+$/g, '')}${configuredBase === '/' ? '' : '/'}`;
const required = [
  'api/catalogs/plugins.json',
  'api/catalogs/zboard.json',
  'api/catalogs/znet-sink.json',
  'index.html',
  'schemas/product-registry.schema.json',
  'schemas/release-manifest.schema.json',
];

for (const path of required) {
  const info = await stat(new URL(path, dist));
  if (!info.isFile() || info.size === 0) throw new Error(`missing Pages artifact: ${path}`);
}

for (const path of ['marketplace-snapshot.json', 'schemas/marketplace-snapshot.schema.json', 'api/plugins.json', 'api/plugins/']) {
  if (existsSync(new URL(path, dist))) throw new Error('legacy API leaked into the site build: ' + path);
}
const registry = JSON.parse(await readFile(new URL('../catalogs/plugins.json', import.meta.url)));
const directory = JSON.parse(await readFile(new URL('api/catalogs/plugins.json', dist)));
if (!isDeepStrictEqual(directory.products, registry.products.filter(product => !product.withdrawn))) {
  throw new Error('directory differs from active registrations');
}
for (const product of registry.products) {
  const detail = new URL('plugins/' + product.id + '/index.html', dist);
  if (existsSync(detail) === Boolean(product.withdrawn)) throw new Error('incorrect detail visibility: ' + product.id);
}
for (const host of ['zboard', 'znet-sink']) {
  const directory = JSON.parse(await readFile(new URL(`api/catalogs/${host}.json`, dist), 'utf8'));
  const legacy = JSON.parse(await readFile(new URL(`../catalogs/${host}.json`, import.meta.url), 'utf8'));
  if (directory.host !== host || directory.plugins.some(p => !p.product_id || p.releases)
      || !isDeepStrictEqual(directory.plugins.map(({ product_id, ...plugin }) => plugin), legacy.plugins)) {
    throw new Error(`invalid ${host} directory projection`);
  }
}

async function htmlFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) files.push(...await htmlFiles(url));
    else if (entry.name.endsWith('.html')) files.push(url);
  }
  return files;
}

if (base !== '/') {
  for (const file of await htmlFiles(dist)) {
    const html = await readFile(file, 'utf8');
    for (const [, attribute, path] of html.matchAll(/\b(href|src)="(\/[^"#?]*)/g)) {
      if (path !== base.slice(0, -1) && !path.startsWith(base)) {
        throw new Error(`${file.pathname}: ${attribute} escapes Pages base path ${base}: ${path}`);
      }
    }
  }
}

console.log(`Pages build verified for base path ${base}`);
