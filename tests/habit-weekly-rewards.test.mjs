import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { calculateWeeklyHabitReward } = require('../habit-weekly-rewards.js');
const weekDays = [
  '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10',
  '2026-12-11', '2026-12-12', '2026-12-13'
];

test('awards one point per two completed days, rounding down, with a four-point full-week bonus', () => {
  const expected = [0, 0, 1, 1, 2, 2, 3, 4];
  for (let count = 0; count <= 7; count += 1) {
    assert.deepEqual(
      calculateWeeklyHabitReward(weekDays.slice(0, count), weekDays),
      { completedDays: count, points: expected[count] },
      `${count} completed days`
    );
  }
});

test('counts each calendar day once and ignores dates outside the week', () => {
  assert.deepEqual(
    calculateWeeklyHabitReward(
      [weekDays[0], weekDays[0], weekDays[2], '2026-12-14'],
      weekDays
    ),
    { completedDays: 2, points: 1 }
  );
});
