import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
