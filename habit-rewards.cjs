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
      .filter(value => /^\d{4}-\d{2}-\d{2}$/.test(String(value))));
    const currentWeekStart = String(options.currentWeekStart || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(currentWeekStart)) return [];

    const rewardedWeekPoints = options.rewardedWeekPoints && typeof options.rewardedWeekPoints === 'object'
      ? options.rewardedWeekPoints : {};
    const rewardedWeeks = new Set(Array.isArray(options.rewardedWeeks) ? options.rewardedWeeks.map(String) : []);
    const candidates = [...dates];
    const createdAt = options.createdAt;
    if (typeof createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(createdAt)) candidates.push(createdAt);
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

  function rebuildHabitRewardEvents(habits, oldEvents) {
    const habitEvents = (Array.isArray(oldEvents) ? oldEvents : []).filter(event => {
      const id = String(event && event.id || '');
      return id.startsWith('habit-reward:') || id.startsWith('habit-reward-legacy:') || id.startsWith('habit-week-reward:');
    });
    const ids = new Set(habitEvents.map(event => String(event.id)));

    for (const habit of Array.isArray(habits) ? habits : []) {
      if (!habit) continue;
      const habitId = String(habit.id || ('habit_' + encodeURIComponent(String(habit.name || '').trim().toLocaleLowerCase())));
      const weeks = [...new Set((Array.isArray(habit.rewardedWeeks) ? habit.rewardedWeeks : []).map(String))];
      const weeklyPoints = habit.rewardedWeekPoints && typeof habit.rewardedWeekPoints === 'object'
        ? habit.rewardedWeekPoints : {};
      const weeklyTotal = Object.values(weeklyPoints).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
      const recordedTotal = weeks.length * 5 + weeklyTotal;
      habit.earned = Math.max(Number(habit.earned) || 0, recordedTotal);

      for (const week of weeks) {
        const id = 'habit-reward:' + habitId + ':' + week;
        if (!ids.has(id)) {
          habitEvents.push({ id, delta: 5, createdAt: 0 });
          ids.add(id);
        }
      }
      for (const [week, value] of Object.entries(weeklyPoints)) {
        const points = Math.max(0, Number(value) || 0);
        const id = 'habit-week-reward:' + habitId + ':' + week;
        if (points > 0 && !ids.has(id)) {
          habitEvents.push({ id, delta: points, createdAt: 0 });
          ids.add(id);
        }
      }

      const existingHabitTotal = habitEvents
        .filter(event => {
          const id = String(event.id);
          return id.startsWith('habit-reward:' + habitId + ':')
            || id === 'habit-reward-legacy:' + habitId
            || id.startsWith('habit-week-reward:' + habitId + ':');
        })
        .reduce((sum, event) => sum + (Number(event.delta) || 0), 0);
      const legacyRemainder = Math.max(0, (Number(habit.earned) || 0) - Math.max(recordedTotal, existingHabitTotal));
      const legacyId = 'habit-reward-legacy:' + habitId;
      if (legacyRemainder > 0 && !ids.has(legacyId)) {
        habitEvents.push({ id: legacyId, delta: legacyRemainder, createdAt: 0 });
        ids.add(legacyId);
      }
    }
    return habitEvents;
  }

  const api = { calculateHabitWeekReward, getClosedHabitWeekRewards, rebuildHabitRewardEvents };
  if (typeof module !== 'undefined' && module.exports) {
    exports.calculateHabitWeekReward = calculateHabitWeekReward;
    exports.getClosedHabitWeekRewards = getClosedHabitWeekRewards;
    exports.rebuildHabitRewardEvents = rebuildHabitRewardEvents;
  }
  if (root) root.StardustHabitRewards = api;
})(typeof window !== 'undefined' ? window : globalThis);
