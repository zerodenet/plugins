// Display public releases only. Hosts resolve manifests and verify packages independently.
const maxBytes = 2 * 1024 * 1024;
const maxAge = 5 * 60 * 1000;
const limit = 20;

function repositoryPath(repository) {
  const match = /^https:\/\/github\.com(?::443)?\/([\w.-]+)\/([\w.-]+)$/i.exec(repository);
  if (!match || !segment(match[1]) || !segment(match[2])) throw new Error('Invalid repository');
  return match[1] + '/' + match[2];
}

function segment(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 255
    && !['.', '..'].includes(value) && !/[/\\\u0000-\u001f\u007f]/.test(value);
}

// GitHub may canonicalize the casing of the owner and repository, but tags and files are case-sensitive.
function matchesLink(value, repository, path) {
  if (typeof value !== 'string') return false;
  const prefix = value.slice(0, repository.length);
  return prefix.toLowerCase() === repository.toLowerCase() && value.slice(repository.length) === path;
}

function assetsFor(assets, repository, prefix) {
  const result = [];
  for (const asset of assets.slice(0, 100)) {
    if (asset?.state !== 'uploaded' || !segment(asset.name)
        || !Number.isSafeInteger(asset.size) || asset.size < 0) continue;
    const path = prefix + encodeURIComponent(asset.name);
    if (!matchesLink(asset.browser_download_url, repository, path)) continue;
    const url = repository + path;
    result.push({ name: asset.name, size: asset.size, url });
  }
  return result;
}

export function parseReleases(repository, records) {
  const source = 'https://github.com/' + repositoryPath(repository);
  if (!Array.isArray(records) || records.length > limit) throw new Error('Invalid release list');
  const releases = [];
  for (const item of records) {
    if (item?.draft === true || item?.published_at === null) continue;
    if (item?.draft !== false || !segment(item.tag_name) || !Array.isArray(item.assets)
        || typeof item.prerelease !== 'boolean' || typeof item.published_at !== 'string'
        || !Number.isFinite(Date.parse(item.published_at))) continue;
    const tag = encodeURIComponent(item.tag_name);
    const path = '/releases/tag/' + tag;
    if (!matchesLink(item.html_url, source, path)) continue;
    const url = source + path;
    const body = typeof item.body === 'string' ? item.body : '';
    releases.push({
      tag: item.tag_name, url, prerelease: item.prerelease, date: Date.parse(item.published_at),
      title: typeof item.name === 'string' ? item.name.slice(0, 256) : '',
      notes: body.slice(0, 4096), truncated: body.length > 4096,
      assets: assetsFor(item.assets, source, '/releases/download/' + tag + '/'),
    });
  }
  if (!releases.length && records.some(item => item?.draft !== true && item?.published_at !== null)) {
    throw new Error('No valid public release');
  }
  return releases.sort((a, b) => b.date - a.date);
}

async function readList(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new Error('Release list too large');
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export async function loadReleases(repository, { refresh = false, fetcher = fetch, timeout = 10000 } = {}) {
  const path = repositoryPath(repository);
  const key = 'github-releases:v1:' + path;
  if (!refresh) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      const age = Date.now() - saved?.time;
      if (Number.isSafeInteger(saved?.time) && age >= 0 && age < maxAge) {
        return { releases: parseReleases(repository, saved.records), cached: true };
      }
    } catch { /* Storage may be unavailable or contain invalid data. */ }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetcher('https://api.github.com/repos/' + path + '/releases?per_page=' + limit, {
      signal: controller.signal, credentials: 'omit', redirect: 'error',
      referrerPolicy: 'no-referrer', cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error([403, 429].includes(response.status) ? 'rate-limit' : 'GitHub request failed');
    }
    const records = await readList(response);
    const releases = parseReleases(repository, records);
    try {
      const data = JSON.stringify({ time: Date.now(), records });
      sessionStorage.removeItem(key);
      if (data.length <= 512 * 1024) sessionStorage.setItem(key, data);
    } catch { /* Cache failures do not affect the live result. */ }
    return { releases, cached: false };
  } finally {
    clearTimeout(timer);
  }
}
