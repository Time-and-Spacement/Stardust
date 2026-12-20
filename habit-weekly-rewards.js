(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.StardustHabitRewards = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function calculateWeeklyHabitReward(completedDates, weekDays) {
    const days = [...new Set((Array.isArray(weekDays) ? weekDays : []).map(String))];
    const completed = new Set((Array.isArray(completedDates) ? completedDates : []).map(String));
    const completedDays = days.filter(day => completed.has(day)).length;
    const points = days.length === 7 && completedDays === 7
      ? 4
      : Math.floor(completedDays / 2);
    return { completedDays, points };
  }

  return { calculateWeeklyHabitReward };
});
