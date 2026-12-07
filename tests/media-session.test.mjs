import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, serviceWorker] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../sw.js', import.meta.url), 'utf8'),
]);
const start = html.indexOf('// Unified music playback: one persistent audio instance shared by header and playlist rows.');
assert.notEqual(start, -1, 'unified music player block exists');
const end = html.indexOf('</script>', start);
assert.notEqual(end, -1, 'unified music player script closes');
const player = html.slice(start, end);

test('registers Android play, pause, previous, and next actions', () => {
  for (const action of ['play', 'pause', 'previoustrack', 'nexttrack']) {
    assert.ok(player.includes("setActionHandler('" + action + "'"), 'missing action handler: ' + action);
  }
});

test('publishes the selected track metadata', () => {
  assert.ok(player.includes('new MediaMetadata('));
  assert.ok(player.includes('updateMediaMetadata(x)'));
  assert.ok(player.includes('navigator.mediaSession'));
});

test('keeps system playback state synchronized and clears it on close', () => {
  assert.ok(player.includes('playbackState='));
  assert.ok(player.includes('audio.onplay'));
  assert.ok(player.includes('audio.onpause'));
  assert.ok(player.includes('mediaSession.metadata=null'));
});

test('bumps the PWA cache so installed copies refresh the player code', () => {
  assert.ok(serviceWorker.includes('stardust-pwa-v88'));
});

test('keeps one audio element and valid inline JavaScript', () => {
  assert.equal(player.split("createElement('audio')").length - 1, 1);
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]).filter(source => source.trim());
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(() => new Function(source), 'inline script ' + (index + 1) + ' must parse');
  }
});


const moodSprite = await readFile(new URL('../assets/mood-illustrations.svg', import.meta.url), 'utf8').catch(() => '');
const moodStart = html.indexOf('// Daily wellbeing check-in integrated into Home and combined activity statistics.');
const moodEnd = html.indexOf('</script>', moodStart);
const moodTracker = html.slice(moodStart, moodEnd);

test('provides all 60 unique cosmic and forest mood illustration symbols', () => {
  const ids = [...moodSprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  const emotionSlugs = ['joy','calm','warmth','inspiration','gratitude','sadness','anxiety','irritation','stress','confusion','tiredness','emptiness','curiosity','confidence','support','relief','loneliness'];
  const expected = [
    ...emotionSlugs.flatMap(slug => ['cosmic','nature'].map(world => `emotion-${slug}-${world}`)),
    ...['mood','body','mental'].flatMap(type => [1,2,3,4,5].flatMap(level => ['cosmic','nature'].map(world => `scale-${type}-${level}-${world}`))),
    ...['tiredness','sick','recovering'].flatMap(state => ['cosmic','nature'].map(world => `state-${state}-${world}`)),
  ];
  assert.match(moodSprite, /viewBox="0 0 72 72"/, 'sprite must expose a valid illustration viewport');
  assert.equal(ids.length, 70, 'sprite must contain the 60 existing symbols plus 10 new emotion and state symbols');
  assert.equal(new Set(ids).size, 70, 'symbol IDs must be unique');
  assert.deepEqual([...ids].sort(), expected.sort());
});

test('preserves the original emotion labels and scale semantics', () => {
  for (const label of ['Радость','Спокойствие','Тепло','Воодушевление','Благодарность','Грусть','Тревога','Раздражение','Стресс','Растерянность','Пустота','Любопытство','Уверенность','Облегчение','Одиночество']) {
    assert.ok(moodTracker.includes(label), 'missing emotion label: ' + label);
  }
  for (const field of ['mood','body','mental','note','emotions','states','date']) {
    assert.ok(moodTracker.includes(field), 'missing stored field: ' + field);
  }
  for (const level of ['Очень тяжело','Тяжеловато','Нейтрально','Хорошо','Отлично','Совсем без сил','Усталость','Обычно','Очень бодро','Тяжёлое','Неустойчивое','Среднее','Хорошее','Отличное']) {
    assert.ok(moodTracker.includes(level), 'missing scale label: ' + level);
  }
});

test('renders mood illustrations instead of emoji in check-in, history and mood charts', () => {
  assert.ok(moodTracker.includes('mood-illustrations.svg'));
  assert.ok(moodTracker.includes('moodStateChoices'), 'state selector must be present');
  assert.ok(moodTracker.includes("slug:'sick'"), 'illness must have a dedicated illustration');
  assert.ok(moodTracker.includes('legacyEmotionIcons'), 'old emotion labels must remain renderable in history');
  assert.ok(moodTracker.includes('aria-hidden="true"'));
  assert.ok(moodTracker.includes('new MutationObserver(refreshMoodIllustrations)'), 'theme changes must refresh artwork');
  assert.ok(!moodTracker.includes('<select id="moodLevel"'), 'scale controls must use illustrated choices');
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(moodTracker), 'mood tracker script must not contain emoji glyphs');
  assert.ok(!html.includes('☾ Эмоциональное состояние'), 'mood chart heading must not use a moon glyph');
});

test('pre-caches the illustration sprite for installed PWA copies', () => {
  assert.ok(serviceWorker.includes('./assets/mood-illustrations.svg'));
  assert.ok(serviceWorker.includes('stardust-pwa-v85'));
});


test('uses fully drawn mascot icons rather than abstract face marks', () => {
  const symbols = moodSprite.split('<symbol ').slice(1).map(block => block.split('</symbol>')[0]);
  assert.equal(symbols.length, 70, 'all emotion, state and scale icons must remain available');
  for (const [index, symbol] of symbols.entries()) {
    const splitAt = symbol.indexOf('>');
    const attributes = symbol.slice(0, splitAt);
    const artwork = symbol.slice(splitAt + 1);
    assert.match(attributes, /data-character="(alien|forest-animal)"/, 'icon ' + (index + 1) + ' must identify a recognizable character');
    const iconId = attributes.match(/id="([^"]+)"/)?.[1] || '';
    const expectedCharacter = iconId.endsWith('-cosmic') ? 'alien' : 'forest-animal';
    assert.ok(attributes.includes('data-character="' + expectedCharacter + '"'), 'icon ' + iconId + ' must match its theme');
    assert.match(artwork, /class="body"/, 'icon ' + (index + 1) + ' must have a defined body silhouette');
    assert.match(artwork, /class="face"/, 'icon ' + (index + 1) + ' must have a defined face');
    assert.match(artwork, /class="eye"/, 'icon ' + (index + 1) + ' must have visible eyes');
    assert.ok((artwork.match(/<path\b/g) || []).length >= 5, 'icon ' + (index + 1) + ' must have enough detail to read as an illustrated mascot');
  }
  assert.ok(moodSprite.includes('class="warmth-tea"'), 'warmth icons must include a recognisable tea cup');
  assert.ok(moodSprite.includes('class="support-hug"'), 'support icons must show two mascots embracing');
  assert.ok(moodSprite.includes('class="mouth-secondary"'), 'both embracing mascots must have visible expressions');
});


test('gives every mascot exactly one expression-specific mouth', () => {
  const symbols = moodSprite.split('<symbol ').slice(1).map(block => block.split('</symbol>')[0]);
  const mouths = {
    happy: 'M30 42 Q36 47 42 42 Q41 47 36 47 Q31 47 30 42Z',
    calm: 'M31 45 Q36 46 41 45',
    warm: 'M30 44 Q36 48 42 44',
    bright: 'M28 41 Q36 47 44 41 Q43 47 36 47 Q29 47 28 41Z',
    grateful: 'M30 44 Q36 49 42 44',
    sad: 'M29 49 Q36 41 43 49',
    worried: 'M30 48 Q36 43 42 48',
    annoyed: 'M30 46 L42 46',
    stressed: 'M30 46 Q36 44 42 46',
    confused: 'M30 45 Q34 42 37 46 Q40 49 43 45',
    sleepy: 'M31 46 Q36 48 41 46',
    quiet: 'M33 46 L39 46',
    curious: 'M33 44 Q36 41 39 44 Q39 48 36 48 Q33 48 33 44Z',
    proud: 'M29 43 Q36 50 43 43',
    kind: 'M30 44 Q36 49 42 44',
  };
  assert.equal(symbols.length, 60);
  for (const symbol of symbols) {
    const id = symbol.match(/id="([^"]+)"/)?.[1] || '';
    const expression = symbol.match(/data-expression="([^"]+)"/)?.[1] || '';
    const mouthMatches = [...symbol.matchAll(/<path class="mouth" d="([^"]+)"/g)];
    assert.equal(mouthMatches.length, 1, id + ' must contain exactly one mouth');
    assert.equal(mouthMatches[0][1], mouths[expression], id + ' mouth must match its expression');
    assert.ok(!symbol.includes('M29 39 Q36 45 43 39 Q42 49 36 49 Q30 49 29 39Z'), id + ' must not contain the permanent smiling mouth');
  }
});


test('colours paired forest mascot ears to the character body', () => {
  const symbols = moodSprite.split('<symbol ').slice(1).map(block => block.split('</symbol>')[0]);
  const forest = symbols.filter(symbol => symbol.includes('data-character="forest-animal"'));
  assert.equal(forest.length, 35);
  const pairedEars = forest.filter(symbol => symbol.includes("Z M") && symbol.includes('fill="var(--mood-primary,#9bba80)" stroke="'));
  assert.equal(pairedEars.length, 33, 'all forest mascots except the two-character support icon and orange mascot must have paired ears matching the forest palette');
});

 
test('keeps forest emotion mascots free of detached neighbour hands', () => {
  const joy = moodSprite.split('<symbol id="emotion-joy-nature"')[1]?.split('</symbol>')[0] || '';
  const inspiration = moodSprite.split('<symbol id="emotion-inspiration-nature"')[1]?.split('</symbol>')[0] || '';
  assert.ok(!joy.includes('other-hand'), 'joy icon must not have a floating hand');
  assert.ok(!inspiration.includes('other-hand'), 'inspiration icon must not have a floating hand');
  assert.match(joy, /Q8 8 24 13/, 'joy mascot must have its ears');
  assert.match(inspiration, /Q8 8 24 13/, 'inspiration mascot must have its ears');
});

test('saves and restores selected states without changing legacy mood entries', () => {
  assert.match(moodTracker, /states:\[\.\.\.stateChoices\.querySelectorAll/);
  assert.match(moodTracker, /entry\?\.states\?\.includes/);
  assert.match(moodTracker, /legacyEmotionIcons/);
  assert.match(moodTracker, /stateIcon\(label,28\)/);
});
