export const DEFAULT_THOUGHT_CATEGORIES = ['Мысли', 'Цитаты', 'Фразы', 'Слова', 'Темы для размышлений'];
export const BLOG_THOUGHT_CATEGORY = 'Мой блог';

export function normalizeThoughtCategory(value) {
  return String(value || 'Мысли').replace(/\\s*—\\s*специальная$/i, '').trim() || 'Мысли';
}

export function getVisibleThoughtCategories(thoughts = [], customTypes = [], { includeBlog = true } = {}) {
  const populated = new Set((Array.isArray(thoughts) ? thoughts : [])
    .filter(Boolean)
    .map(item => normalizeThoughtCategory(item.collection)));
  const result = [];
  for (const name of DEFAULT_THOUGHT_CATEGORIES) if (populated.has(name)) result.push(name);
  const candidates = [
    ...(Array.isArray(customTypes) ? customTypes : []),
    ...populated
  ];
  for (const raw of candidates) {
    const name = normalizeThoughtCategory(raw);
    if (!name || DEFAULT_THOUGHT_CATEGORIES.includes(name) || name === BLOG_THOUGHT_CATEGORY || !populated.has(name) || result.includes(name)) continue;
    result.push(name);
  }
  if (includeBlog) result.push(BLOG_THOUGHT_CATEGORY);
  return result;
}

export function sortThoughtCategories(categories = [], order = {}) {
  return [...categories].map((name, index) => ({ name, index, rank: Number(order?.[name]) }))
    .sort((a, b) => {
      const aHas = Number.isFinite(a.rank), bHas = Number.isFinite(b.rank);
      if (aHas && bHas && a.rank !== b.rank) return a.rank - b.rank;
      if (aHas !== bHas) return aHas ? -1 : 1;
      return a.index - b.index;
    })
    .map(item => item.name);
}

export function pruneEmptyThoughtCategories(thoughts = [], customTypes = [], order = {}) {
  const populated = new Set((Array.isArray(thoughts) ? thoughts : [])
    .filter(Boolean)
    .map(item => normalizeThoughtCategory(item.collection)));
  const nextCustomTypes = (Array.isArray(customTypes) ? customTypes : [])
    .map(normalizeThoughtCategory)
    .filter((name, index, all) => name && populated.has(name) &&
      !DEFAULT_THOUGHT_CATEGORIES.includes(name) &&
      name !== BLOG_THOUGHT_CATEGORY && all.indexOf(name) === index);
  const nextOrder = {};
  for (const [name, rank] of Object.entries(order || {})) {
    const normalized = normalizeThoughtCategory(name);
    if (populated.has(normalized) || normalized === BLOG_THOUGHT_CATEGORY) nextOrder[normalized] = rank;
  }
  return { customTypes: nextCustomTypes, order: nextOrder };
}
