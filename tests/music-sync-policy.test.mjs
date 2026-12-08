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
