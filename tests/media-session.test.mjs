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
  assert.ok(serviceWorker.includes('stardust-pwa-v93'));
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

test('provides all 70 unique cosmic and forest mood illustration symbols', () => {
  const ids = [...moodSprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  const emotionSlugs = ['joy','calm','warmth','inspiration','gratitude','sadness','anxiety','irritation','stress','confusion','tiredness','emptiness','curiosity','confidence','support','relief','loneliness'];
  const expected = [
    ...emotionSlugs.flatMap(slug => ['cosmic','nature'].map(world => `emotion-${slug}-${world}`)),
    ...['mood','body','mental'].flatMap(type => [1,2,3,4,5].flatMap(level => ['cosmic','nature'].map(world => `scale-${type}-${level}-${world}`))),
    ...['tiredness','sick','recovering'].flatMap(state => ['cosmic','nature'].map(world => `state-${state}-${world}`)),
  ];
  assert.match(moodSprite, /viewBox="0 0 72 72"/, 'sprite must expose a valid illustration viewport');
  assert.equal(ids.length, 70, 'sprite must contain all 70 emotion, scale and state symbols');
  assert.equal(new Set(ids).size, 70, 'symbol IDs must be unique');
  assert.deepEqual([...ids].sort(), expected.sort());
});

test('embeds the same illustration symbols in the page and references them locally', () => {
  const start = html.indexOf('<svg id="moodIllustrationSprite"');
  const end = html.indexOf('</svg>', start) + 6;
  const embedded = html.slice(start, end);
  const embeddedIds = [...embedded.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  const sourceIds = [...moodSprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  assert.ok(start >= 0 && end > start, 'inline sprite must exist in the document body');
  assert.deepEqual(embeddedIds, sourceIds, 'embedded sprite must match the maintained source sprite');
  assert.ok(moodTracker.includes('href="#'), 'illustrations must reference in-page symbols');
  assert.ok(!moodTracker.includes('assets/mood-illustrations.svg#'), 'rendering must not request an external sprite');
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
  assert.ok(moodTracker.includes('href="#'), 'illustrations must reference in-page symbols');
  assert.ok(html.includes('id="moodIllustrationSprite"'), 'all mood symbols must be embedded in the page');
  assert.ok(!moodTracker.includes('assets/mood-illustrations.svg#'), 'icons must not depend on a separately loaded SVG file');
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
  assert.ok(serviceWorker.includes('stardust-pwa-v90'));
});


test('renders all active and legacy emotions as pastel round-face illustrations in both themes', () => {
  const symbols = moodSprite.split('<symbol ').slice(1).map(block => block.split('</symbol>')[0]);
  const emotionSymbols = symbols.filter(symbol => /^id="emotion-/.test(symbol));
  assert.equal(symbols.length, 70, 'all emotion, state and scale icons must remain available');
  assert.equal(emotionSymbols.length, 34, '17 current and legacy emotion labels must have cosmic and forest variants');
  for (const symbol of emotionSymbols) {
    const attributes = symbol.slice(0, symbol.indexOf('>'));
    const artwork = symbol.slice(symbol.indexOf('>') + 1);
    const iconId = attributes.match(/id="([^"]+)"/)?.[1] || '';
    assert.match(attributes, /data-character="emotion-face"/, iconId + ' must use the new round-face style');
    assert.match(artwork, /<circle class="face"/, iconId + ' must have a pastel circular face');
    assert.equal((artwork.match(/class="eye"/g) || []).length, 2, iconId + ' must have two eyes');
    assert.match(artwork, /class="mouth"/, iconId + ' must have an expression-specific mouth');
    assert.match(artwork, /class="cheek"/, iconId + ' must include soft cheek details');
    assert.doesNotMatch(artwork, /class="freckle"/, iconId + ' must avoid scattered decorative dots');
    assert.ok(!artwork.includes('class="body"'), iconId + ' must not retain the old mascot body silhouette');
  }
  const remainingMascots = symbols.filter(symbol => !/^id="emotion-/.test(symbol));
  assert.equal(remainingMascots.length, 36, 'all wellbeing scale and state illustrations must remain intact');
  for (const symbol of remainingMascots) {
    const attributes = symbol.slice(0, symbol.indexOf('>'));
    const artwork = symbol.slice(symbol.indexOf('>') + 1);
    const iconId = attributes.match(/id="([^"]+)"/)?.[1] || '';
    const expectedCharacter = iconId.endsWith('-cosmic') ? 'alien' : 'forest-animal';
    assert.ok(attributes.includes('data-character="' + expectedCharacter + '"'), iconId + ' must retain its existing theme character');
    assert.match(artwork, /class="body"/, iconId + ' must retain its body silhouette');
    assert.match(artwork, /class="face"/, iconId + ' must retain its face');
    assert.match(artwork, /class="eye"/, iconId + ' must retain its eyes');
  }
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
    kind: 'M30 44 Q36 48 42 44',
  };
  assert.equal(symbols.length, 70);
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
  assert.equal(forest.length, 18);
  const pairedEars = forest.filter(symbol => symbol.includes("Z M") && symbol.includes('fill="var(--mood-primary,#9bba80)" stroke="'));
  assert.equal(pairedEars.length, 18, 'all remaining forest scale and state mascots must have paired ears matching the forest palette');
});

 
test('uses the round-face emotion style in both cosmic and forest themes', () => {
  for (const slug of ['joy','calm','warmth','inspiration','gratitude','sadness','anxiety','irritation','stress','confusion','tiredness','emptiness','curiosity','confidence','support','relief','loneliness']) {
    for (const world of ['cosmic','nature']) {
      const id = 'emotion-' + slug + '-' + world;
      const symbol = moodSprite.split('<symbol id="' + id + '"')[1]?.split('</symbol>')[0] || '';
      assert.ok(symbol, id + ' must exist');
      assert.ok(symbol.startsWith(' viewBox="0 0 72 72" data-character="emotion-face"'), id + ' must use the round-face character style');
      assert.match(symbol, /<circle class="face"/, id + ' must have a round face');
      assert.doesNotMatch(symbol, /class="ear|other-hand|class="body"/, id + ' must not retain animal or alien body parts');
    }
  }
});

test('saves and restores selected states without changing legacy mood entries', () => {
  assert.match(moodTracker, /states:\[\.\.\.stateChoices\.querySelectorAll/);
  assert.match(moodTracker, /entry\?\.states\?\.includes/);
  assert.match(moodTracker, /legacyEmotionIcons/);
  assert.match(moodTracker, /stateIcon\(label,28\)/);
});

test('renders emotion, state, and scale illustrations as full-body mascots with distinct poses', () => {
  const rendererStart = moodTracker.indexOf('const faceSvg=');
  const rendererEnd = moodTracker.indexOf('const illustration=', rendererStart);
  const renderer = moodTracker.slice(rendererStart, rendererEnd);
  assert.ok(renderer.includes('class="mascot-body"'), 'mascot torso must be present');
  assert.ok(renderer.includes('class="mascot-arm"'), 'mascot arms must be present');
  assert.ok(renderer.includes('class="mascot-leg"'), 'mascot legs must be present');
  const poseNames = [
    'joy','calm','warmth','inspiration','gratitude','sadness','anxiety','irritation',
    'stress','confusion','emptiness','curiosity','confidence','relief','loneliness',
    'tiredness','support','sick','recovering'
  ];
  for (const pose of poseNames) {
    assert.ok(renderer.includes(pose + ':'), 'missing distinct mascot pose: ' + pose);
  }
  assert.ok(renderer.includes('mascotPoses['), 'renderer must select a pose for each illustration');
});
