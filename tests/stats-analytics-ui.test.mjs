import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('existing Statistics page contains task and focus analytics panels', async () => {
  const html = await read('index.html');
  const stats = html.slice(html.indexOf('<section id="stats"'), html.indexOf('<section id="projects"'));
  assert.match(stats, /id="taskCategoryAnalytics"/);
  assert.match(stats, /id="focusCategoryAnalytics"/);
  assert.match(stats, /id="taskCategoryDonut"/);
  assert.match(stats, /id="focusCategoryDonut"/);
  assert.match(stats, /data-stats-kind="tasks"/);
  assert.match(stats, /data-stats-kind="focus"/);
});

test('both analytics sections provide all-time, weekly, monthly and period navigation controls', async () => {
  const html = await read('index.html');
  const stats = html.slice(html.indexOf('<section id="stats"'), html.indexOf('<section id="projects"'));
  for (const kind of ['tasks', 'focus']) {
    assert.match(stats, new RegExp(`data-stats-period="${kind}:all"`));
    assert.match(stats, new RegExp(`data-stats-period="${kind}:week"`));
    assert.match(stats, new RegExp(`data-stats-period="${kind}:month"`));
    assert.match(stats, new RegExp(`data-stats-step="${kind}:-1"`));
    assert.match(stats, new RegExp(`data-stats-step="${kind}:1"`));
  }
});

test('statistics renderer loads the tested aggregation module and refreshes charts', async () => {
  const html = await read('index.html');
  assert.match(html, /import\(['"]\.\/stats-analytics\.mjs\?v=123['"]\)/);
  assert.match(html, /window\.renderCategoryAnalytics/);
  assert.match(html, /renderCategoryAnalytics\?\.\(\)/);
});

test('statistics integration script is syntactically valid JavaScript', async () => {
  const html = await read('index.html');
  const marker = "import('./stats-analytics.mjs?v=124')";
  const importAt = html.indexOf(marker);
  const scriptStart = html.lastIndexOf('<script>', importAt);
  const scriptEnd = html.indexOf('</script>', importAt);
  assert.ok(importAt >= 0 && scriptStart >= 0 && scriptEnd > scriptStart, 'statistics integration script should be present');
  const script = html.slice(scriptStart + 8, scriptEnd);
  assert.doesNotThrow(() => new Script(script));
});

test('service worker precaches the analytics module under a new cache version', async () => {
  const worker = await read('sw.js');
  assert.match(worker, /stardust-pwa-v124/);
  assert.match(worker, /\.\/stats-analytics\.mjs\?v=123/);
});
