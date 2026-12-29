import { loadReleases } from './releases.mjs';
import { artifactSizeLabel } from './presentation.mjs';

type Release = Awaited<ReturnType<typeof loadReleases>>['releases'][number];

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', style = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (style) node.className = style;
  return node;
}

function link(text: string, url: string) {
  const node = element('a', text);
  node.href = url;
  node.referrerPolicy = 'no-referrer';
  return node;
}

// Filename hints only. Never infer host compatibility from a GitHub asset.
function packageLabel(name: string) {
  const match = /-(any|(?:darwin|linux|windows)-(?:amd64|arm64))\.(zbplugin|zspkg)$/.exec(name);
  if (!match) return name;
  const host = match[2] === 'zbplugin' ? 'ZBoard' : 'ZNet Sink';
  const platform = match[1].replace('darwin', 'macOS').replace('linux', 'Linux')
    .replace('windows', 'Windows').replace('-', ' ');
  return host + ' · ' + platform;
}

function releaseItem(release: Release, latest: boolean) {
  const item = element('details', '', 'release-item');
  item.open = latest;
  const heading = element('summary');
  heading.append(element('strong', release.tag));
  const meta = element('span', '', 'release-meta');
  if (latest) meta.append(element('span', '最近发布'));
  meta.append(release.prerelease ? element('span', '预发布', 'channel rc') : element('span', '正式版', 'channel stable'),
    new Date(release.date).toLocaleDateString('zh-CN'));
  heading.append(meta);
  item.append(heading);
  if (release.title && release.title !== release.tag) item.append(element('h3', release.title));
  if (release.notes) item.append(element('p', release.notes, 'release-body'));
  if (release.truncated) item.append(element('p', '更新日志已截断，可在 GitHub 查看全文。', 'release-truncated'));
  const files = element('div', '', 'artifact-list');
  const names = release.assets.map(asset => packageLabel(asset.name));
  for (const asset of release.assets) {
    const label = packageLabel(asset.name);
    const unique = names.indexOf(label) === names.lastIndexOf(label);
    const file = link(unique ? label : asset.name, asset.url);
    file.title = asset.name;
    file.setAttribute('aria-label', asset.name);
    file.append(element('small', artifactSizeLabel(asset.size)));
    files.append(file);
  }
  if (release.assets.length) item.append(files);
  const footer = element('div', '', 'release-foot');
  footer.append(link('在 GitHub 查看完整发布记录与附件 ↗', release.url));
  item.append(footer);
  return item;
}

export function mountReleases(section: HTMLElement) {
  const status = section.querySelector<HTMLElement>('[data-release-status]')!;
  const refresh = section.querySelector<HTMLButtonElement>('[data-release-refresh]')!;
  const list = section.querySelector<HTMLElement>('[data-release-list]')!;
  refresh.hidden = false;
  async function update(force: boolean) {
    if (refresh.disabled) return;
    refresh.disabled = true;
    status.textContent = '正在查询开发者仓库…';
    try {
      const { releases, cached } = await loadReleases(section.dataset.repository!, { refresh: force });
      list.replaceChildren(...releases.map((item, index) => releaseItem(item, index === 0)));
      status.textContent = (releases.length ? '最近 ' + releases.length + ' 条发布记录' : '暂无公开版本')
        + (cached ? ' · 来自本次浏览的 5 分钟缓存' : ' · 来自开发者仓库');
      refresh.textContent = '刷新';
    } catch (error) {
      const reason = error instanceof Error && error.message === 'rate-limit'
        ? 'GitHub 限制了本次查询。' : '暂时无法获取发布记录。';
      status.textContent = reason + (list.childElementCount ? '下方保留上次查询结果。' : '可前往 GitHub 查看。');
      refresh.textContent = '重试';
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.addEventListener('click', () => update(true));
  void update(false);
}
