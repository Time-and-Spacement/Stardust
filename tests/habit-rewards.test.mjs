import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHabitWeekReward, getClosedHabitWeekRewards } from '../habit-rewards.mjs';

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
