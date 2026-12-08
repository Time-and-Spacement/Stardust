// Browser-local music library helpers. No device file reference is portable to another device.
const AUDIO_EXTENSION = /\.(mp3|m4a|mp4|aac|wav|ogg|oga|opus|flac|wma|aiff?)$/i;

export function isAudioFileName(name) {
  return typeof name === 'string' && AUDIO_EXTENSION.test(name);
}

// Browser folder pickers can return empty or non-standard MIME types for valid audio files.
export function isAudioFile(file) {
  return Boolean(file && isAudioFileName(file.name));
}

export function makeLocalTrackId(relativePath, file = {}) {
  const identity = [
    String(relativePath || '').replace(/\\/g, '/'),
    Number(file.size) || 0,
    Number(file.lastModified) || 0,
  ].join('|');
  // Opaque deterministic ID: never place a device folder path in synced metadata.
  let a = 2166136261, b = 0x9e3779b9;
  for (let i = 0; i < identity.length; i++) {
    const code = identity.charCodeAt(i);
    a = Math.imul(a ^ code, 16777619);
    b = Math.imul(b ^ code, 2246822519);
  }
  return 'folder_' + (a >>> 0).toString(16) + (b >>> 0).toString(16);
}

export function isPlayableMusicItem(item) {
  return Boolean(item && (item.blob || item.previewUrl || item.localHandle));
}

// Prepare browser-selected File objects as device-local Blob-backed tracks.
// File.name (not MIME type) is authoritative because Android providers often omit MIME.
export function prepareLocalMusicItems(files = [], existingItems = []) {
  const existing = new Map(
    existingItems.filter(item => item && item.id != null).map(item => [String(item.id), item])
  );
  const prepared = new Map();

  for (const file of Array.from(files || [])) {
    if (!isAudioFile(file)) continue;

    const selectedPath = String(file.webkitRelativePath || file.name || '').replace(/\\/g, '/');
    // webkitRelativePath includes the selected root folder; the old scanner stored
    // paths relative to that root, so remove its first segment to preserve track IDs.
    const pathParts = selectedPath.split('/').filter(Boolean);
    const relativePath = pathParts.length > 1 ? pathParts.slice(1).join('/') : selectedPath;
    if (!relativePath) continue;
    const id = makeLocalTrackId(relativePath, file);
    if (prepared.has(id)) continue;

    const previous = existing.get(id) || {};
    const item = {
      ...previous,
      id,
      name: file.name,
      title: previous.title || String(file.name).replace(/\\.[^.]+$/, ''),
      artist: previous.artist ?? '',
      blob: file,
      added: previous.added || Number(file.lastModified) || Date.now(),
      source: 'local',
      relativePath,
      fileSize: Number(file.size) || 0,
      lastModified: Number(file.lastModified) || 0,
    };

    // Old folder imports used persisted FileSystemHandles. New records always
    // contain a Blob, and never carry a device handle into the new import path.
    delete item.localHandle;
    delete item.handle;
    prepared.set(id, item);
  }

  return [...prepared.values()];
}
