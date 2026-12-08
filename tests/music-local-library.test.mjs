import test from 'node:test';
import assert from 'node:assert/strict';
import { isAudioFileName, isAudioFile, makeLocalTrackId, isPlayableMusicItem } from '../music-local-library.mjs';
import { readFile } from 'node:fs/promises';
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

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
  const id = makeLocalTrackId('Albums/One/song.mp3', file);
  assert.equal(id, makeLocalTrackId('Albums/One/song.mp3', file));
  assert.ok(!id.includes('Albums') && !id.includes('song.mp3'), 'synced ID must not reveal a local path or filename');
  assert.notEqual(makeLocalTrackId('Albums/One/song.mp3', file), makeLocalTrackId('Albums/Two/song.mp3', file));
  assert.notEqual(makeLocalTrackId('Albums/One/song.mp3', file), makeLocalTrackId('Albums/One/song.mp3', { ...file, size: 12346 }));
});

test('treats file handles as playable but never treats metadata-only tracks as playable', () => {
  assert.equal(isPlayableMusicItem({ localHandle: true }), true);
  assert.equal(isPlayableMusicItem({ blob: {} }), true);
  assert.equal(isPlayableMusicItem({ previewUrl: 'https://example.test/audio.mp3' }), true);
  assert.equal(isPlayableMusicItem({ title: 'Song', lyrics: 'words' }), false);
});

test('stores browser file handles locally and strips them from cloud metadata', () => {
  assert.ok(html.includes("indexedDB.open('StardustMusic',3)"));
  assert.ok(html.includes("objectStore('handles').put({id,handle})"));
  assert.match(html, /function cleanMusic\(item\).*delete out\.localHandle;delete out\.relativePath/);
});

test('uses explicit directory permission and a file-picker fallback', () => {
  assert.ok(html.includes('window.showDirectoryPicker({mode:\'read\'})'));
  assert.ok(html.includes("if(!('showDirectoryPicker' in window)){ $('#musicFolder').click(); return; }"));
  assert.ok(html.includes("$('#musicFolder').onchange=async()=>"));
});

test('does not silently remove metadata-only tracks when local audio is unavailable', () => {
  assert.ok(html.includes('Аудиофайл не подключён на этом устройстве'));
  assert.ok(html.includes("meta:cleanMusic(job.item)"));
});

test('syncs song lyrics with portable metadata and restores them on another device', () => {
  assert.match(html, /if\(out\.lyrics==null\).*stardustLyrics_/);
  assert.match(html, /localStorage\.setItem\('stardustLyrics_'/);
  assert.match(html, /item\.lyrics=lyrics/);
  assert.match(html, /lyricsText'\)\.oninput=async/);
  assert.match(html, /lyricsText'\)\.value=\(x\.lyrics\?\?localStorage\.getItem/);
});

test('reconnecting the same folder preserves previously saved song lyrics and metadata', () => {
  assert.match(html, /const saved=\{\.\.\.previous,\.\.\.item,id,added:previous\?\.added\|\|item\.added\|\|Date\.now\(\),lyrics:item\.lyrics\?\?previous\?\.lyrics\}/);
});

test('cloud lyrics win over stale local metadata while device-local handles are preserved', () => {
  assert.match(html, /const merged=\{\.\.\.existing,\.\.\.\(entry\.meta\|\|\{\}\),id:entry\.id\}/);
  assert.match(html, /writeMusicItem\(\{\.\.\.musicExisting\.get\(entry\.id\),\.\.\.\(entry\.meta\|\|\{\}\),id:entry\.id,blob\}\)/);
});

test('preserves a newer local lyrics edit when cloud metadata is restored', () => {
  assert.match(html, /Number\(existing\?\.lyricsUpdatedAt\|\|0\)\s*>\s*Number\(entry\.meta\?\.lyricsUpdatedAt\|\|0\)/);
  assert.match(html, /item\.lyricsUpdatedAt=Date\.now\(\)/);
});

test('includes folder-backed tracks in shuffle and avoids false duplicate matches by filename', () => {
  assert.match(html, /filter\(x=>x\.blob\|\|x\.previewUrl\|\|x\.localHandle\)/);
  assert.match(html, /source==='local-folder'\?String\(x\.relativePath\|\|x\.id\)/);
  assert.match(html, /delete out\.relativePath/);
});

test('pre-caches the local music helper for offline PWA use', async () => {
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /stardust-pwa-v102/);
  assert.match(sw, /\.\/music-local-library\.mjs/);
});

test('deleting a folder-backed track removes only its stored handle, not the original file', () => {
  assert.match(html, /musicHandleDelete\(id\)/);
  assert.match(html, /await Promise\.all\(dupes\.map\(musicHandleDelete\)\)/);
});

test('bulk music deletion is recorded before cloud restore and filters stale cloud entries', () => {
  assert.match(html, /markMusicDeleted\(ids\)/);
  assert.match(html, /deletedMusicIds/);
  assert.match(html, /filterDeletedMusicEntries\(manifest\|\|\[],deletedMusicIds\)/);
  assert.match(html, /data=mergeData\(data\|\|\{\},remote\.data\|\|\{\}\);await restoreAssets/);
});

test('explicitly re-importing a song clears its deletion tombstone', () => {
  assert.match(html, /allowMusicIds\?\.\(\[id\]\)/);
});

test('folder scan recognises MP3 and M4A by extension even when browser MIME type is missing', () => {
  for (const name of ['track.mp3', 'TRACK.MP3', 'track.m4a', 'TRACK.M4A']) {
    assert.equal(isAudioFile({ name, type: '' }), true, name);
    assert.equal(isAudioFile({ name, type: 'application/octet-stream' }), true, name);
  }
  for (const name of ['cover.jpg', 'lyrics.txt', 'playlist.m3u']) {
    assert.equal(isAudioFile({ name, type: 'application/octet-stream' }), false, name);
  }
});

test('folder scanning handles each file independently and reports unreadable files', () => {
  assert.match(html, /catch\\(fileError\\)\\{failed\\+\\+;console\\.warn\\('Пропущен недоступный аудиофайл:'/);
  assert.match(html, /catch\\(directoryError\\)\\{failed\\+\\+;console\\.warn\\('Не удалось прочитать часть папки:'/);
  assert.match(html, /const \\{isAudioFile,makeLocalTrackId\\}\\=await import\\('\.\\/music-local-library\\.mjs'\\)/);
});
