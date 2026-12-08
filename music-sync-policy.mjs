// Portable policy for syncing music metadata without uploading ordinary song audio.
export function getMusicSyncDecision(item = {}, hasBlob = false, previousEntry = null) {
  const source = typeof item.source === 'string' ? item.source : '';
  const isFocusRecording = source === 'focus-loop';
  const legacyPath = typeof previousEntry?.path === 'string' && previousEntry.path
    ? previousEntry.path
    : null;

  return {
    uploadBlob: Boolean(hasBlob && isFocusRecording),
    includeMetadata: true,
    // Preserve old cloud objects for compatibility, but never create new ordinary-song uploads.
    legacyPath,
  };
}

// The visible song playlist excludes Focus-loop recordings, which must survive playlist cleanup.
export function getMusicPlaylistClearIds(items = []) {
  return items
    .filter(item => item && item.id != null && item.source !== 'focus-loop')
    .map(item => item.id);
}

// Cloud tombstones make playlist deletions survive merges and stale-device restores.
export function mergeDeletedMusicIds(...groups) {
  return [...new Set(groups.flat().filter(id => id != null && String(id) !== '').map(String))];
}

export function filterDeletedMusicEntries(items = [], deletedIds = []) {
  const deleted = new Set(mergeDeletedMusicIds(deletedIds));
  return items.filter(item => item && (item.kind !== 'music' || !deleted.has(String(item.id))));
}
