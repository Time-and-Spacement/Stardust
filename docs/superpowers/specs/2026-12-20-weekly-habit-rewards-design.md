# Weekly Habit Rewards Design

## Intent
Restore weekly point awards for Stardust habits so each completed week is rewarded once, using the user's agreed formula.

## Requirements
- For a completed Monday–Sunday week, award floor(completed days / 2) points per habit.
- If all seven days are completed, award exactly 4 points instead of the formula result.
- Do not award the still-open current week.
- Award a past week at most once, including across reloads and device sync.
- Preserve historical legacy 5-point full-week awards; do not rewrite past balances.
- Keep earned habit points in the existing point ledger, including after a habit is deleted.

## Approaches
1. Keep all reward logic embedded in index.html. Minimal files, but difficult to test independently.
2. Add a small pure weekly-reward module and call it from the existing habit lifecycle. This gives deterministic tests while keeping the existing app architecture; selected.
3. Rebuild all historical habit rewards from dates. Rejected because it could change balances already earned under the old 5-point rule.

## Design
Add a pure helper that evaluates a finished week from its seven date keys and completion dates. On the first app render after a week ends, evaluate any completed, not-yet-rewarded weeks and store their awarded amounts by week key. Use idempotent point-event IDs so sync and repeat renders cannot double-credit. Existing rewardedWeeks entries and habit-reward: events remain legacy 5-point awards. New awards use a separate per-week amount map and event prefix, and ledger rebuilding preserves/reconstructs them without changing old rewards.

## Constraints
- Monday is the first day of the week, matching existing habit history.
- Use local calendar dates and the existing point ledger.
- Do not change the user's current balance directly.
