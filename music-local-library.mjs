// Browser-local music library helpers. No device file reference is portable to another device.
const AUDIO_EXTENSION = /\.(mp3|m4a|mp4|aac|wav|ogg|oga|opus|flac|wma|aiff?)$/i;

export function isAudioFileName(name) {
  return typeof name === 'string' && AUDIO_EXTENSION.test(name);
}

export function makeLocalTrackId(relativePath, file = {}) {
  const identity = [
    String(relativePath || '').replace(/\\/g, '/'),
    Number(file.size) || 0,
    Number(file.lastModified) || 0,
  ].join('|');
  return 'folder_' + encodeURIComponent(identity);
}

export function isPlayableMusicItem(item) {
  return Boolean(item && (item.blob || item.previewUrl || item.localHandle));
}
