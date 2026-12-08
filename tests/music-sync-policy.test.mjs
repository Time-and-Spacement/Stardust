import test from 'node:test';
import assert from 'node:assert/strict';
import { getMusicSyncDecision } from '../music-sync-policy.mjs';

test('ordinary local audio is metadata-only and never uploads its Blob', () => {
  assert.deepEqual(getMusicSyncDecision({ source: 'local' }, true, null), {
    uploadBlob: false, includeMetadata: true, legacyPath: null,
  });
});

test('Internet Archive downloads are ordinary local audio, not cloud assets', () => {
  assert.deepEqual(getMusicSyncDecision({ source: 'ia' }, true, null), {
    uploadBlob: false, includeMetadata: true, legacyPath: null,
  });
});

test('Focus-loop recordings keep their existing Premium audio upload path', () => {
  assert.deepEqual(getMusicSyncDecision({ source: 'focus-loop' }, true, null), {
    uploadBlob: true, includeMetadata: true, legacyPath: null,
  });
});

test('unknown legacy records are preserved but never guessed to be uploadable', () => {
  assert.deepEqual(getMusicSyncDecision({ title: 'Legacy track' }, true, null), {
    uploadBlob: false, includeMetadata: true, legacyPath: null,
  });
});

test('legacy cloud paths remain readable without re-uploading ordinary local audio', () => {
  assert.deepEqual(getMusicSyncDecision({ source: 'local' }, true, {
    path: 'user/music/old-track', size: 1024, type: 'audio/mpeg',
  }), {
    uploadBlob: false, includeMetadata: true, legacyPath: 'user/music/old-track',
  });
});

test('metadata-only tracks remain synchronizable without a binary upload', () => {
  assert.deepEqual(getMusicSyncDecision({ source: 'youtube-link', url: 'https://example.test/track' }, false, null), {
    uploadBlob: false, includeMetadata: true, legacyPath: null,
  });
});

test('folder-backed ordinary songs remain local and metadata-only', () => {
  assert.deepEqual(getMusicSyncDecision({ source: 'local-folder', localHandle: true }, false, null), {
    uploadBlob: false, includeMetadata: true, legacyPath: null,
  });
});


test('clearing the song list excludes Focus-loop recordings', async () => {
  const { getMusicPlaylistClearIds } = await import('../music-sync-policy.mjs');
  assert.deepEqual(getMusicPlaylistClearIds([
    { id: 'song-1', source: 'local' },
    { id: 'focus-1', source: 'focus-loop' },
    { id: 'song-2', source: 'local-folder' },
    { id: 'link-1', source: 'youtube-link' },
  ]), ['song-1', 'song-2', 'link-1']);
});

test('clearing an empty song list returns no ids', async () => {
  const { getMusicPlaylistClearIds } = await import('../music-sync-policy.mjs');
  assert.deepEqual(getMusicPlaylistClearIds([]), []);
});

test('deleted music IDs merge as durable unique string tombstones', async () => {
  const { mergeDeletedMusicIds } = await import('../music-sync-policy.mjs');
  assert.deepEqual(mergeDeletedMusicIds(['song-1', 2], ['song-1', 'song-3'], null), ['song-1', '2', 'song-3']);
});

test('cloud music restoration filters every tombstoned track', async () => {
  const { filterDeletedMusicEntries } = await import('../music-sync-policy.mjs');
  assert.deepEqual(filterDeletedMusicEntries([
    { kind: 'music', id: 'song-1' }, { kind: 'music', id: 'song-2' }, { kind: 'music', id: 'focus-1' }, { kind: 'thought', id: 'song-1' },
  ], ['song-1', 'song-2']), [{ kind: 'music', id: 'focus-1' }, { kind: 'thought', id: 'song-1' }]);
});
