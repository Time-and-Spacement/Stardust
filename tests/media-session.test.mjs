import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, serviceWorker] = await Promise.all([\n  readFile(new URL('../index.html', import.meta.url), 'utf8'),\n  readFile(new URL('../sw.js', import.meta.url), 'utf8'),\n]);
const start = html.indexOf('// Unified music playback: one persistent audio instance shared by header and playlist rows.');
assert.notEqual(start, -1, 'unified music player block exists');
const end = html.indexOf('</script>', start);
assert.notEqual(end, -1, 'unified music player script closes');
const player = html.slice(start, end);

test('registers Android play, pause, previous, and next actions', () => {
  for (const action of ['play', 'pause', 'previoustrack', 'nexttrack']) {
    assert.ok(player.includes("setActionHandler('" + action + "'"), 'missing action handler: ' + action);
  }
});

test('publishes the selected track metadata', () => {
  assert.ok(player.includes('new MediaMetadata('));
  assert.ok(player.includes('updateMediaMetadata(x)'));
  assert.ok(player.includes('navigator.mediaSession'));
});

test('keeps system playback state synchronized and clears it on close', () => {
  assert.ok(player.includes('playbackState='));
  assert.ok(player.includes('audio.onplay'));
  assert.ok(player.includes('audio.onpause'));
  assert.ok(player.includes('mediaSession.metadata=null'));
});
\ntest('bumps the PWA cache so installed copies refresh the player code', () => {\n  assert.ok(serviceWorker.includes('stardust-pwa-v80'));\n});\n
test('keeps one audio element and valid inline JavaScript', () => {
  assert.equal((player.match(/createElement\\('audio'\\)/g) || []).length, 1);
  const scripts = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)].map(match => match[1]).filter(source => source.trim());
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(() => new Function(source), 'inline script ' + (index + 1) + ' must parse');
  }
});
