import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPeriodRange,
  aggregateCompletedTaskCategories,
  aggregateFocusCategories,
  formatPeriodLabel,
  calculateLifetimeEarnedPoints
} from '../stats-analytics.mjs';

test('all-time task distribution counts completed tasks only and preserves uncategorised tasks', () => {
  const result = aggregateCompletedTaskCategories({
    '2026-12-01': [
      { done: true, category: 'Учёба' },
      { done: true, category: 'Учёба' },
      { done: true, category: '' },
      { done: false, category: 'Отдых' }
    ]
  });
  assert.deepEqual(result, [
    { name: 'Учёба', count: 2 },
    { name: 'Без категории', count: 1 }
  ]);
});

test('task distribution respects inclusive period start and exclusive end', () => {
  const result = aggregateCompletedTaskCategories({
    '2026-11-30': [{ done: true, category: 'До' }],
    '2026-12-01': [{ done: true, category: 'Внутри' }],
    '2026-12-08': [{ done: true, category: 'После' }]
  }, { start: '2026-12-01', end: '2026-12-08' });
  assert.deepEqual(result, [{ name: 'Внутри', count: 1 }]);
});

test('focus analytics groups parent and subcategory and totals actual duration', () => {
  const result = aggregateFocusCategories([
    { date: '2026-12-01', activity: 'Учёба: математика', seconds: 3600 },
    { date: '2026-12-02', activity: 'Учёба: английский', seconds: 1800 },
    { date: '2026-12-02', activity: 'Чтение', seconds: 900 },
    { date: '2026-12-02', activity: 'Учёба: математика', seconds: 0 }
  ]);
  assert.deepEqual(result, [
    { name: 'Учёба', seconds: 5400, subcategories: [{ name: 'математика', seconds: 3600 }, { name: 'английский', seconds: 1800 }] },
    { name: 'Чтение', seconds: 900, subcategories: [] }
  ]);
});

test('focus analytics filters period and ignores invalid or negative durations', () => {
  const result = aggregateFocusCategories([
    { date: '2026-12-01', activity: 'Учёба: математика', seconds: 120 },
    { date: '2026-12-08', activity: 'Учёба: физика', seconds: 300 },
    { date: '2026-12-02', activity: 'Отдых', seconds: -30 },
    { date: '2026-12-02', activity: 'Чтение', seconds: 'oops' }
  ], { start: '2026-12-01', end: '2026-12-08' });
  assert.deepEqual(result, [
    { name: 'Учёба', seconds: 120, subcategories: [{ name: 'математика', seconds: 120 }] }
  ]);
});

test('weekly and monthly ranges use Monday weeks and exclusive end dates', () => {
  assert.deepEqual(getPeriodRange('week', 0, new Date(2026, 11, 9)), {
    start: '2026-12-07', end: '2026-12-14'
  });
  assert.deepEqual(getPeriodRange('month', -1, new Date(2026, 11, 9)), {
    start: '2026-11-01', end: '2026-12-01'
  });
  assert.deepEqual(getPeriodRange('all', 0, new Date(2026, 11, 9)), null);
});

test('period labels are clear for all-time, weekly and monthly views', () => {
  assert.equal(formatPeriodLabel('all', 0, new Date(2026, 11, 9)), 'Всё время');
  assert.equal(formatPeriodLabel('week', 0, new Date(2026, 11, 9)), '7–13 декабря 2026');
  assert.equal(formatPeriodLabel('month', -1, new Date(2026, 11, 9)), 'Ноябрь 2026');
  assert.equal(formatPeriodLabel('week', 0, new Date(2027, 0, 1)), '28 декабря 2026 – 3 января 2027');
});

test('lifetime earned total includes baseline reconciliation but excludes spending and refunds', () => {
  assert.equal(calculateLifetimeEarnedPoints(89, [
    { id: 'task-award:first', delta: 70 },
    { id: 'wish-purchase:item', delta: -70 },
    { id: 'task-award:second', delta: 1 },
    { id: 'pe_baseline_adjust_0_to_89', delta: -89 },
    { id: 'wish-refund:cancelled', delta: 70 }
  ]), 71);
});

test('lifetime earned total applies test adjustments to the starting balance, but excludes them as earnings', () => {
  assert.equal(calculateLifetimeEarnedPoints(39, [
    { id: 'pe_manual_adjustment_39_to_23_20261203', delta: -16 },
    { id: 'pe_test_adjustment', delta: -12 },
    { id: 'task-active:completed-task', delta: 41 },
    { id: 'daily-bonus-active:day', delta: 18 },
    { id: 'daily-bonus:legacy', delta: 1 },
    { id: 'wish-purchase:first', delta: -140 },
    { id: 'wish-refund:partial', delta: 70 }
  ]), 71);
});

test('lifetime earned total preserves a legacy starting balance when no ledger exists', () => {
  assert.equal(calculateLifetimeEarnedPoints(undefined, [], 12), 12);
});
