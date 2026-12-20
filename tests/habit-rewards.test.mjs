import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateHabitWeekReward, getClosedHabitWeekRewards } from '../habit-rewards.cjs';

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
  assert.match(html, /habit-rewards\\.cjs\\?v=124/);
  assert.match(html, /window\\.StardustHabitRewards\\.getClosedHabitWeekRewards/);
  assert.match(html, /habit-week-reward:/);
  assert.match(html, /rewardedWeekPoints/);
});

test('legacy full-week rewards remain five points in ledger reconstruction', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /habit-reward:'\+habitId\+'\:'+week/);
  assert.match(html, /weeks\.length\*5/);
});
