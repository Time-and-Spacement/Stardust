import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { calculateHabitWeekReward, getClosedHabitWeekRewards, rebuildHabitRewardEvents } from '../habit-rewards.js';

test('weekly habit reward floors half the completed days', () => {
  assert.equal(calculateHabitWeekReward(0), 0);
  assert.equal(calculateHabitWeekReward(1), 0);
  assert.equal(calculateHabitWeekReward(4), 2);
  assert.equal(calculateHabitWeekReward(5), 2);
  assert.equal(calculateHabitWeekReward(6), 3);
});

test('a complete seven-day week awards exactly four points', () => {
  assert.equal(calculateHabitWeekReward(7), 4);
});

test('closed weeks are calculated once and the current week is not included', () => {
  const result = getClosedHabitWeekRewards({
    dates: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'],
    createdAt: '2026-12-07',
    rewardedWeekPoints: {},
    rewardedWeeks: [],
    currentWeekStart: '2026-12-14'
  });
  assert.deepEqual(result, [{ weekStart: '2026-12-07', completedDays: 7, points: 4 }]);
});

test('legacy rewarded weeks are never recalculated', () => {
  const result = getClosedHabitWeekRewards({
    dates: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'],
    createdAt: '2026-12-07',
    rewardedWeekPoints: {},
    rewardedWeeks: ['2026-12-07'],
    currentWeekStart: '2026-12-14'
  });
  assert.deepEqual(result, []);
});

test('Stardust loads the weekly reward helper before the app and records idempotent weekly events', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /habit-rewards\.js\?v=126/);
  assert.match(html, /window\.StardustHabitRewards\.getClosedHabitWeekRewards/);
  assert.match(html, /habit-week-reward:/);
  assert.match(html, /rewardedWeekPoints/);
  assert.match(html, /legacyPrefix='habit-reward:'/);
});

test('legacy full-week rewards remain five points in ledger reconstruction', () => {
  const helper = readFileSync(new URL('../habit-rewards.js', import.meta.url), 'utf8');
  assert.match(helper, /missingLegacyFallback = weeks\.filter/);
});

test('ledger reconstruction preserves old five-point awards and records new weekly amounts', () => {
  const habits = [{
    id: 'h1',
    earned: 5,
    rewardedWeeks: ['2026-11-30'],
    rewardedWeekPoints: { '2026-12-07': 2, '2026-12-14': 4 }
  }];
  const events = rebuildHabitRewardEvents(habits, [
    { id: 'habit-reward:deleted:2026-11-23', delta: 5 }
  ]);
  assert.equal(events.find(event => event.id === 'habit-reward:h1:2026-11-30').delta, 5);
  assert.equal(events.find(event => event.id === 'habit-week-reward:h1:2026-12-07').delta, 2);
  assert.equal(events.find(event => event.id === 'habit-week-reward:h1:2026-12-14').delta, 4);
  assert.equal(events.find(event => event.id === 'habit-reward:deleted:2026-11-23').delta, 5);
  assert.equal(habits[0].earned, 11);
});

test('ledger reconstruction does not duplicate already recorded legacy rewards', () => {
  const habits = [{ id: 'h2', earned: 5, rewardedWeeks: [] }];
  const events = rebuildHabitRewardEvents(habits, [
    { id: 'habit-reward:h2:2026-11-30', delta: 5 }
  ]);
  assert.equal(events.filter(event => event.id.startsWith('habit-reward:h2:')).length, 1);
  assert.equal(events.reduce((sum, event) => sum + event.delta, 0), 5);
});

test('partial closed weeks award floor of half the completed days', () => {
  const result = getClosedHabitWeekRewards({
    dates: ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11'],
    createdAt: '2026-12-07',
    currentWeekStart: '2026-12-14'
  });
  assert.deepEqual(result, [{ weekStart: '2026-12-07', completedDays: 4, points: 2 }]);
});

test('a week already stored with zero points is not processed again', () => {
  const result = getClosedHabitWeekRewards({
    dates: ['2026-12-07'],
    createdAt: '2026-12-07',
    rewardedWeekPoints: { '2026-12-07': 0 },
    currentWeekStart: '2026-12-14'
  });
  assert.deepEqual(result, []);
});

test('browser script exposes the helper before the app starts', () => {
  const source = readFileSync(new URL('../habit-rewards.js', import.meta.url), 'utf8');
  const context = { window: {} };
  runInNewContext(source, context);
  assert.equal(context.window.StardustHabitRewards.calculateHabitWeekReward(7), 4);
});

test('sync reconciliation keeps the latest weekly reward amount in the ledger', () => {
  const habits = [{ id: 'h3', rewardedWeekPoints: { '2026-12-07': 2 } }];
  const events = rebuildHabitRewardEvents(habits, [
    { id: 'habit-week-reward:h3:2026-12-07', delta: 3 }
  ]);
  assert.equal(events.find(event => event.id === 'habit-week-reward:h3:2026-12-07').delta, 2);
});

test('habit sync merges weekly reward records from both devices', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /rewardedWeekPoints:\{\.\.\.\(other\.rewardedWeekPoints\|\|\{\}\),\.\.\.\(winner\.rewardedWeekPoints\|\|\{\}\)\}/);
});

test('habit page explains the new weekly reward formula', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /1 балл за каждые 2 выполнения; 7\/7 — 4 балла/);
  assert.match(html, /остаток округляется вниз/);
  assert.doesNotMatch(html, /\+5 баллов за полностью выполненную привычку/);
});


import * as HabitRewardApi from '../habit-rewards.js';

test('past-week reward can be recalculated from corrected completion dates', () => {
  assert.equal(typeof HabitRewardApi.calculateHabitWeekRewardFromDates, 'function');
  assert.deepEqual(
    HabitRewardApi.calculateHabitWeekRewardFromDates(
      ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11', '2026-12-13'],
      '2026-12-07'
    ),
    { completedDays: 5, points: 2 }
  );
});

test('date overrides support marking and unmarking past habit days across devices', () => {
  assert.equal(typeof HabitRewardApi.applyHabitDateOverrides, 'function');
  assert.equal(typeof HabitRewardApi.mergeHabitDateOverrides, 'function');
  const merged = HabitRewardApi.mergeHabitDateOverrides(
    { '2026-12-08': { done: true, updatedAt: 10 } },
    { '2026-12-08': { done: false, updatedAt: 20 }, '2026-12-09': { done: true, updatedAt: 20 } }
  );
  assert.deepEqual(merged, {
    '2026-12-08': { done: false, updatedAt: 20 },
    '2026-12-09': { done: true, updatedAt: 20 }
  });
  assert.deepEqual(
    HabitRewardApi.applyHabitDateOverrides(['2026-12-08'], merged),
    ['2026-12-09']
  );
});

test('history shows past reward weeks and makes their day marks editable', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /data-history-day=/);
  assert.match(html, /dateOverrides/);
  assert.match(html, /recalculatePastHabitWeek/);
  assert.doesNotMatch(html, /legacy&&!hasNewRecord\?'disabled/);
});

test('recalculating a corrected week changes its existing ledger event instead of creating a legacy remainder', () => {
  const habits = [{
    id: 'edit-me',
    earned: 2,
    rewardedWeeks: [],
    rewardedWeekPoints: { '2026-12-07': 1 }
  }];
  const events = rebuildHabitRewardEvents(habits, [
    { id: 'habit-week-reward:edit-me:2026-12-07', delta: 2 }
  ]);
  assert.equal(events.find(event => event.id === 'habit-week-reward:edit-me:2026-12-07').delta, 1);
  assert.equal(events.some(event => event.id === 'habit-reward-legacy:edit-me'), false);
  assert.equal(habits[0].earned, 1);
});


test('editing a legacy rewarded week updates its original five-point event instead of double-crediting', () => {
  const habits = [{
    id: 'legacy-edit',
    earned: 5,
    rewardedWeeks: ['2026-12-07'],
    rewardedWeekPoints: { '2026-12-07': 2 }
  }];
  const events = rebuildHabitRewardEvents(habits, [
    { id: 'habit-reward:legacy-edit:2026-12-07', delta: 5 }
  ]);
  assert.equal(events.filter(event => event.id.includes('legacy-edit:2026-12-07')).length, 1);
  assert.equal(events.find(event => event.id === 'habit-reward:legacy-edit:2026-12-07').delta, 2);
  assert.equal(habits[0].earned, 2);
});
