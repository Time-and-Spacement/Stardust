# Statistics Category Analytics — Design

## Intent
Extend the existing Stardust Statistics page with useful, period-aware breakdowns of completed task categories and focus time, without adding a tab or removing existing statistics.

## Goals
- Show completed tasks by category in a large circular chart for all time, the selected week, or the selected month.
- Show focus time by parent category and subcategory using the existing `Main category: subcategory` activity naming convention.
- Allow previous/next week or month navigation independently for the two sections.
- Preserve existing cards, 14-day activity charts, mood analytics, and current theme behavior.

## Non-goals
- Do not add a new navigation tab.
- Do not change task rewards, task categories, focus timer records, or cloud-sync data formats.
- Do not count unfinished tasks in task distribution.
- Do not infer focus time from session count; use recorded seconds.

## Constraints and approach
- Reuse the current single-page `index.html` structure and Node built-in test runner.
- Put pure date/aggregation logic in `stats-analytics.mjs`, covered by unit tests.
- Render charts with CSS conic gradients and native controls; add no chart dependency.
- Keep analytics derived from existing task/focus data, so no migration is needed.
- Bump the PWA cache and precache the new module.

## Approaches considered
1. Add a charting dependency: rejected because the two charts need only simple doughnut/legend rendering and a new dependency is unnecessary.
2. Put all date aggregation and UI code in the already large `index.html`: rejected because aggregation logic would be hard to test independently.
3. Add a small pure analytics module and integrate its output into the existing Statistics page: selected because it is testable, lightweight, and preserves the existing app architecture.

## Visual and interaction decisions
- Each section has independent All time / Week / Month controls.
- Week starts on Monday; range end is exclusive internally and displayed inclusively.
- Next-period navigation is disabled when it would move beyond the current week/month.
- Missing task categories are grouped under “Без категории”.
- Focus names without a colon remain a top-level category; text after the first colon becomes its subcategory.
- Focus charts are weighted by accumulated seconds; subcategories are listed beneath their parent category.
- Use theme-aware cosmic/nature palettes and responsive layout.

## Verification
- Unit-test date ranges, period labels, completed-task filtering, category fallbacks, focus grouping, and duration validation.
- Add source-level UI and service-worker regression tests.
- Run the full `node --test tests/*.test.mjs` workflow in GitHub Actions.
- Treat live browser and real Android-device testing as separate, not performed by CI.
