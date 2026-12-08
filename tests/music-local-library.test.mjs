import test from 'node:test';
import assert from 'node:assert/strict';
import { isAudioFileName, makeLocalTrackId, isPlayableMusicItem } from '../music-local-library.mjs';

test('recognises common audio extensions regardless of case', () => {
  for (const name of ['song.mp3', 'SONG.M4A', 'voice.ogg', 'track.flac', 'sound.wav', 'audio.aac', 'clip.opus']) {
    assert.equal(isAudioFileName(name), true, name);
  }
  for (const name of ['cover.jpg', 'lyrics.txt', 'playlist.m3u', 'song.mp3.exe']) {
    assert.equal(isAudioFileName(name), false, name);
  }
});

test('creates stable IDs from relative path and file identity metadata', () => {
  const file = { size: 12345, lastModified: 1700000000000 };
  const id = makeLocalTrackId('Albums/One/song.mp3', file);\n  assert.equal(id, makeLocalTrackId('Albums/One/song.mp3', file));\n  assert.ok(!id.includes('Albums') && !id.includes('song.mp3'), 'synced ID must not reveal a local path or filename');
  assert.notEqual(makeLocalTrackId('Albums/One/song.mp3', file), makeLocalTrackId('Albums/Two/song.mp3', file));
  assert.notEqual(makeLocalTrackId('Albums/One/song.mp3', file), makeLocalTrackId('Albums/One/song.mp3', { ...file, size: 12346 }));
});

test('treats file handles as playable but never treats metadata-only tracks as playable', () => {
  assert.equal(isPlayableMusicItem({ localHandle: true }), true);
  assert.equal(isPlayableMusicItem({ blob: {} }), true);
  assert.equal(isPlayableMusicItem({ previewUrl: 'https://example.test/audio.mp3' }), true);
  assert.equal(isPlayableMusicItem({ title: 'Song', lyrics: 'words' }), false);
});
