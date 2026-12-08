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

// Android-backed directory providers can interrupt async iteration mid-folder.
// Re-enumerate the directory, skipping names already processed, so later entries
// are not silently lost after a transient provider error.
export async function scanAudioDirectory(root, { maxRetries = 2, onError } = {}) {
  const retryLimit = Math.max(0, Math.min(5, Number(maxRetries) || 0));
  const files = [];
  const errors = [];
  let retries = 0;
  let scannedEntries = 0;
  let scannedDirectories = 0;

  const report = (type, path, error, attempt, recovered) => {
    const detail = { type, path, message: String(error?.message || error || 'Unknown error'), attempt, recovered };
    try { onError?.(detail); } catch {}
    if (!recovered) errors.push(detail);
  };

  async function walk(directory, prefix = '') {
    scannedDirectories++;
    const seenNames = new Set();
    let attempt = 0;
    let complete = false;

    while (!complete && attempt <= retryLimit) {
      attempt++;
      try {
        for await (const [rawName, entry] of directory.entries()) {
          const name = String(rawName || entry?.name || '');
          if (!name || seenNames.has(name)) continue;
          seenNames.add(name);
          scannedEntries++;

          const relativePath = prefix + name;
          if (entry.kind === 'directory') {
            await walk(entry, relativePath + '/');
            continue;
          }
          if (entry.kind !== 'file') continue;

          let file = null;
          let lastError = null;
          for (let fileAttempt = 1; fileAttempt <= retryLimit + 1; fileAttempt++) {
            try {
              file = await entry.getFile();
              break;
            } catch (error) {
              lastError = error;
              const recovered = fileAttempt <= retryLimit;
              if (recovered) retries++;
              report('file', relativePath, error, fileAttempt, recovered);
            }
          }
          if (file && (isAudioFile(file) || isAudioFileName(name))) {
            const fileName = file.name || name;
            files.push({ name: fileName, relativePath: prefix + fileName, file, handle: entry });
          } else if (!file && !lastError) {
            report('file', relativePath, new Error('Unable to read file'), 1, false);
          }
        }
        complete = true;
      } catch (error) {
        const recovered = attempt <= retryLimit;
        if (recovered) retries++;
        report('directory', prefix, error, attempt, recovered);
        if (!recovered) complete = true;
      }
    }
  }

  await walk(root);
  return { files, errors, retries, scannedEntries, scannedDirectories };
}

