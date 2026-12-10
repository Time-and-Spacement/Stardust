const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const asDate = (key) => new Date(`${key}T12:00:00`);
const inRange = (key, range) => !range || ((!range.start || key >= range.start) && (!range.end || key < range.end));
const compareNames = (a, b) => a.localeCompare(b, 'ru');

export function getPeriodRange(mode, offset = 0, now = new Date()) {
  if (mode === 'all') return null;
  if (mode === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start: dateKey(start), end: dateKey(end) };
  }
  if (mode === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return { start: dateKey(start), end: dateKey(end) };
  }
  throw new RangeError(`Unknown statistics period: ${mode}`);
}

export function aggregateCompletedTaskCategories(tasksByDate = {}, range = null) {
  const totals = new Map();
  Object.entries(tasksByDate || {}).forEach(([date, tasks]) => {
    if (!inRange(date, range) || !Array.isArray(tasks)) return;
    tasks.forEach((task) => {
      if (!task?.done) return;
      const name = String(task.category || '').trim() || 'Без категории';
      totals.set(name, (totals.get(name) || 0) + 1);
    });
  });
  return [...totals].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || compareNames(a.name, b.name));
}

export function aggregateFocusCategories(entries = [], range = null) {
  const totals = new Map();
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    if (!entry || !inRange(String(entry.date || ''), range)) return;
    const seconds = Number(entry.seconds);
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const activity = String(entry.activity || '').trim();
    const separator = activity.indexOf(':');
    const parent = (separator < 0 ? activity : activity.slice(0, separator)).trim() || 'Без категории';
    const child = separator < 0 ? '' : activity.slice(separator + 1).trim();
    if (!totals.has(parent)) totals.set(parent, { name: parent, seconds: 0, subcategories: new Map() });
    const group = totals.get(parent);
    group.seconds += seconds;
    if (child) group.subcategories.set(child, (group.subcategories.get(child) || 0) + seconds);
  });
  return [...totals.values()].map((group) => ({
    name: group.name,
    seconds: group.seconds,
    subcategories: [...group.subcategories].map(([name, seconds]) => ({ name, seconds }))
      .sort((a, b) => b.seconds - a.seconds || compareNames(a.name, b.name))
  })).sort((a, b) => b.seconds - a.seconds || compareNames(a.name, b.name));
}

export function calculateLifetimeEarnedPoints(pointsBase, pointEvents = [], fallbackBalance = 0) {
  const hasLedger = pointsBase !== undefined && pointsBase !== null && Array.isArray(pointEvents);
  const base = Math.max(0, Number(hasLedger ? pointsBase : fallbackBalance) || 0);
  return Math.max(0, base + (Array.isArray(pointEvents) ? pointEvents : []).reduce((sum, event) => {
    const id = String(event?.id || '');
    const delta = Number(event?.delta) || 0;
    // The legacy pe_ entries in the imported ledger were manual test operations, not earned points.
    if (id.startsWith('pe_')) return sum;
    // Ignore legacy pe_ manual tests, but retain baseline reconciliation events.
    if (id.startsWith('pe_') && !id.startsWith('pe_baseline_adjust_')) return sum;
    if (id.startsWith('pe_baseline_adjust_')) return sum + delta;
    if (delta <= 0 || id.startsWith('wish-refund:')) return sum;
    return sum + delta;
  }, 0));
}

export function formatPeriodLabel(mode, offset = 0, now = new Date()) {
  if (mode === 'all') return 'Всё время';
  const range = getPeriodRange(mode, offset, now);
  const start = asDate(range.start);
  const end = asDate(range.end);
  end.setDate(end.getDate() - 1);
  const dayMonth = (date) => new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date);
  const year = end.getFullYear();
  if (mode === 'month') {
    const month = new Intl.DateTimeFormat('ru-RU', { month: 'long' }).format(start);
    return `${month[0].toLocaleUpperCase('ru-RU')}${month.slice(1)} ${start.getFullYear()}`;
  }
  if (start.getFullYear() !== end.getFullYear()) return `${dayMonth(start)} ${start.getFullYear()} – ${dayMonth(end)} ${end.getFullYear()}`;
  if (start.getMonth() === end.getMonth()) {
    const month = dayMonth(end).replace(/^\d+\s*/, '');
    return `${start.getDate()}–${end.getDate()} ${month} ${year}`;
  }
  return `${dayMonth(start)} – ${dayMonth(end)} ${year}`;
}
