(function (root) {
  'use strict';

  function calculateHabitWeekReward(completedDays) {
    const count = Math.max(0, Math.min(7, Math.floor(Number(completedDays) || 0)));
    return count === 7 ? 4 : Math.floor(count / 2);
  }

  function shiftIsoDate(dateKey, days) {
    const [year, month, day] = String(dateKey).split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + days));
    return date.toISOString().slice(0, 10);
  }

  function mondayOf(dateKey) {
    const [year, month, day] = String(dateKey).split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return shiftIsoDate(dateKey, -((date.getUTCDay() + 6) % 7));
  }

  function getClosedHabitWeekRewards(options = {}) {
    const dates = new Set((Array.isArray(options.dates) ? options.dates : [])
      .filter(value => /^\\d{4}-\\d{2}-\\d{2}$/.test(String(value))));
    const currentWeekStart = String(options.currentWeekStart || '');
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(currentWeekStart)) return [];

    const rewardedWeekPoints = options.rewardedWeekPoints && typeof options.rewardedWeekPoints === 'object'
      ? options.rewardedWeekPoints : {};
    const rewardedWeeks = new Set(Array.isArray(options.rewardedWeeks) ? options.rewardedWeeks.map(String) : []);
    const candidates = [...dates];
    const createdAt = options.createdAt;
    if (typeof createdAt === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(createdAt)) candidates.push(createdAt);
    if (!candidates.length) return [];

    const firstWeek = mondayOf(candidates.sort()[0]);
    const rewards = [];
    for (let weekStart = firstWeek; weekStart < currentWeekStart; weekStart = shiftIsoDate(weekStart, 7)) {
      if (Object.prototype.hasOwnProperty.call(rewardedWeekPoints, weekStart) || rewardedWeeks.has(weekStart)) continue;
      let completedDays = 0;
      for (let offset = 0; offset < 7; offset++) {
        if (dates.has(shiftIsoDate(weekStart, offset))) completedDays++;
      }
      rewards.push({ weekStart, completedDays, points: calculateHabitWeekReward(completedDays) });
    }
    return rewards;
  }

  const api = { calculateHabitWeekReward, getClosedHabitWeekRewards };
  if (typeof module !== 'undefined' && module.exports) {
    exports.calculateHabitWeekReward = calculateHabitWeekReward;
    exports.getClosedHabitWeekRewards = getClosedHabitWeekRewards;
  }
  if (root) root.StardustHabitRewards = api;
})(typeof window !== 'undefined' ? window : globalThis);
