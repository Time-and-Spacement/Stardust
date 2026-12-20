import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('homepage exposes a descriptive title, description and canonical URL', async () => {
  const html = await read('index.html');
  assert.match(html, /<title>Stardust — приложение для планов, привычек и идей<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]{80,170}">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/time-and-spacement\.github\.io\/Stardust\/">/);
});

test('installed app prevents browser pull-to-refresh on the document', async () => {
  const html = await read('index.html');
  assert.match(html, /overscroll-behavior-y:\s*none/);
});

test('homepage advertises the app install guide and registers the service worker', async () => {
  const html = await read('index.html');
  assert.match(html, /href="\.\/install\.html"/);
  assert.match(html, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);
});

test('public install page contains a usable install prompt and platform guidance', async () => {
  const html = await read('install.html');
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /beforeinstallprompt/);
  assert.match(html, /Add to Home Screen|На экран/);
  assert.match(html, /Install Stardust|Установить Stardust/);
  assert.match(html, /href="\.\/"[^>]*>Открыть Stardust/);
  assert.match(html, /if \(!installPrompt\)[\s\S]*?Быстрое окно установки сейчас недоступно/);
  assert.match(html, /await promptEvent\.prompt\(\)/);
  assert.match(html, /catch \(error\)[\s\S]*?не смог открыть окно автоматической установки/);
});

test('homepage allows indexing and exposes a public sitemap', async () => {
  const html = await read('index.html');
  assert.match(html, /<meta name="robots" content="index, follow">/);
  const sitemap = await read('sitemap.xml');
  assert.ok(sitemap.includes('time-and-spacement.github.io/Stardust/'));
});

test('sitemap lists only canonical public pages', async () => {
  const sitemap = await read('sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/time-and-spacement\.github\.io\/Stardust\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/time-and-spacement\.github\.io\/Stardust\/install\.html<\/loc>/);
  assert.doesNotMatch(sitemap, /localhost|127\.0\.0\.1/);
});


test('PWA manifest identity stays inside the GitHub Pages project path', async () => {
  const manifest = JSON.parse(await read('manifest.webmanifest'));
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.icons.some(icon => icon.sizes === '192x192'));
  assert.ok(manifest.icons.some(icon => icon.sizes === '512x512'));
});

test('service worker cache includes the public install guide', async () => {
  const worker = await read('sw.js');
  assert.match(worker, /stardust-pwa-v124/);
  assert.match(worker, /\.\/install\.html/);
});

test('completed ideas rebuild one active point reward and revoke it when unchecked', async () => {
  const html = await read('index.html');
  assert.match(html, /idea-active:/);
  assert.match(html, /Array\.isArray\(snapshot\.ideas\)/);
  assert.match(html, /idea-completion:.*idea-revoke:.*idea-active:/);
  assert.match(html, /queryAll\('\[data-ideadone\]'\)/);
  assert.match(html, /i\.pointsAwarded=1/);
  assert.doesNotMatch(html, /recordPointEvent\('idea-completion:/);
  assert.doesNotMatch(html, /recordPointEvent\('idea-revoke:/);
  assert.match(html, /toast\('\+1 балл\. ✦'\)/);
  assert.match(html, /save\(\);renderIdeas\(\);renderHome\(\)/);
});

test('habit history groups all habits under expandable weekly date ranges', async () => {
  const html = await read('index.html');
  assert.match(html, /grouped=new Map\(\)/);
  assert.match(html, /<details class="historyWeek"><summary>/);
  assert.match(html, /historyHabitRow/);
  assert.match(html, /historyDot/);
  assert.doesNotMatch(html, /all\.map\(\(\{h,start\}\)/);
});


test('points balance is refreshed immediately on every save and after cloud refresh', async () => {
  const html = await read('index.html');
  assert.match(html, /function updatePointsBalance\(\)[\s\S]*?#pointsAmount[\s\S]*?#totalPoints[\s\S]*?#shopBalance/);
  assert.match(html, /localStorage\.setItem\(key,JSON\.stringify\(data\)\);updatePointsBalance\(\);/);
  assert.match(html, /\['updatePointsBalance','renderHome'/);
});
