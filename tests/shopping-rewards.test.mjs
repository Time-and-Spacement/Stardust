import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('shopping rewards use one linear 10-rubles-per-point rate', () => {
  assert.match(html, /function pointsForPrice\(p\)\s*\{[^}]*Math\.ceil\([^}]*\/\s*10/s);
  assert.doesNotMatch(html, /function pointsForPrice\(p\)\s*\{[^}]*p<=100/);
});

test('statistics expose lifetime earned points separately from current balance', () => {
  assert.match(html, /id="allTimePoints"/);
  assert.match(html, /function totalEarnedPoints\(/);
  assert.match(html, /wish-refund:/);
});

test('shopping supports marketplace selection and stores purchased items for cancellation', () => {
  assert.match(html, /id="wishMarketplace"/);
  assert.match(html, /data-cancel-purchase/);
  assert.match(html, /purchasedWishes/);
  assert.match(html, /wish-purchase:/);
});

test('purchased item cancellation restores points and returns the wish to the active list', () => {
  assert.match(html, /wish-refund:/);
  assert.match(html, /Отменить покупку/);
  assert.match(html, /Покупка отменена/);
});

test('price conversion gives the same rate at different price points', () => {
  const source = html.match(/function pointsForPrice\(p\)\{[^}]+\}/)?.[0];
  const pointsForPrice = runInNewContext('(' + source + ')');
  assert.equal(pointsForPrice(700), 70);
  assert.equal(pointsForPrice(2500), 250);
  assert.equal(pointsForPrice(100), 10);
  assert.equal(pointsForPrice(701), 71);
});

test('lifetime total includes earned points but excludes purchase refunds', () => {
  const source = html.match(/function totalEarnedPoints\(\)\{[^\r\n]*\}/)?.[0];
  const totalEarnedPoints = runInNewContext('(' + source + ')', {
    data: { pointsBase: 10, pointEvents: [
      { id: 'task-active:one', delta: 7 },
      { id: 'wish-purchase:one', delta: -5 },
      { id: 'wish-refund:one', delta: 5 }
    ] }
  });
  assert.equal(totalEarnedPoints(), 17);
});

test('lifetime total removes merged baseline reconciliation from the earned baseline', () => {
  const source = html.match(/function totalEarnedPoints\\(\\)\\{[^\\r\\n]*\\}/)?.[0];
  const totalEarnedPoints = runInNewContext('(' + source + ')', {
    data: { pointsBase: 89, pointEvents: [
      { id: 'pe_baseline_adjust_0_to_89', delta: -89 },
      { id: 'task-active:earned-70', delta: 70 },
      { id: 'wish-purchase:spent-70', delta: -70 },
      { id: 'wish-refund:cancelled-purchase', delta: 70 },
      { id: 'task-active:earned-1', delta: 1 }
    ] }
  });
  assert.equal(totalEarnedPoints(), 71);
});

test('lifetime total falls back to the legacy balance before ledger migration', () => {
  const source = html.match(/function totalEarnedPoints\(\)\{[^\r\n]*\}/)?.[0];
  const totalEarnedPoints = runInNewContext('(' + source + ')', { data: { points: 43 } });
  assert.equal(totalEarnedPoints(), 43);
});

test('purchased item history can switch to a compact icon view', () => {
  assert.match(html, /id="togglePurchasedCompact"/);
  assert.match(html, /function wirePurchasedCompactToggle\(/);
  assert.match(html, /purchasedWishList\.compact/);
});

test('wishlist uses a small image picker button instead of a pasted image URL', () => {
  assert.match(html, /id="wishImageButton"[^>]*>Добавить изображение</);
  assert.match(html, /id="wishImageFile"[^>]*type="file"[^>]*accept="image\/\*"/);
  assert.match(html, /id="wishImagePreview"/);
  assert.doesNotMatch(html, /Ссылка на картинку/);
  assert.doesNotMatch(html, /Автоматическое заполнение фотографии, описания и цены пока не подключено/);
});

test('wishlist image upload compresses the selected file and persists it with the wish', () => {
  assert.match(html, /function readWishImage\(/);
  assert.match(html, /readAsDataURL\(file\)/);
  assert.match(html, /toDataURL\('image\/jpeg'/);
  assert.match(html, /const max=600/);
  assert.match(html, /compressed\.length>180000/);
  assert.match(html, /image:.*wishImageData/s);
  assert.match(html, /wishImageFile.*change/s);
});
