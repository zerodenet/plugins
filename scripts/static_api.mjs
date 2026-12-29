const HOSTS = new Set(['zboard', 'znet-sink']);
const CHANNELS = new Set(['stable', 'rc', 'dev']);

export function buildStaticPage(snapshot, host, channel) {
  if (!HOSTS.has(host)) throw new Error(`unsupported static API host: ${host}`);
  if (!CHANNELS.has(channel)) throw new Error(`unsupported static API channel: ${channel}`);
  const items = [];
  for (const product of snapshot.products) {
    const target = product.targets.find((candidate) => candidate.host === host);
    if (!target) continue;
    const releases = target.releases.filter((release) =>
      release.channel === channel && release.artifacts.length > 0);
    if (!releases.length) continue;
    items.push({
      ...product,
      targets: [{ ...target, releases }],
      installable: true,
      compatibility: 'host',
      latest_published_at: releases.map((release) => release.published_at).sort().at(-1) || null,
    });
  }
  items.sort((left, right) => left.name.localeCompare(right.name));
  return {
    snapshot_version: snapshot.snapshot_version,
    generated_at: snapshot.generated_at,
    page: 1,
    page_size: 1000,
    total: items.length,
    items,
  };
}

// Keep the discovery source independent of release collection and its cache.
export function buildDirectory(registry, host) {
  if (!HOSTS.has(host) || registry.schema_version !== 3) throw new Error('invalid registry or host');
  const plugins = [];
  for (const product of registry.products) {
    if (product.withdrawn) continue;
    const target = product.targets.find(t => t.host === host);
    if (!target) continue;
    const { repository, publisher, release_source, name, description, license, maintainers,
      homepage, documentation, security } = product;
    plugins.push({ product_id: product.id, id: target.package_id, repository, publisher,
      release_source, name, description, license, maintainers, homepage, documentation, security,
      surfaces: target.surfaces, capabilities: target.capabilities });
  }
  return { schema_version: 2, host, plugins };
}
