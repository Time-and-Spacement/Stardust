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
