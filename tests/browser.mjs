import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const dist = new URL('../dist/', import.meta.url);
const registry = JSON.parse(await readFile(new URL('../catalogs/plugins.json', import.meta.url)));
const products = registry.products.filter(p => !p.withdrawn);
const root = new URL(process.env.MARKETPLACE_BASE_PATH || '/', 'http://127.0.0.1:44551');
if (!root.pathname.endsWith('/')) root.pathname += '/';
const plugin = products[0];
const repo = plugin.repository;
const detail = new URL('plugins/' + plugin.id + '/', root).href;
const endpoint = 'https://api.github.com/repos/' + repo.split('github.com/')[1] + '/releases?per_page=20';
const note = '<img src=x onerror="alert(1)">';
const release = tag => ({
  tag_name: tag, published_at: '2026-10-01T12:00:00Z', prerelease: true, draft: false,
  html_url: repo + '/releases/tag/' + tag, body: note, name: '<b>Demo</b>',
  assets: [{ name: 'demo-linux-arm64.zbplugin', state: 'uploaded', size: 1024,
    browser_download_url: repo + '/releases/download/' + tag + '/demo-linux-arm64.zbplugin' }],
});

test('discovery works offline and details only query their registered repository', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  const calls = [];
  page.on('pageerror', error => errors.push(error.message));
  let status = 429;
  let data = [release('v1')];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === endpoint) {
      calls.push(url.href);
      if (status === 0) return route.abort();
      return route.fulfill({ status, json: data, headers: { 'access-control-allow-origin': '*' } });
    }
    if (route.request().resourceType() === 'image') return route.abort();
    if (url.href.startsWith(root.href) && !url.pathname.endsWith('.json')) {
      const relative = url.pathname.slice(root.pathname.length);
      const file = new URL(relative + (relative.endsWith('/') || !relative ? 'index.html' : ''), dist);
      if (file.href.startsWith(dist.href)) return route.fulfill({ path: fileURLToPath(file) });
    }
    errors.push(url.href);
    return route.abort();
  });

  await page.goto(root.href);
  const cards = page.locator('[data-market-card]:visible');
  assert.equal(await cards.count(), products.length);
  const q = page.locator('[name=q]');
  await q.fill('no match!?#');
  assert.equal(await cards.count(), 0);
  await q.fill(plugin.id);
  await q.press('Enter');
  assert.ok(await cards.count() >= 1);
  assert.deepEqual(calls, []);

  await page.goto(detail);
  const feedback = page.locator('[data-release-status]');
  const refresh = page.locator('[data-release-refresh]');
  const list = page.locator('[data-release-list]');
  await feedback.filter({ hasText: '限制' }).waitFor();
  assert.equal(await page.locator('h1').textContent(), plugin.name);
  assert.equal(await page.locator('#release-history .text-link').getAttribute('href'), repo + '/releases');
  assert.equal(calls.length, 1);
  status = 200;
  await refresh.click();
  await list.getByText('v1', { exact: true }).waitFor();
  assert.equal(await list.locator('.release-body').textContent(), note);
  assert.equal(await list.locator('img,b').count(), 0);
  assert.match(await list.locator('.artifact-list a').textContent(), /ZBoard · Linux arm64/);
  assert.equal(await list.locator('.artifact-list a').getAttribute('title'), data[0].assets[0].name);
  assert.equal(await list.locator('.artifact-list a').getAttribute('href'), data[0].assets[0].browser_download_url);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.reload();
  await feedback.filter({ hasText: '缓存' }).waitFor();
  assert.equal(calls.length, 2);
  data = [release('v2')];
  await refresh.click();
  await list.getByText('v2', { exact: true }).waitFor();
  assert.equal(await list.locator('details').count(), 1);
  status = 0;
  await refresh.click();
  await feedback.filter({ hasText: '保留' }).waitFor();
  assert.equal(await list.locator('strong').textContent(), 'v2');
  status = 200;
  data = [];
  await refresh.click();
  await feedback.filter({ hasText: '暂无公开版本' }).waitFor();
  assert.equal(await list.locator('details').count(), 0);
  assert.equal(calls.length, 5);
  assert.deepEqual(errors, []);
});
