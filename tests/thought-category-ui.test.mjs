import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../sw.js', import.meta.url), 'utf8');

test('cloud sync panel is the first settings panel', () => {
  const settings = html.indexOf('<section id="settings"');
  const cloud = html.indexOf('id="stardustCloudPanel"', settings);
  const onboarding = html.indexOf('id="onboardingSettingsPanel"', settings);
  const tabs = html.indexOf('id="navPreferencesPanel"', settings);
  assert.ok(settings >= 0 && cloud > settings);
  assert.ok(cloud < onboarding);
  assert.ok(cloud < tabs);
});

test('thought categories support drag and drop and create from the thought form', () => {
  assert.match(html, /draggable="true" title="Зажми и перетащи, чтобы изменить порядок"/);
  assert.match(html, /＋ Новая категория…/);
  assert.match(html, /thought-category-policy\.mjs\?v=114/);
});

test('PWA v119 precaches the category policy module', () => {
  assert.match(serviceWorker, /stardust-pwa-v123/);
  assert.match(serviceWorker, /thought-category-policy\.mjs\?v=114/);
});
