# Statistics Category Analytics Implementation Plan

> **For agentic workers:** Use inline execution with the current GitHub branch; complete each task in order and verify each test cycle.

**Goal:** Add period-aware completed-task category and focus-time charts to the existing Stardust Statistics page.

**Architecture:** Pure aggregation/date functions live in `stats-analytics.mjs`; the current Statistics page renders them with lightweight CSS donut charts and legends. Existing data structures remain unchanged.

**Tech Stack:** Vanilla JavaScript ES modules, HTML/CSS, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-09-statistics-category-analytics-design.md`

## Global Constraints
- Keep the existing “Статистика” tab; do not add navigation.
- Count completed tasks only.
- Use actual focus-session seconds.
- Preserve existing statistics and theme support.
- No new third-party dependencies or data migrations.

## Review Focus
- Weeks crossing month/year boundaries and Monday-based week starts.
- Tasks without a category and unfinished tasks.
- Focus names with no colon, multiple colons, or blank subcategory.
- Missing, negative, or non-numeric focus durations.
- Empty datasets and future-period navigation.

---

### Task 1: Analytics aggregation module

**Files:**
- Create: `stats-analytics.mjs`
- Test: `tests/stats-analytics.test.mjs`

**Interfaces:**
- Produces `getPeriodRange(mode, offset, now)`, `aggregateCompletedTaskCategories(tasksByDate, range)`, `aggregateFocusCategories(entries, range)`, and `formatPeriodLabel(mode, offset, now)`.

- [ ] Add tests for all-time/period filtering, category fallback, focus hierarchy and duration, and period labels.
- [ ] Run the tests and confirm they fail because the module is not present.
- [ ] Implement the pure helpers.
- [ ] Run `node --test tests/stats-analytics.test.mjs` and confirm all tests pass.

### Task 2: Existing Statistics page UI

**Files:**
- Modify: `index.html`
- Modify: `stats-analytics.mjs` only if UI-facing helper behavior needs a test-backed adjustment.

- [ ] Add two panels inside the existing `#stats` section.
- [ ] Add independent all-time/week/month controls and previous/next navigation.
- [ ] Render task-count and focus-duration donut charts, totals, legends, and nested focus subcategories.
- [ ] Ensure chart refresh is integrated with the existing `renderStats` lifecycle and theme styles.

### Task 3: PWA cache and regression coverage

**Files:**
- Modify: `sw.js`
- Test: `tests/stats-analytics-ui.test.mjs`

- [ ] Add source-level checks for both panels, period controls, module integration, and cache precache/version.
- [ ] Bump the service-worker cache version and precache `stats-analytics.mjs`.
- [ ] Run `node --test tests/*.test.mjs` through the repository workflow and inspect all results.
