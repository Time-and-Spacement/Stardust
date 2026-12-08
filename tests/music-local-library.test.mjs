import test from 'node:test';
import assert from 'node:assert/strict';
import { isAudioFileName, isAudioFile, makeLocalTrackId, isPlayableMusicItem, prepareLocalMusicItems } from '../music-local-library.mjs';
import { readFile } from 'node:fs/promises';
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const moduleSource = await readFile(new URL('../music-tab.mjs', import.meta.url), 'utf8');
const librarySource = await readFile(new URL('../music-local-library.mjs', import.meta.url), 'utf8');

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

test('keeps legacy handle playback but strips device-local fields from cloud metadata', () => {
  assert.ok(html.includes("indexedDB.open('StardustMusic',3)"));
  assert.ok(html.includes('async function musicHandleGet(id)'));
  assert.ok(html.includes('async function musicGet(id)'));
  assert.match(html, /function cleanMusic\(item\).*delete out\.blob;delete out\.localHandle;delete out\.relativePath/);
});

test('uses one browser folder picker without FileSystemHandle enumeration', () => {
  assert.ok(moduleSource.includes("folderButton?.addEventListener('click', openFolderPicker)"));
  assert.ok(html.includes("$('#musicFolder').addEventListener('change',()=>importMusicFileList($('#musicFolder').files))"));
  assert.ok(html.includes('webkitdirectory'));
  assert.ok(html.includes('Аудиофайлы копируются в память Stardust на этом устройстве'));
  assert.ok(!html.includes('showDirectoryPicker'));
  assert.ok(!html.includes('scanAudioDirectory'));
});
test('does not silently remove metadata-only tracks when local audio is unavailable', () => {
  assert.ok(html.includes('Аудиофайл не подключён на этом устройстве'));
  assert.ok(html.includes("meta:cleanMusic(job.item)"));
});

test('syncs song lyrics with portable metadata and restores them on another device', () => {
  assert.match(html, /if\(out\.lyrics==null\).*stardustLyrics_/);
  assert.match(html, /localStorage\.setItem\('stardustLyrics_'/);
  assert.match(html, /item\.lyrics=lyrics/);
  assert.match(moduleSource, /addEventListener\('input', \(\) => \{[\s\S]*saveLyrics/);
  assert.match(moduleSource, /item\.lyrics \?\? localStorage\.getItem\('stardustLyrics_'/);
});

test('reconnecting the same folder preserves previously saved song lyrics and metadata', () => {
  assert.match(librarySource, /\.\.\.previous[\s\S]*lyrics: previous\.lyrics/);
});

test('cloud lyrics win over stale local metadata while device-local handles are preserved', () => {
  assert.match(html, /const merged=\{\.\.\.existing,\.\.\.\(entry\.meta\|\|\{\}\),id:entry\.id\}/);
  assert.match(html, /writeMusicItem\(\{\.\.\.musicExisting\.get\(entry\.id\),\.\.\.\(entry\.meta\|\|\{\}\),id:entry\.id,blob\}\)/);
});

test('preserves a newer local lyrics edit when cloud metadata is restored', () => {
  assert.match(html, /Number\(existing\?\.lyricsUpdatedAt\|\|0\)\s*>\s*Number\(entry\.meta\?\.lyricsUpdatedAt\|\|0\)/);
  assert.match(moduleSource, /lyricsUpdatedAt: Date\.now\(\)/);
});

test('includes folder-backed tracks in shuffle and avoids false duplicate matches by filename', () => {
  assert.match(moduleSource, /items\.filter\(playable\)/);
  assert.match(moduleSource, /item\.relativePath[\s\S]*path:/);
  assert.match(html, /delete out\.relativePath/);
});

test('pre-caches the local music helper for offline PWA use', async () => {
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /stardust-pwa-v109/);
  assert.match(sw, /\.\/music-local-library\.mjs/);
  assert.match(sw, /\.\/music-tab\.mjs/);
});

test('deleting a folder-backed track removes only its stored handle, not the original file', () => {
  assert.match(html, /musicHandleDelete\(id\)/);
  assert.match(moduleSource, /tx\.objectStore\('handles'\)\.delete\(id\)/);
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

test('prepares local Blob-backed MP3 and M4A records independent of MIME type', () => {
  const mp3 = { name:'song.mp3', type:'application/octet-stream', size:123, lastModified:100, webkitRelativePath:'MyMusic/Albums/song.mp3' };
  const m4a = { name:'TRACK.M4A', type:'', size:456, lastModified:200, webkitRelativePath:'MyMusic/Albums/TRACK.M4A' };
  const cover = { name:'cover.jpg', type:'application/octet-stream', size:10, lastModified:300, webkitRelativePath:'Albums/cover.jpg' };
  const id = makeLocalTrackId('Albums/song.mp3', mp3);
  const existing = { id, added:50, lyrics:'saved lyrics', lyricsUpdatedAt:75, localHandle:true };
  const prepared = prepareLocalMusicItems([mp3, mp3, m4a, cover], [existing]);
  assert.equal(prepared.length,2);
  assert.equal(prepared[0].id,id);
  assert.equal(prepared[0].blob,mp3);
  assert.equal(prepared[0].source,'local');
  assert.equal(prepared[0].added,50);
  assert.equal(prepared[0].lyrics,'saved lyrics');
  assert.equal(prepared[0].lyricsUpdatedAt,75);
  assert.equal(prepared[0].localHandle,undefined);
  assert.equal(prepared[1].blob,m4a);
  assert.equal(prepared[1].source,'local');
  assert.equal(prepared[1].relativePath,'Albums/TRACK.M4A');
});

test('folder and individual-file imports share one local importer', () => {
  assert.match(moduleSource, /async function importFiles\(fileList\)/);
  assert.ok(html.includes("$('#musicFiles').addEventListener('change',()=>importMusicFileList($('#musicFiles').files))"));
  assert.ok(html.includes("$('#musicFolder').addEventListener('change',()=>importMusicFileList($('#musicFolder').files))"));
  assert.match(moduleSource, /prepareLocalMusicItems\(audioFiles, existing\)/);
  assert.match(moduleSource, /const batchSize = 10/);
  assert.match(moduleSource, /window\.__stardustCloudSync\?\.schedule\?\.\(\)/);
});

test('folder imports do not create or persist new file-system handles', () => {
  assert.ok(!html.includes('await musicHandlePut(id,item.handle)'));
  assert.ok(!html.includes("musicHandlePut('__root__',root)"));
  assert.ok(html.includes('delete out.blob;delete out.localHandle;delete out.relativePath'));
  assert.match(moduleSource, /filesInput\.addEventListener\('change'/);
  assert.ok(!html.includes("let fileInput=document.getElementById('musicFiles')"));
});

test('playlist clear is delegated from the stable music list container', () => {
  assert.match(moduleSource, /list\.addEventListener\('click'/);
  assert.match(moduleSource, /async function clearPlaylist\(\)/);
  assert.match(moduleSource, /makeButton\('Удалить весь список песен', 'clear'/);
});

test('mobile file selection stays actionable and reports an empty picker result', () => {
  assert.ok(html.includes('class="file-picker-input"'));
  assert.ok(html.includes('accept=".mp3,.m4a,audio/*"'));
  assert.match(moduleSource, /if \(!files\.length\)/);
  assert.match(moduleSource, /Файлы не выбраны/);
  assert.ok(html.includes('file-picker-input{position:fixed'));
  assert.match(moduleSource, /Этот браузер не умеет выбирать папку целиком/);
});
