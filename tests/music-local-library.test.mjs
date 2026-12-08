import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAudioFileName,
  isAudioFile,
  makeLocalTrackId,
  isPlayableMusicItem,
  prepareLocalMusicItems
} from '../music-local-library.mjs';
import { getMusicPlaylistClearIds, mergeMusicDeletionStates, effectiveDeletedMusicIdsForTest } from '../music-sync-policy.mjs';
import { initMusicTab } from '../music-tab.mjs';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const moduleSource = await readFile(new URL('../music-tab.mjs', import.meta.url), 'utf8');
const librarySource = await readFile(new URL('../music-local-library.mjs', import.meta.url), 'utf8');
const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');

test('music tab module parses and exports its initializer', () => {
  assert.equal(typeof initMusicTab, 'function');
});

test('recognises common audio extensions regardless of case', () => {
  for (const name of ['song.mp3', 'SONG.M4A', 'voice.ogg', 'track.flac', 'sound.wav', 'audio.aac', 'clip.opus']) {
    assert.equal(isAudioFileName(name), true, name);
  }
  for (const name of ['cover.jpg', 'lyrics.txt', 'playlist.m3u', 'song.mp3.exe']) {
    assert.equal(isAudioFileName(name), false, name);
  }
});

test('creates stable opaque IDs from relative path and file identity metadata', () => {
  const file = { size: 12345, lastModified: 1700000000000 };
  const id = makeLocalTrackId('Albums/One/song.mp3', file);
  assert.equal(id, makeLocalTrackId('Albums/One/song.mp3', file));
  assert.ok(!id.includes('Albums') && !id.includes('song.mp3'));
  assert.notEqual(makeLocalTrackId('Albums/One/song.mp3', file), makeLocalTrackId('Albums/Two/song.mp3', file));
  assert.notEqual(makeLocalTrackId('Albums/One/song.mp3', file), makeLocalTrackId('Albums/One/song.mp3', { ...file, size: 12346 }));
});

test('recognises playable files and keeps metadata-only songs visible but not playable', () => {
  assert.equal(isPlayableMusicItem({ localHandle: true }), true);
  assert.equal(isPlayableMusicItem({ blob: {} }), true);
  assert.equal(isPlayableMusicItem({ previewUrl: 'https://example.test/audio.mp3' }), true);
  assert.equal(isPlayableMusicItem({ title: 'Song', lyrics: 'words' }), false);
});

test('prepares MP3 and M4A files regardless of MIME type and preserves prior metadata', () => {
  const mp3 = { name:'song.mp3', type:'application/octet-stream', size:123, lastModified:100, webkitRelativePath:'MyMusic/Albums/song.mp3' };
  const m4a = { name:'TRACK.M4A', type:'', size:456, lastModified:200, webkitRelativePath:'MyMusic/Albums/TRACK.M4A' };
  const cover = { name:'cover.jpg', type:'application/octet-stream', size:10, lastModified:300, webkitRelativePath:'Albums/cover.jpg' };
  const id = makeLocalTrackId('Albums/song.mp3', mp3);
  const existing = { id, added:50, title:'Saved title', artist:'Saved artist', lyrics:'saved lyrics', lyricsUpdatedAt:75, localHandle:true };
  const prepared = prepareLocalMusicItems([mp3, mp3, m4a, cover], [existing]);
  assert.equal(prepared.length, 2);
  assert.equal(prepared[0].id, id);
  assert.equal(prepared[0].blob, mp3);
  assert.equal(prepared[0].source, 'local');
  assert.equal(prepared[0].added, 50);
  assert.equal(prepared[0].title, 'Saved title');
  assert.equal(prepared[0].artist, 'Saved artist');
  assert.equal(prepared[0].lyrics, 'saved lyrics');
  assert.equal(prepared[0].lyricsUpdatedAt, 75);
  assert.equal(prepared[0].localHandle, undefined);
  assert.equal(prepared[1].blob, m4a);
  assert.equal(prepared[1].source, 'local');
  assert.equal(prepared[1].relativePath, 'Albums/TRACK.M4A');
});

test('keeps the existing IndexedDB schema and strips device-local audio references from cloud metadata', () => {
  assert.ok(html.includes("indexedDB.open('StardustMusic',3)"));
  assert.ok(html.includes('async function musicHandleGet(id)'));
  assert.ok(html.includes('async function musicGet(id)'));
  assert.match(html, /function cleanMusic\(item\).*delete out\.blob;delete out\.localHandle;delete out\.relativePath/);
});

test('the tab uses one module for both file and folder import events', () => {
  assert.match(moduleSource, /filesInput\.addEventListener\('change', \(\) => importFiles\(filesInput\.files\)\)/);
  assert.match(moduleSource, /folderInput\.addEventListener\('change', \(\) => importFiles\(folderInput\.files\)\)/);
  assert.match(moduleSource, /prepareLocalMusicItems\(audioFiles, existing\)/);
  assert.match(moduleSource, /const batchSize = 10/);
  assert.ok(html.includes('webkitdirectory'));
  assert.ok(html.includes('Аудиофайлы копируются в память Stardust на этом устройстве'));
});

test('folder picker falls back to selecting individual files when unsupported', () => {
  assert.match(moduleSource, /function openFolderPicker\(\)/);
  assert.match(moduleSource, /if \(!\('webkitdirectory' in folderInput\)\)/);
  assert.match(moduleSource, /filesInput\.click\(\)/);
  assert.ok(!html.includes('showDirectoryPicker'));
  assert.ok(!html.includes('scanAudioDirectory'));
});

test('partial import batches are saved and reported without clearing earlier batches', () => {
  assert.match(moduleSource, /for \(let offset = 0; offset < items\.length; offset \+= batchSize\)/);
  assert.match(moduleSource, /tx\.oncomplete = resolve/);
  assert.match(moduleSource, /Добавлено в Stardust:/);
  assert.match(moduleSource, /window\.__stardustCloudSync\?\.schedule\?\.\(\)/);
});

test('music list has one delegated click handler and one renderer', () => {
  assert.match(moduleSource, /list\.addEventListener\('click'/);
  assert.match(moduleSource, /async function renderMusic\(\)/);
  assert.match(moduleSource, /window\.renderMusic = renderMusic/);
  assert.equal((html.match(/import \{ initMusicTab \} from '\.\/music-tab\.mjs\?v=111'/g) || []).length, 1);
  assert.ok(!html.includes('// Unified music playback: one persistent audio instance'));
  assert.ok(!html.includes('// Stardust v21: lyric workspace'));
});

test('single-track and bulk deletion persist tombstones before deleting local records', () => {
  assert.match(moduleSource, /async function markDeleted\(ids\)/);
  assert.match(moduleSource, /await markDeleted\(normalized\)/);
  assert.match(moduleSource, /async function clearPlaylist\(\)/);
  assert.match(moduleSource, /getMusicPlaylistClearIds\(all\)/);
  assert.match(moduleSource, /tx\.objectStore\('audio'\)\.delete\(id\)/);
  assert.match(moduleSource, /tx\.objectStore\('handles'\)\.delete\(id\)/);
  assert.match(html, /filterDeletedMusicEntries\(manifest\|\|\[\],deletedMusicIds\)/);
  assert.match(html, /data=mergeData\(data\|\|\{\},remote\.data\|\|\{\}\);await restoreAssets/);
});

test('bulk deletion leaves Focus recordings out of the visible playlist', () => {
  assert.deepEqual(getMusicPlaylistClearIds([
    { id: 'song-1', source: 'local' },
    { id: 'focus-1', source: 'focus-loop' },
    { id: 'song-2', source: 'local-folder' },
    { id: 'link-1', source: 'youtube-link' }
  ]), ['song-1', 'song-2', 'link-1']);
});

test('explicit re-import clears the song deletion marker through the existing sync API', () => {
  assert.ok(html.includes('allowMusicIds?.([id])'));
  assert.ok(moduleSource.includes('allowMusicIds?.(batch.map'));
});

test('lyrics are saved to IndexedDB metadata and retain their update timestamp', () => {
  assert.match(moduleSource, /lyricsUpdatedAt: Date\.now\(\)/);
  assert.match(moduleSource, /await api\.musicStore\(updated\)/);
  assert.match(moduleSource, /localStorage\.setItem\('stardustLyrics_'/);
  assert.match(moduleSource, /item\.lyrics \?\? localStorage\.getItem\('stardustLyrics_'/);
  assert.match(html, /if\(out\.lyrics==null\).*stardustLyrics_/);
  assert.match(html, /Number\(existing\?\.lyricsUpdatedAt\|\|0\)\s*>\s*Number\(entry\.meta\?\.lyricsUpdatedAt\|\|0\)/);
});

test('lyrics controls use the same persistent audio element as the music player', () => {
  assert.match(moduleSource, /const audio = document\.createElement\('audio'\)/);
  assert.match(moduleSource, /audio\.addEventListener\('timeupdate', syncLyricsControls\)/);
  assert.match(moduleSource, /window\.__stardustMusicAudio = audio/);
  assert.ok(!moduleSource.includes("querySelector('#musicList audio[data-maudio]')"));
});

test('metadata-only songs remain in the library and are not deleted during local rendering', () => {
  assert.match(moduleSource, /const all = \(await api\.musicItems\(\)\)\.filter/);
  assert.match(moduleSource, /Аудиофайл не подключён на этом устройстве/);
  assert.match(html, /meta:cleanMusic\(job\.item\)/);
});

test('ordinary song audio stays local while Focus-loop audio keeps its existing upload policy', async () => {
  const { getMusicSyncDecision } = await import('../music-sync-policy.mjs');
  assert.deepEqual(getMusicSyncDecision({ source: 'local' }, true, null), {
    uploadBlob: false, includeMetadata: true, legacyPath: null
  });
  assert.deepEqual(getMusicSyncDecision({ source: 'focus-loop' }, true, null), {
    uploadBlob: true, includeMetadata: true, legacyPath: null
  });
});

test('PWA caches the new music tab module and refreshes installed copies', () => {
  assert.match(sw, /stardust-pwa-v111/);
  assert.match(sw, /\.\/music-local-library\.mjs/);
  assert.match(sw, /\.\/music-tab\.mjs/);
});

test('lyrics, search and online links remain available', () => {
  assert.match(moduleSource, /window\.openStardustLyrics = openLyrics/);
  assert.match(html, /async function musicSearch\(\)/);
  assert.match(html, /function playYt\(\)/);
});


test('track menu uses a continuous speed slider and closes on outside or repeated taps', () => {
  assert.match(moduleSource, /data-speed-slider/);
  assert.match(moduleSource, /min = '0\.5'|min = "0\.5"/);
  assert.match(moduleSource, /max = '2'|max = "2"/);
  assert.match(moduleSource, /document\.addEventListener\('pointerdown'/);
  assert.match(moduleSource, /closeOpenMenu/);
  assert.match(moduleSource, /existingMenu/);
});

test('lyrics player seek bar occupies its own full-width row', () => {
  assert.match(moduleSource, /lyricsTransport/);
  assert.match(moduleSource, /#lyricsSeek\{[^}]*width:100%/);
  assert.match(moduleSource, /grid-column:1\/-1/);
});


test('local music blobs are not deleted just because another device has not synced a manifest entry', () => {
  const start = html.indexOf('async function restoreAssets');
  const end = html.indexOf('function localPrefs', start);
  const restore = html.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(restore, /for\(const id of deletedMusicIds\)/);
  assert.match(restore, /Ordinary song audio is device-local/);
  assert.doesNotMatch(restore, /for\(const x of musicCurrent\)if\(!musicIds\.has\(x\.id\)\)await deleteStoreItem\('StardustMusic','audio'/);
});

test('track playback falls back to string-matched IndexedDB records and requests persistent storage after import', () => {
  assert.match(moduleSource, /String\(candidate\?\.id\) === trackId/);
  assert.match(moduleSource, /navigator\.storage\?\.persist\?\.\(\)/);
});

test('lyrics workspace uses almost the full mobile viewport and a larger full-width seek control', () => {
  assert.match(moduleSource, /height:96dvh/);
  assert.match(moduleSource, /#lyricsSeek\{[^}]*width:100%[^}]*height:42px/);
});


test('explicit re-import overrides legacy cloud deletion tombstones across later merges', () => {
  const legacy = ['song-a', 'song-b'];
  const restored = { 'song-a': { deleted: false, updatedAt: 200 } };
  const effective = effectiveDeletedMusicIdsForTest(legacy, restored);
  assert.deepEqual(effective, ['song-b']);
  const mergedState = mergeMusicDeletionStates(restored, { 'song-a': { deleted: true, updatedAt: 100 } });
  assert.equal(mergedState['song-a'].deleted, false);
  assert.deepEqual(effectiveDeletedMusicIdsForTest(legacy, mergedState), ['song-b']);
});

test('a later explicit deletion wins over an earlier re-import state on every device', () => {
  const restored = { 'song-a': { deleted: false, updatedAt: 200 } };
  const deleted = { 'song-a': { deleted: true, updatedAt: 300 } };
  const mergedState = mergeMusicDeletionStates(restored, deleted);
  assert.equal(mergedState['song-a'].deleted, true);
  assert.deepEqual(effectiveDeletedMusicIdsForTest([], mergedState), ['song-a']);
});

test('legacy deletion tombstones still apply when no explicit restore state exists', () => {
  assert.deepEqual(effectiveDeletedMusicIdsForTest(['song-a', 'song-b'], {}), ['song-a', 'song-b']);
});

test('music deletion state merges by newest timestamp independent of device order', () => {
  const older = { 'song-a': { deleted: true, updatedAt: 10 } };
  const newer = { 'song-a': { deleted: false, updatedAt: 20 } };
  assert.deepEqual(mergeMusicDeletionStates(older, newer), mergeMusicDeletionStates(newer, older));
});
