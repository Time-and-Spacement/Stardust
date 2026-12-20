# Weekly Habit Rewards Implementation Plan

> **For agentic workers:** Implement the plan task-by-task and verify each task before continuing.

**Goal:** Award weekly habit points using floor(completions / 2), with exactly 4 points for seven completed days.

**Architecture:** A pure module calculates the reward for a completed week. The existing habit renderer closes past weeks once, records a per-week reward and idempotent point event, and ledger rebuilding preserves both legacy and new awards.

**Tech Stack:** Browser JavaScript ES modules, Node.js built-in test runner.

**Spec:** docs/superpowers/specs/2026-12-20-weekly-habit-rewards-design.md

## Global Constraints
- Monday–Sunday week boundaries.
- Never award the open current week.
- Never duplicate awards on rerender, reload, or sync.
- Preserve existing legacy 5-point habit rewards and balances.

## Review Focus
- 0 or 1 completed day → 0 points.
- 4 completed days → 2 points.
- 5 completed days → 2 points (floor).
- 7 completed days → 4 points, not 3.
- Legacy rewards remain 5 and are not recalculated.
- Deleted habits' recorded reward events remain in the ledger.

---

### Task 1: Pure weekly reward calculation

**Files:** Create habit-rewards.mjs and tests/habit-rewards.test.mjs.

**Interface:** calculateHabitWeekReward(completedDays) returns an integer from 0 to 4, using 4 for exactly 7 and floor(n/2) otherwise.

- [ ] Write tests for 0, 1, 4, 5, 6, and 7 completed days.
- [ ] Run the new test and verify it fails because the module is missing.
- [ ] Implement the pure helper.
- [ ] Run the new test and the complete node --test tests/*.test.mjs suite.

### Task 2: Integrate idempotent weekly awards

**Files:** Modify index.html, sw.js, and tests/shopping-rewards.test.mjs; extend tests/habit-rewards.test.mjs.

- [ ] Add regression tests for past-week-only awards, per-week idempotency, and preserving legacy 5-point rewards.
- [ ] Verify those tests fail before implementation.
- [ ] Process only weeks strictly before the current Monday; calculate each not-yet-rewarded week from its seven dates.
- [ ] Store new award amounts in habit.rewardedWeekPoints and use habit-week-reward: event IDs.
- [ ] Keep old rewardedWeeks / habit-reward: events at 5 points.
- [ ] Bump the service-worker cache and precache the helper module.
- [ ] Run the complete test suite and inspect the final diff.

### Task 3: Publish

- [ ] Commit the changes on fix/weekly-habit-rewards.
- [ ] Open a PR, verify CI, merge to main.
- [ ] Verify the published site serves the new cache and reward logic.
- [ ] Share the Stardust website link and distinguish deployment verification from real-device verification.
