import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOG_THOUGHT_CATEGORY,
  getVisibleThoughtCategories,
  sortThoughtCategories,
  pruneEmptyThoughtCategories
} from '../thought-category-policy.mjs';

test('only categories containing thoughts are shown, while the dedicated blog remains available', () => {
  const thoughts = [
    { collection: 'Цитаты', text: 'one' },
    { collection: 'Мои заметки', text: 'two' },
    { collection: 'Мой блог — специальная', text: 'post' }
  ];
  assert.deepEqual(
    getVisibleThoughtCategories(thoughts, ['Пустая', 'Мои заметки']),
    ['Цитаты', 'Мои заметки', BLOG_THOUGHT_CATEGORY]
  );
});

test('saved category order is applied and unranked categories retain their relative order', () => {
  assert.deepEqual(
    sortThoughtCategories(['Цитаты', 'Мысли', 'Слова'], { 'Слова': 0, 'Цитаты': 1 }),
    ['Слова', 'Цитаты', 'Мысли']
  );
});

test('empty custom categories and their stale order entries are pruned without touching populated categories', () => {
  const result = pruneEmptyThoughtCategories(
    [{ collection: 'Мысли' }, { collection: 'Новая категория' }],
    ['Новая категория', 'Пустая'],
    { 'Мысли': 0, 'Новая категория': 1, 'Пустая': 2, 'Мой блог': 3 }
  );
  assert.deepEqual(result.customTypes, ['Новая категория']);
  assert.deepEqual(result.order, { 'Мысли': 0, 'Новая категория': 1, 'Мой блог': 3 });
});

test('unknown legacy categories with existing thoughts remain visible', () => {
  assert.deepEqual(
    getVisibleThoughtCategories([{ collection: 'Старая категория' }], []),
    ['Старая категория', BLOG_THOUGHT_CATEGORY]
  );
});
