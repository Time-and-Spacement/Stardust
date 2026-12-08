// One owner for the Stardust music tab: import, library, playback, lyrics and deletion.
import { isAudioFile, prepareLocalMusicItems, isPlayableMusicItem } from './music-local-library.mjs';
import { getMusicPlaylistClearIds } from './music-sync-policy.mjs';

export function initMusicTab(api) {
  if (window.__stardustMusicTabReady) return;
  if (!api || typeof api.musicItems !== 'function' || !api.dbOpen) {
    console.error('Stardust music tab could not start: music data API is missing.');
    return;
  }
  window.__stardustMusicTabReady = true;

  const $ = (selector, root = document) => root.querySelector(selector);
  const list = $('#musicList');
  const filesInput = $('#musicFiles');
  const folderInput = $('#musicFolder');
  const addButton = $('#musicAddOpen');
  const folderButton = $('#musicConnectFolder');
  const shuffleButton = $('#musicShuffle');
  const dedupeButton = $('#musicDeduplicate');
  const sortSelect = $('#musicSort');
  const searchInput = $('#musicLibrarySearch');
  if (!list || !filesInput || !folderInput) {
    console.error('Stardust music tab could not start: required elements are missing.');
    window.__stardustMusicTabReady = false;
    return;
  }

  const notify = message => {
    if (typeof window.toast === 'function') window.toast(message);
    else console.info(message);
  };
  const playable = item => isPlayableMusicItem(item);
  let shuffleIds = null;
  let queueIds = [];
  let activeId = null;
  let currentTrack = null;
  let renderSequence = 0;
  let importRunning = false;
  let deleteRunning = false;
  let lyricsId = null;
  let lyricsTitle = '';
  let lyricsSaveTimer = null;
  let lyricsModal = null;
  const audio = document.createElement('audio');
  audio.preload = 'metadata';
  audio.style.display = 'none';

  function displayTitle(item) {
    const raw = item && (item.title || item.name) || 'Трек';
    return String(raw).replace(/\.(mp3|mpeg|mp4|m4a|aac|wav|ogg|oga|flac|wma|opus)$/i, '').trim() || 'Трек';
  }

  function artistName(item) {
    return api.musicArtist(item) || '';
  }

  function toastError(prefix, error) {
    console.error(prefix, error);
    const reason = error && (error.name || error.message) || 'неизвестная ошибка';
    notify(prefix + ' ' + reason);
  }

  function makeButton(label, action, className = 'btn subtle fit') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.dataset.musicAction = action;
    return button;
  }

  function makeRow(item) {
    const row = document.createElement('article');
    row.className = 'musicTrack' + (item.id === activeId ? ' active' : '');
    row.dataset.mtrack = String(item.id);

    const art = makeButton('♫', 'play', 'musicArt');
    art.setAttribute('aria-label', 'Воспроизвести ' + displayTitle(item));
    art.dataset.trackId = String(item.id);

    const main = document.createElement('div');
    main.className = 'musicMain';
    main.dataset.musicAction = 'play';
    main.dataset.trackId = String(item.id);
    const title = document.createElement('div');
    title.className = 'musicTrackTitle';
    title.textContent = displayTitle(item);
    const artist = document.createElement('div');
    artist.className = 'musicTrackArtist';
    artist.textContent = artistName(item) || 'Исполнитель не указан';
    main.append(title, artist);

    const right = document.createElement('div');
    right.className = 'musicRight';
    const status = document.createElement('span');
    status.className = 'musicDuration';
    status.textContent = item.id === activeId && !audio.paused ? '●' : '';
    right.appendChild(status);
    const menuButton = makeButton('⋯', 'menu', 'musicDots');
    menuButton.dataset.trackId = String(item.id);
    menuButton.setAttribute('aria-label', 'Действия с песней');
    right.appendChild(menuButton);
    row.append(art, main, right);

    const controls = document.createElement('div');
    controls.className = 'musicInlineControls';
    controls.append(
      makeButton('⏮', 'previous', 'btn subtle fit'),
      makeButton(item.id === activeId && !audio.paused ? 'Ⅱ' : '▶', 'play', 'inlinePlay'),
      makeButton('⏭', 'next', 'btn subtle fit')
    );
    controls.querySelectorAll('button').forEach(button => { button.dataset.trackId = String(item.id); });
    row.appendChild(controls);

    if (item.source === 'youtube-link' && item.url) {
      const link = document.createElement('a');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Открыть ссылку';
      link.className = 'notice';
      row.appendChild(link);
    } else if (!playable(item)) {
      const unavailable = document.createElement('div');
      unavailable.className = 'notice';
      unavailable.textContent = 'Аудиофайл не подключён на этом устройстве. Добавь его заново через выбор файлов.';
      row.appendChild(unavailable);
    }

    return row;
  }

  function closeOpenMenu() {
    list.querySelectorAll('.musicMenuBox').forEach(menu => menu.remove());
  }

  function buildMenu(row, id) {
    const existingMenu = row.querySelector('.musicMenuBox');
    if (existingMenu) {
      existingMenu.remove();
      return;
    }
    closeOpenMenu();
    const menu = document.createElement('div');
    menu.className = 'musicMenuBox';

    const speedControl = document.createElement('label');
    speedControl.className = 'musicSpeedControl';
    const speedHeading = document.createElement('span');
    speedHeading.textContent = 'Скорость';
    const speedValue = document.createElement('output');
    speedValue.className = 'musicSpeedValue';
    const currentRate = Number(window.__stardustPlaybackRate) || 1;
    speedValue.textContent = currentRate.toLocaleString('ru-RU') + '×';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0.5';
    slider.max = '2';
    slider.step = '0.05';
    slider.value = String(currentRate);
    slider.dataset.speedSlider = 'true';
    slider.dataset.trackId = id;
    slider.setAttribute('aria-label', 'Скорость воспроизведения');
    speedControl.append(speedHeading, slider, speedValue);
    menu.appendChild(speedControl);

    const lyrics = makeButton('Текст песни', 'lyrics');
    lyrics.dataset.trackId = id;
    const remove = makeButton('Удалить трек', 'delete');
    remove.dataset.trackId = id;
    menu.append(lyrics, remove);
    row.appendChild(menu);
  }

  async function orderedItems() {
    const all = (await api.musicItems()).filter(item => item && item.source !== 'focus-loop');
    let items = all.slice();
    if (shuffleIds) {
      const order = new Map(shuffleIds.map((id, index) => [String(id), index]));
      items = items.filter(item => order.has(String(item.id))).sort((a, b) => order.get(String(a.id)) - order.get(String(b.id)));
    } else {
      const direction = sortSelect && sortSelect.value === 'desc' ? -1 : 1;
      items.sort((a, b) => direction * ((Number(a.added) || 0) - (Number(b.added) || 0)));
    }
    const query = (searchInput?.value || '').trim().toLocaleLowerCase();
    if (query) {
      items = items.filter(item => [item.title, item.name, item.artist].filter(Boolean).join(' ').toLocaleLowerCase().includes(query));
    }
    return items;
  }

  async function renderMusic() {
    const sequence = ++renderSequence;
    try {
      const items = await orderedItems();
      if (sequence !== renderSequence) return;
      queueIds = items.filter(playable).map(item => String(item.id));
      const heading = $('#music h2');
      if (heading) {
        const theme = document.documentElement.dataset.stardustTheme || '';
        heading.textContent = (theme.startsWith('nature') ? 'Звуковая поляна' : 'Перехваченные сигналы') + ' · ' + items.length;
      }
      list.replaceChildren();
      if (!items.length) {
        const empty = document.createElement('p');
        empty.className = 'muted';
        empty.textContent = 'Песен пока нет. Нажми «Добавить сигнал» или «Импортировать папку».';
        list.appendChild(empty);
      } else {
        const fragment = document.createDocumentFragment();
        items.forEach(item => fragment.appendChild(makeRow(item)));
        list.appendChild(fragment);
      }
      const allSongs = (await api.musicItems()).filter(item => item && item.source !== 'focus-loop');
      if (sequence !== renderSequence) return;
      if (allSongs.length) {
        const clearWrap = document.createElement('div');
        clearWrap.style.cssText = 'display:flex;justify-content:center;margin-top:14px';
        const clear = makeButton('Удалить весь список песен', 'clear', 'btn danger');
        clear.style.width = '100%';
        clearWrap.appendChild(clear);
        list.appendChild(clearWrap);
      }
      syncRows();
    } catch (error) {
      toastError('Не удалось показать музыкальную библиотеку:', error);
      const message = document.createElement('p');
      message.className = 'notice';
      message.textContent = 'Не удалось прочитать список песен. Перезапусти вкладку и попробуй снова.';
      list.replaceChildren(message);
    }
  }

  function syncRows() {
    list.querySelectorAll('.musicTrack').forEach(row => {
      const isActive = row.dataset.mtrack === String(activeId);
      row.classList.toggle('active', isActive);
      const controls = row.querySelector('.musicInlineControls');
      if (controls) controls.style.display = isActive ? 'flex' : 'none';
      const play = row.querySelector('[data-music-action="play"].inlinePlay');
      if (play) play.textContent = isActive && !audio.paused ? 'Ⅱ' : '▶';
      const status = row.querySelector('.musicDuration');
      if (status) status.textContent = isActive && !audio.paused ? '●' : '';
    });
    const playerPlay = $('#stardustHeaderPlayer .shp-play');
    if (playerPlay) playerPlay.textContent = audio.paused ? '▶' : 'Ⅱ';
  }

  function ensureHeaderPlayer() {
    let bar = $('#stardustHeaderPlayer');
    if (!bar) {
      const brand = $('.sidebar .brand');
      if (!brand) return null;
      bar = document.createElement('div');
      bar.id = 'stardustHeaderPlayer';
      bar.innerHTML = '<div class="shp-title"></div><button class="shp-prev" aria-label="Предыдущий трек">⏮</button><button class="shp-play" aria-label="Воспроизведение или пауза">▶</button><button class="shp-next" aria-label="Следующий трек">⏭</button><button class="shp-close" aria-label="Остановить">×</button>';
      brand.insertAdjacentElement('afterend', bar);
    }
    if (audio.parentElement !== bar) bar.appendChild(audio);
    return bar;
  }

  const playerBar = ensureHeaderPlayer();
  if (playerBar) {
    const style = document.createElement('style');
    style.textContent = '#stardustHeaderPlayer{display:none;align-items:center;gap:4px;margin:5px 8px 8px;padding:6px 8px;border:1px solid #9c9bdf28;border-radius:13px;background:#151a33;min-width:0}#stardustHeaderPlayer.show{display:flex}#stardustHeaderPlayer .shp-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--text)}#stardustHeaderPlayer button{flex:0 0 auto;border:0;background:transparent;color:#b7a4ff;font-size:18px;padding:1px 4px;cursor:pointer}#stardustHeaderPlayer .shp-play{font-size:17px;border-radius:8px;background:#252c4b}.musicTrack{grid-template-columns:42px minmax(0,1fr) auto}.musicInlineControls{display:none;grid-column:1/-1;align-items:center;justify-content:center;gap:12px;padding:5px 0 2px}.musicInlineControls button{border:0;background:transparent;color:#b7a4ff;font-size:20px;padding:3px 8px}.musicMenuBox{position:absolute;z-index:30;right:8px;top:calc(100% + 5px);min-width:min(230px,82vw);padding:10px;border:1px solid #ffffff24;border-radius:12px;background:var(--panel,#171c32);box-shadow:0 12px 30px #0008;display:grid;gap:7px}.musicTrack{position:relative}.musicSpeedControl{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4px 10px;font-size:13px;color:var(--text)}.musicSpeedControl input{grid-column:1/-1;width:100%;min-width:0;accent-color:#b7a4ff;touch-action:pan-y}.musicSpeedValue{font-variant-numeric:tabular-nums;color:var(--muted)}.musicMenuBox button{width:100%;text-align:left;border:0;border-radius:8px;background:#ffffff0b;color:var(--text);padding:9px 10px}';
    document.head.appendChild(style);
  }

  async function setTrack(id, autoplay = true) {
    const trackId = String(id);
    let item;
    try { item = await api.musicGet(trackId); }
    catch (error) { toastError('Не удалось открыть аудиофайл:', error); return; }
    // IndexedDB keys from older releases may have a different primitive type.
    // Fall back to the full local list and compare IDs as strings before declaring a track missing.
    if (!item) {
      try { item = (await api.musicItems()).find(candidate => String(candidate?.id) === trackId) || null; }
      catch (error) { toastError('Не удалось прочитать локальную библиотеку:', error); return; }
    }
    if (!item) { notify('Песня не найдена в локальной библиотеке.'); return; }
    if (!item.blob && !item.previewUrl) {
      notify('Аудиофайл не подключён на этом устройстве. Добавь его через «Добавить сигнал».');
      return;
    }
    currentTrack = item;
    activeId = trackId;
    try {
      audio.pause();
      audio.src = api.musicSrc(item);
      audio.playbackRate = Number(window.__stardustPlaybackRate) || 1;
      audio.load();
      if (playerBar) {
        const title = $('.shp-title', playerBar);
        if (title) title.textContent = displayTitle(item) + (artistName(item) ? ' · ' + artistName(item) : '');
        playerBar.classList.add('show');
      }
      updateMediaMetadata(item);
      syncRows();
      syncMediaPlaybackState();
      if (autoplay) {
        await audio.play();
      }
      rememberTrack(item);
    } catch (error) {
      toastError('Не удалось воспроизвести песню:', error);
    }
  }

  async function toggleTrack(id) {
    if (String(activeId) === String(id)) {
      if (audio.paused) audio.play().catch(error => toastError('Не удалось продолжить песню:', error));
      else audio.pause();
      return;
    }
    await setTrack(id, true);
  }

  function rememberTrack(item) {
    try {
      localStorage.setItem('stardust_last_music', JSON.stringify({
        id: item.id, title: item.title || item.name, artist: artistName(item), dismissed: false
      }));
    } catch (error) {}
  }

  function syncMediaPlaybackState() {
    const session = navigator.mediaSession;
    if (!session) return;
    try { session.playbackState = !activeId ? 'none' : audio.paused ? 'paused' : 'playing'; } catch (error) {}
  }

  function updateMediaMetadata(item) {
    const session = navigator.mediaSession;
    if (!session || typeof MediaMetadata !== 'function' || !item) return;
    try {
      const metadata = { title: displayTitle(item), artist: artistName(item) || 'Stardust', album: 'Stardust' };
      const artwork = typeof item.art === 'string' ? item.art.trim() : '';
      if (artwork && (/^https?:/i.test(artwork) || artwork.startsWith('data:image/'))) metadata.artwork = [{ src: artwork }];
      session.metadata = new MediaMetadata(metadata);
    } catch (error) { console.warn('Stardust: media metadata unavailable', error); }
  }

  async function step(delta) {
    if (!queueIds.length) {
      const items = await orderedItems();
      queueIds = items.filter(playable).map(item => String(item.id));
    }
    if (!queueIds.length) return;
    let index = queueIds.indexOf(String(activeId));
    if (index < 0) index = delta > 0 ? -1 : 0;
    const next = queueIds[(index + delta + queueIds.length) % queueIds.length];
    await setTrack(next, true);
  }

  function closePlayer() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    activeId = null;
    currentTrack = null;
    if (playerBar) {
      playerBar.classList.remove('show');
      const title = $('.shp-title', playerBar);
      if (title) title.textContent = '';
    }
    if (navigator.mediaSession) {
      try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch (error) {}
    }
    syncRows();
    syncMediaPlaybackState();
  }

  if (playerBar) {
    $('.shp-prev', playerBar).addEventListener('click', () => step(-1));
    $('.shp-next', playerBar).addEventListener('click', () => step(1));
    $('.shp-play', playerBar).addEventListener('click', () => {
      if (audio.paused) audio.play().catch(error => toastError('Не удалось продолжить воспроизведение:', error));
      else audio.pause();
    });
    $('.shp-close', playerBar).addEventListener('click', closePlayer);
  }
  audio.addEventListener('play', () => { syncRows(); syncMediaPlaybackState(); });
  audio.addEventListener('pause', () => { syncRows(); syncMediaPlaybackState(); });
  audio.addEventListener('ended', () => step(1));
  audio.addEventListener('timeupdate', syncLyricsControls);
  audio.addEventListener('durationchange', syncLyricsControls);
  if (navigator.mediaSession) {
    try { navigator.mediaSession.setActionHandler('play', () => audio.play().catch(() => {})); } catch (error) {}
    try { navigator.mediaSession.setActionHandler('pause', () => audio.pause()); } catch (error) {}
    try { navigator.mediaSession.setActionHandler('previoustrack', () => step(-1)); } catch (error) {}
    try { navigator.mediaSession.setActionHandler('nexttrack', () => step(1)); } catch (error) {}
  }

  async function markDeleted(ids) {
    if (window.__stardustCloudSync?.markMusicDeleted) {
      window.__stardustCloudSync.markMusicDeleted(ids);
      return;
    }
    try {
      const state = JSON.parse(localStorage.getItem('stardust_data_v1') || '{}');
      const existing = Array.isArray(state.deletedMusicIds) ? state.deletedMusicIds : [];
      state.deletedMusicIds = [...new Set(existing.concat(ids).map(String))];
      localStorage.setItem('stardust_data_v1', JSON.stringify(state));
    } catch (error) {
      console.warn('Could not persist music deletion markers locally.', error);
    }
  }

  async function deleteIds(ids) {
    const normalized = [...new Set(ids.map(String))];
    if (!normalized.length) return;
    await markDeleted(normalized);
    const db = await api.dbOpen;
    try {
      await new Promise((resolve, reject) => {
      const stores = db.objectStoreNames.contains('handles') ? ['audio', 'handles'] : ['audio'];
      const tx = db.transaction(stores, 'readwrite');
      normalized.forEach(id => {
        tx.objectStore('audio').delete(id);
        if (stores.includes('handles')) tx.objectStore('handles').delete(id);
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('IndexedDB deletion failed.'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB deletion aborted.'));
      });
    } catch (error) {
      await window.__stardustCloudSync?.allowMusicIds?.(normalized);
      throw error;
    }
    normalized.forEach(id => api.musicRevokeUrl(id));
    try {
      const last = JSON.parse(localStorage.getItem('stardust_last_music') || 'null');
      if (last && normalized.includes(String(last.id))) localStorage.removeItem('stardust_last_music');
    } catch (error) {}
    if (activeId && normalized.includes(activeId)) closePlayer();
    window.__stardustCloudSync?.schedule?.();
  }

  async function clearPlaylist() {
    if (deleteRunning) return;
    deleteRunning = true;
    const button = $('[data-music-action="clear"]', list);
    if (button) button.disabled = true;
    try {
      const all = await api.musicItems();
      const ids = getMusicPlaylistClearIds(all);
      if (!ids.length) { notify('Список песен уже пуст.'); return; }
      if (!window.confirm('Удалить весь список песен (' + ids.length + ') из Stardust? Исходные файлы в папке телефона и записи Focus останутся на месте.')) return;
      await deleteIds(ids);
      shuffleIds = null;
      queueIds = [];
      await renderMusic();
      notify('Список песен очищен. Файлы в папке телефона не удалены.');
    } catch (error) {
      toastError('Не удалось удалить список песен:', error);
    } finally {
      deleteRunning = false;
      const current = $('[data-music-action="clear"]', list);
      if (current) current.disabled = false;
    }
  }

  async function deleteOne(id) {
    if (!window.confirm('Удалить этот трек из Stardust? Исходный файл в телефоне останется на месте.')) return;
    try {
      await deleteIds([id]);
      shuffleIds = null;
      await renderMusic();
      notify('Песня удалена из Stardust.');
    } catch (error) {
      toastError('Не удалось удалить песню:', error);
    }
  }

  async function deduplicate() {
    try {
      const items = (await api.musicItems()).filter(item => item && item.source !== 'focus-loop');
      const seen = new Set();
      const duplicateIds = [];
      for (const item of items) {
        const key = item.relativePath
          ? 'path:' + String(item.relativePath).toLocaleLowerCase()
          : 'meta:' + [item.title || item.name || '', item.artist || '', item.blob?.size || item.fileSize || 0].join('|').toLocaleLowerCase();
        if (seen.has(key)) duplicateIds.push(String(item.id));
        else seen.add(key);
      }
      if (!duplicateIds.length) { notify('Одинаковых файлов не найдено.'); return; }
      if (!window.confirm('Удалить ' + duplicateIds.length + ' копий? По одному экземпляру каждой песни останется.')) return;
      await deleteIds(duplicateIds);
      shuffleIds = null;
      await renderMusic();
      notify('Копии удалены.');
    } catch (error) {
      toastError('Не удалось удалить копии:', error);
    }
  }

  async function importFiles(fileList) {
    if (importRunning) return;
    const files = Array.from(fileList || []);
    if (!files.length) {
      notify('Файлы не выбраны. Попробуй «Добавить сигнал» и выбери несколько MP3 или M4A.');
      return;
    }
    importRunning = true;
    if (addButton) addButton.disabled = true;
    if (folderButton) folderButton.disabled = true;
    try {
      const audioFiles = files.filter(isAudioFile);
      if (!audioFiles.length) {
        notify('В выбранном наборе не найдено MP3, M4A или других поддерживаемых аудиофайлов.');
        return;
      }
      const existing = await api.musicItems();
      const items = prepareLocalMusicItems(audioFiles, existing);
      if (!items.length) {
        notify('Не удалось подготовить аудиофайлы. Проверь названия и формат файлов.');
        return;
      }
      const db = await api.dbOpen;
      let saved = 0;
      let failed = 0;
      const errors = [];
      const batchSize = 10;
      for (let offset = 0; offset < items.length; offset += batchSize) {
        const batch = items.slice(offset, offset + batchSize);
        try {
          await new Promise((resolve, reject) => {
            const tx = db.transaction('audio', 'readwrite');
            const store = tx.objectStore('audio');
            batch.forEach(item => store.put(item));
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed.'));
            tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted.'));
          });
          await window.__stardustCloudSync?.allowMusicIds?.(batch.map(item => String(item.id)));
          saved += batch.length;
        } catch (error) {
          failed += batch.length;
          errors.push(error && (error.name || error.message) || 'ошибка записи');
          console.error('Music import batch failed:', error);
        }
      }
      if (saved) {
        // Ask the browser to protect imported audio from routine storage eviction.
        try { await navigator.storage?.persist?.(); } catch (error) { console.warn('Не удалось закрепить локальное хранилище музыки:', error); }
        window.__stardustCloudSync?.schedule?.();
        shuffleIds = null;
        if (searchInput) searchInput.value = '';
        await renderMusic();
      }
      let message = 'Добавлено в Stardust: ' + saved + ' из ' + audioFiles.length + ' аудиофайлов.';
      if (files.length > audioFiles.length) message += ' Пропущено файлов других типов: ' + (files.length - audioFiles.length) + '.';
      if (failed) message += ' Не удалось сохранить: ' + failed + '. Ошибка: ' + errors[0] + '.';
      else message += ' Аудио хранится только на этом устройстве.';
      notify(message);
    } catch (error) {
      toastError('Импорт не завершился:', error);
    } finally {
      importRunning = false;
      if (addButton) addButton.disabled = false;
      if (folderButton) folderButton.disabled = false;
      filesInput.value = '';
      folderInput.value = '';
    }
  }

  function openFolderPicker() {
    if (!('webkitdirectory' in folderInput)) {
      notify('Этот браузер не умеет выбирать папку целиком. Нажми «Добавить сигнал» и выбери несколько файлов.');
      filesInput.click();
      return;
    }
    folderInput.click();
  }

  function openLyricsModal() {
    if (lyricsModal) return lyricsModal;
    const style = document.createElement('style');
    style.textContent = '#lyricsModal{position:fixed;inset:0;z-index:9999;background:#080b16dd;display:none;align-items:center;justify-content:center;padding:1vh 1vw}#lyricsModal.open{display:flex}#lyricsPanel{width:min(1100px,98vw);height:96vh;height:96dvh;max-height:96vh;max-height:96dvh;min-height:84vh;background:var(--panel,#171c32);border:1px solid #ffffff20;border-radius:18px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px #0009}#lyricsControls{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:8px 10px;border-bottom:1px solid #ffffff18}#lyricsControls button{background:transparent;color:var(--text,#eee);border:0;font-size:20px;padding:4px 8px}#lyricsControls .lyricsTransport{display:flex;align-items:center;gap:8px;min-width:0}#lyricsTrackTitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#lyricsSeek{grid-column:1/-1;display:block;width:100%;min-width:0;height:42px;margin:0;padding:0;accent-color:#b7a4ff;touch-action:pan-y}#lyricsTimes{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);padding:0 12px 6px}#lyricsBody{flex:1 1 auto;min-height:0;overflow-y:auto;padding:14px}#lyricsText{box-sizing:border-box;width:100%;height:100%;min-height:100%;resize:none;border:0;outline:0;background:transparent;color:var(--text,#eee);font:inherit;font-size:16px;line-height:1.75;padding:5px}#lyricsFooter{padding:8px 12px;border-top:1px solid #ffffff18;display:flex;justify-content:space-between;align-items:center;gap:8px}#lyricsFooter button{border:0;border-radius:10px;padding:8px 12px;background:#ffffff12;color:var(--text,#eee)}@media(max-width:600px){#lyricsModal{padding:1vh 1vw}#lyricsPanel{height:96vh;height:96dvh;max-height:96vh;max-height:96dvh;min-height:84vh;width:98vw}#lyricsControls{gap:6px;padding:8px}#lyricsControls button{padding:4px;font-size:18px}#lyricsSeek{height:44px}}';
    document.head.appendChild(style);
    const modal = document.createElement('div');
    modal.id = 'lyricsModal';
    modal.innerHTML = '<div id="lyricsPanel"><div id="lyricsControls"><div class="lyricsTransport"><div id="lyricsTrackTitle"></div><button id="lyricsPrev" aria-label="Предыдущий трек">⏮</button><button id="lyricsPlay" aria-label="Пауза или воспроизведение">▶</button><button id="lyricsNext" aria-label="Следующий трек">⏭</button><button id="lyricsCloseTop" aria-label="Закрыть">×</button></div><input id="lyricsSeek" type="range" min="0" max="1000" value="0"></div><div id="lyricsTimes"><span id="lyricsNow">0:00</span><span id="lyricsTotal">0:00</span></div><div id="lyricsBody"><textarea id="lyricsText" placeholder="Вставь сюда текст песни. Он сохранится для этого трека автоматически…"></textarea></div><div id="lyricsFooter"><button id="lyricsSearch">Найти текст в интернете</button><span style="font-size:12px;color:var(--muted)">Текст сохраняется и синхронизируется</span><button id="lyricsClose">Закрыть</button></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', event => { if (event.target === modal) closeLyrics(); });
    const $l = id => $('#' + id, modal);
    $('#lyricsPrev', modal).addEventListener('click', () => switchLyricsTrack(-1));
    $('#lyricsNext', modal).addEventListener('click', () => switchLyricsTrack(1));
    $('#lyricsPlay', modal).addEventListener('click', () => {
      if (audio.paused) audio.play().catch(error => toastError('Не удалось продолжить песню:', error));
      else audio.pause();
    });
    $('#lyricsSeek', modal).addEventListener('input', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) audio.currentTime = audio.duration * Number($l('lyricsSeek').value) / 1000;
      syncLyricsControls();
    });
    $('#lyricsText', modal).addEventListener('input', () => {
      clearTimeout(lyricsSaveTimer);
      lyricsSaveTimer = setTimeout(saveLyrics, 600);
    });
    $('#lyricsText', modal).addEventListener('blur', saveLyrics);
    $('#lyricsSearch', modal).addEventListener('click', async () => {
      const items = await api.musicItems();
      const item = items.find(track => String(track.id) === String(lyricsId));
      const query = encodeURIComponent(((item?.title || item?.name || '') + ' ' + (item?.artist || '') + ' lyrics').trim());
      window.open('https://www.google.com/search?q=' + query, '_blank', 'noopener');
    });
    $('#lyricsClose', modal).addEventListener('click', closeLyrics);
    $('#lyricsCloseTop', modal).addEventListener('click', closeLyrics);
    lyricsModal = modal;
    return modal;
  }

  function formatTime(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
  }

  function syncLyricsControls() {
    if (!lyricsModal || !lyricsModal.classList.contains('open')) return;
    const $l = id => $('#' + id, lyricsModal);
    const title = $('#lyricsTrackTitle', lyricsModal);
    if (title) title.textContent = lyricsTitle || (currentTrack ? displayTitle(currentTrack) : 'Текст песни');
    const play = $l('lyricsPlay');
    if (play) play.textContent = audio.paused ? '▶' : 'Ⅱ';
    const seek = $l('lyricsSeek');
    if (seek) seek.value = Number.isFinite(audio.duration) && audio.duration > 0 ? String(Math.round(audio.currentTime / audio.duration * 1000)) : '0';
    const now = $l('lyricsNow'), total = $l('lyricsTotal');
    if (now) now.textContent = formatTime(audio.currentTime);
    if (total) total.textContent = formatTime(audio.duration);
  }

  async function saveLyrics() {
    const id = lyricsId;
    if (!id || !lyricsModal) return;
    clearTimeout(lyricsSaveTimer);
    const text = $('#lyricsText', lyricsModal).value;
    try {
      const items = await api.musicItems();
      const item = items.find(track => String(track.id) === String(id));
      if (!item) return;
      const updated = { ...item, lyrics: text, lyricsUpdatedAt: Date.now() };
      await api.musicStore(updated);
      try { localStorage.setItem('stardustLyrics_' + id, text); } catch (error) {}
    } catch (error) {
      toastError('Не удалось сохранить текст песни:', error);
    }
  }

  async function openLyrics(id) {
    const items = await api.musicItems();
    const item = items.find(track => String(track.id) === String(id));
    if (!item) { notify('Не удалось найти эту песню.'); return; }
    const modal = openLyricsModal();
    lyricsId = String(id);
    lyricsTitle = displayTitle(item);
    if (playable(item) && String(activeId) !== String(id)) await setTrack(id, false);
    $('#lyricsText', modal).value = item.lyrics ?? localStorage.getItem('stardustLyrics_' + id) ?? '';
    $('#lyricsText', modal).scrollTop = 0;
    modal.classList.add('open');
    syncLyricsControls();
  }

  async function switchLyricsTrack(delta) {
    await saveLyrics();
    if (!queueIds.length) {
      const items = await orderedItems();
      queueIds = items.filter(playable).map(item => String(item.id));
    }
    if (!queueIds.length) return;
    let index = queueIds.indexOf(String(lyricsId));
    if (index < 0) index = 0;
    const id = queueIds[(index + delta + queueIds.length) % queueIds.length];
    await setTrack(id, true);
    const items = await api.musicItems();
    const item = items.find(track => String(track.id) === id);
    lyricsId = id;
    lyricsTitle = item ? displayTitle(item) : 'Текст песни';
    if (lyricsModal) {
      $('#lyricsText', lyricsModal).value = item?.lyrics ?? localStorage.getItem('stardustLyrics_' + id) ?? '';
      $('#lyricsText', lyricsModal).scrollTop = 0;
    }
    syncLyricsControls();
  }

  function closeLyrics() {
    saveLyrics();
    if (lyricsModal) lyricsModal.classList.remove('open');
    lyricsId = null;
    lyricsTitle = '';
  }

  list.addEventListener('input', event => {
    const slider = event.target.closest('[data-speed-slider]');
    if (!slider || !list.contains(slider)) return;
    const rate = Number(slider.value) || 1;
    window.__stardustPlaybackRate = rate;
    audio.playbackRate = rate;
    const output = slider.parentElement.querySelector('.musicSpeedValue');
    if (output) output.textContent = rate.toLocaleString('ru-RU') + '×';
  });

  document.addEventListener('pointerdown', event => {
    if (event.target.closest('.musicMenuBox, .musicDots')) return;
    closeOpenMenu();
  });

  list.addEventListener('click', async event => {
    const target = event.target.closest('[data-music-action]');
    if (!target || !list.contains(target)) return;
    const action = target.dataset.musicAction;
    const id = target.dataset.trackId || target.closest('[data-mtrack]')?.dataset.mtrack;
    if (action === 'clear') { await clearPlaylist(); return; }
    if (action === 'play' && id) { await toggleTrack(id); return; }
    if (action === 'previous') { await step(-1); return; }
    if (action === 'next') { await step(1); return; }
    if (action === 'menu' && id) { buildMenu(target.closest('.musicTrack'), id); return; }
    if (action === 'speed') {
      window.__stardustPlaybackRate = Number(target.dataset.speed) || 1;
      audio.playbackRate = window.__stardustPlaybackRate;
      notify('Скорость воспроизведения: ' + (audio.playbackRate.toLocaleString('ru-RU')) + '×');
      target.closest('.musicMenuBox')?.remove();
      return;
    }
    if (action === 'lyrics' && id) { target.closest('.musicMenuBox')?.remove(); await openLyrics(id); return; }
    if (action === 'delete' && id) { target.closest('.musicMenuBox')?.remove(); await deleteOne(id); }
  });

  addButton?.addEventListener('click', () => filesInput.click());
  folderButton?.addEventListener('click', openFolderPicker);
  filesInput.addEventListener('change', () => importFiles(filesInput.files));
  folderInput.addEventListener('change', () => importFiles(folderInput.files));
  filesInput.addEventListener('cancel', () => notify('Выбор файлов отменён.'));
  folderInput.addEventListener('cancel', () => notify('Выбор папки отменён.'));
  searchInput?.addEventListener('input', () => renderMusic());
  sortSelect?.addEventListener('change', () => { shuffleIds = null; renderMusic(); });
  shuffleButton?.addEventListener('click', async () => {
    const items = (await api.musicItems()).filter(item => item && item.source !== 'focus-loop' && playable(item));
    if (!items.length) { notify('Пока нет песен, которые можно перемешать.'); return; }
    const ids = items.map(item => String(item.id));
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    shuffleIds = ids;
    await renderMusic();
  });
  dedupeButton?.addEventListener('click', deduplicate);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && lyricsModal?.classList.contains('open')) closeLyrics();
  });

  window.renderMusic = renderMusic;
  window.playMusicTrack = toggleTrack;
  window.loadMusicTrack = id => setTrack(id, false);
  window.openStardustLyrics = openLyrics;
  window.__stardustMusicAudio = audio;
  window.__stardustMusicTab = {
    render: renderMusic,
    importFiles,
    clear: clearPlaylist,
    deleteTrack: deleteOne,
    getActiveTrackId: () => activeId
  };

  const originalShowPage = window.showPage;
  if (typeof originalShowPage === 'function' && !originalShowPage.__musicTabWrapped) {
    const wrapped = function (id) {
      const result = originalShowPage.apply(this, arguments);
      if (id === 'music') renderMusic();
      return result;
    };
    wrapped.__musicTabWrapped = true;
    window.showPage = wrapped;
  }

  renderMusic();
}
