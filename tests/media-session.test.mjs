import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('// Unified music playback: one persistent audio instance shared by header and playlist rows.');
assert.notEqual(start, -1, 'unified music player block exists');
const end = html.indexOf('</script>', start);
assert.notEqual(end, -1, 'unified music player script closes');
const player = html.slice(start, end);

test('registers Android play, pause, previous, and next actions', () => {
  for (const action of ['play', 'pause', 'previoustrack', 'nexttrack']) {
    assert.match(player, new RegExp("setActionHandler\\(['\"]" + action + "['\"]"));
  }
});

test('publishes the selected track metadata', () => {
  assert.match(player, /new MediaMetadata\\(/);
  assert.match(player, /updateMediaMetadata\\(x\\)/);
  assert.match(player, /navigator\\.mediaSession/);
});

test('keeps system playback state synchronized and clears it on close', () => {
  assert.match(player, /playbackState\\s*=/);
  assert.match(player, /audio\\.onplay/);
  assert.match(player, /audio\\.onpause/);
  assert.match(player, /metadata\\s*=\\s*null/);
});
