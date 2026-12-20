(function (root) {
  'use strict';
  function calculateHabitWeekReward(completedDays) {
    const count = Math.max(0, Math.min(7, Math.floor(Number(completedDays) || 0)));
    return count === 7 ? 4 : Math.floor(count / 2);
  }
  function shiftIsoDate(dateKey, days) {
    const [year, month, day] = String(dateKey).split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  }
  function mondayOf(dateKey) {
    const [year, month, day] = String(dateKey).split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return shiftIsoDate(dateKey, -((date.getUTCDay() + 6) % 7));
  }
  function calculateHabitWeekRewardFromDates(dates, weekStart) {
    const completed = new Set((Array.isArray(dates) ? dates : []).map(String));
    let completedDays = 0;
    for (let offset = 0; offset < 7; offset++) {
      if (completed.has(shiftIsoDate(weekStart, offset))) completedDays++;
    }
    return { completedDays, points: calculateHabitWeekReward(completedDays) };
  }
  function mergeHabitDateOverrides(...groups) {
    const merged = {};
    for (const group of groups) {
      if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
      for (const [date, raw] of Object.entries(group)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !raw || typeof raw !== 'object') continue;
        const next = { done: Boolean(raw.done), updatedAt: Number(raw.updatedAt) || 0 };
        const previous = merged[date];
        if (!previous || next.updatedAt > previous.updatedAt ||
            (next.updatedAt === previous.updatedAt && JSON.stringify(next) > JSON.stringify(previous))) {
          merged[date] = next;
        }
      }
    }
    return merged;
  }
  function applyHabitDateOverrides(dates, overrides) {
    const result = new Set((Array.isArray(dates) ? dates : []).map(String));
    for (const [date, state] of Object.entries(overrides && typeof overrides === 'object' ? overrides : {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !state || typeof state !== 'object') continue;
      if (state.done) result.add(date);
      else result.delete(date);
    }
    return [...result].sort();
  }
  function getClosedHabitWeekRewards(options = {}) {
    const dates = new Set((Array.isArray(options.dates) ? options.dates : []).filter(value => /^\d{4}-\d{2}-\d{2}$/.test(String(value))));
    const currentWeekStart = String(options.currentWeekStart || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(currentWeekStart)) return [];
    const rewardedWeekPoints = options.rewardedWeekPoints && typeof options.rewardedWeekPoints === 'object' ? options.rewardedWeekPoints : {};
    const rewardedWeeks = new Set(Array.isArray(options.rewardedWeeks) ? options.rewardedWeeks.map(String) : []);
    const candidates = [...dates];
    const createdAt = options.createdAt;
    if (typeof createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(createdAt)) candidates.push(createdAt);
    if (!candidates.length) return [];
    const firstWeek = mondayOf(candidates.sort()[0]);
    const rewards = [];
    for (let weekStart = firstWeek; weekStart < currentWeekStart; weekStart = shiftIsoDate(weekStart, 7)) {
      if (Object.prototype.hasOwnProperty.call(rewardedWeekPoints, weekStart) || rewardedWeeks.has(weekStart)) continue;
      const { completedDays, points } = calculateHabitWeekRewardFromDates([...dates], weekStart);
      rewards.push({ weekStart, completedDays, points });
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
      const weeklyPoints = habit.rewardedWeekPoints && typeof habit.rewardedWeekPoints === 'object' ? habit.rewardedWeekPoints : {};
      const legacyPrefix = 'habit-reward:' + habitId + ':';
      const weeklyPrefix = 'habit-week-reward:' + habitId + ':';
      const legacyId = 'habit-reward-legacy:' + habitId;
      const relevantBefore = habitEvents.filter(event => {
        const id = String(event.id);
        return id.startsWith(legacyPrefix) || id === legacyId || id.startsWith(weeklyPrefix);
      });
      const oldEventTotal = relevantBefore.reduce((sum, event) => sum + (Number(event.delta) || 0), 0);
      const missingLegacyFallback = weeks.filter(week => !ids.has(legacyPrefix + week)).length * 5;
      const legacyRemainder = Math.max(0, (Number(habit.earned) || 0) - oldEventTotal - missingLegacyFallback);

      for (const week of weeks) {
        const id = legacyPrefix + week;
        if (!ids.has(id)) {
          habitEvents.push({ id, delta: 5, createdAt: 0 });
          ids.add(id);
        }
      }
      for (const [week, value] of Object.entries(weeklyPoints)) {
        const points = Math.max(0, Number(value) || 0);
        const id = weeklyPrefix + week;
        const legacyExisting = habitEvents.find(event => String(event.id) === legacyPrefix + week);
        const existing = habitEvents.find(event => String(event.id) === id);
        if (legacyExisting) {
          legacyExisting.delta = points;
        } else if (!existing && points > 0) {
          habitEvents.push({ id, delta: points, createdAt: 0 });
          ids.add(id);
        } else if (existing) {
          existing.delta = points;
        }
      }
      const legacyEvent = habitEvents.find(event => String(event.id) === legacyId);
      if (legacyRemainder > 0 && !legacyEvent) {
        habitEvents.push({ id: legacyId, delta: legacyRemainder, createdAt: 0 });
        ids.add(legacyId);
      }
      const actualTotal = habitEvents.filter(event => {
        const id = String(event.id);
        return id.startsWith(legacyPrefix) || id === legacyId || id.startsWith(weeklyPrefix);
      }).reduce((sum, event) => sum + (Number(event.delta) || 0), 0);
      habit.earned = actualTotal;
    }
    return habitEvents;
  }
  const api = {
    calculateHabitWeekReward,
    calculateHabitWeekRewardFromDates,
    applyHabitDateOverrides,
    mergeHabitDateOverrides,
    getClosedHabitWeekRewards,
    rebuildHabitRewardEvents
  };
  if (typeof module !== 'undefined' && module.exports) {
    exports.calculateHabitWeekReward = calculateHabitWeekReward;
    exports.calculateHabitWeekRewardFromDates = calculateHabitWeekRewardFromDates;
    exports.applyHabitDateOverrides = applyHabitDateOverrides;
    exports.mergeHabitDateOverrides = mergeHabitDateOverrides;
    exports.getClosedHabitWeekRewards = getClosedHabitWeekRewards;
    exports.rebuildHabitRewardEvents = rebuildHabitRewardEvents;
  }
  if (root) root.StardustHabitRewards = api;
})(typeof window !== 'undefined' ? window : globalThis);
