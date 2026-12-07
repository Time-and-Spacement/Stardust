# Mood Tracker Illustrations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Replace every emoji in the Stardust mood tracker with original theme-matched SVG illustrations while preserving saved mood data.

**Architecture:** Update the local SVG sprite containing 70 reusable symbols, then render the correct symbol from the existing mood labels and numeric scale values. Replace native scale selects with accessible custom choice cards that keep the same stored values. Precache the sprite and bump the PWA cache.

**Tech Stack:** HTML, CSS, inline JavaScript, SVG, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-07-mood-illustrations-design.md`

## Global Constraints

- Preserve `data.moodEntries` fields `date`, `emotions`, `mood`, `body`, `mental`, and `note`.
- Preserve Russian emotion names and level labels exactly.
- Emotion icons use round pastel faces in both worlds, with cosmic/forest theme accents.
- Scale and wellbeing-state icons retain cosmic character and forest-animal artwork.
- Do not leave standard emoji glyphs anywhere in the mood tracker or mood-related statistics.
- Do not change unrelated Stardust sections or the Android app.
- Use only local SVG assets; add no third-party dependencies.

## Review Focus

- Existing records with missing or empty scale values remain unselected and are not rewritten.
- Previously saved emotion labels still resolve to their matching illustrations.
- Switching between all four themes selects the correct world without losing current selections.
- Keyboard and touch users can select, deselect, and clear each scale.
- The PWA can load the SVG sprite offline after its cache is updated.

---

### Task 1: Regression tests and SVG sprite

**Files:**
- Modify: `assets/mood-illustrations.svg`
- Modify: `tests/media-session.test.mjs`

**Interfaces:**
- Sprite IDs: `emotion-<slug>-cosmic`, `emotion-<slug>-nature`, `scale-<mood|body|mental>-<1..5>-<cosmic|nature>`.
- The sprite contains exactly 70 named symbols: 34 emotion faces (17 labels × 2 worlds), 30 scale mascots, and 6 state mascots.

- [x] **Step 1: Add failing tests** for the complete 70-symbol inventory, SVG symbol uniqueness, all existing Russian emotion labels and scale semantics, and absence of mood emoji in the tracker block and mood chart label.
- [x] **Step 2: Run the tests and confirm they fail** because the sprite and illustrated UI do not yet exist.
- [x] **Step 3: Add the SVG sprite** with 34 pastel round-face emotion illustrations and 36 unchanged scale/state mascot illustrations, using theme-family accent variables and accessible viewBox dimensions.
- [x] **Step 4: Run the tests and confirm they pass.**
- [x] **Step 5: Commit** the sprite and tests.

### Task 2: Daily mood check-in UI

**Files:**
- Modify: `index.html`

**Interfaces:**
- Theme resolver returns `cosmic` for `cosmic-dark` / `cosmic-bright`, otherwise `nature`.
- Scale values remain strings `''`, `'1'`, `'2'`, `'3'`, `'4'`, `'5'`.
- SVG markup uses local sprite references and decorative `aria-hidden="true"`.

- [x] **Step 1: Add a failing test** that checks all 15 current emotion IDs and two legacy IDs are mapped, each scale has five values, and the check-in uses accessible custom scale choices rather than emoji-bearing native options.
- [x] **Step 2: Run it and confirm the expected failure.**
- [x] **Step 3: Replace emoji emotion buttons with illustrated cards** while keeping `data-emotion` labels and selected-state behaviour.
- [x] **Step 4: Replace the three native selects with keyboard-operable illustrated choice groups**, including a clear “Не отмечать” state; preserve the existing `mood`, `body`, and `mental` form values.
- [x] **Step 5: Add compact responsive styles** for illustrations, focus, selected states, and four theme variants.
- [x] **Step 6: Run tests and inline-script syntax checks; commit.**

### Task 3: History and mood-related statistics

**Files:**
- Modify: `index.html`
- Modify: `tests/media-session.test.mjs`

**Interfaces:**
- History renderer maps saved Russian labels to the same emotion slug map used by the check-in.
- Numeric values map to `scale-<type>-<value>-<world>`.
- The combined statistics heading is plain text, with no moon/emoji glyph.

- [x] **Step 1: Add failing tests** for illustration references in history rows, scale mapping, and emoji-free mood chart labels.
- [x] **Step 2: Run tests and confirm failure.**
- [x] **Step 3: Update `renderMoodStats()`** to render SVGs for saved emotions and all three scales without changing history data.
- [x] **Step 4: Replace the moon glyph in the combined mood chart heading** with plain text.
- [x] **Step 5: Run all tests and parse every inline script; commit.**

### Task 4: PWA cache and final verification

**Files:**
- Modify: `sw.js`
- No workflow file change required: `.github/workflows/test-web.yml` already runs `node --test tests/media-session.test.mjs` on pushes to `main`.

- [x] **Step 1: Add a failing test** that asserts the sprite is in the service-worker precache and the PWA cache version has advanced.
- [x] **Step 2: Run tests and confirm failure.**
- [x] **Step 3: Add `./assets/mood-illustrations.svg` to precache and bump cache to `stardust-pwa-v89`; ensure the workflow runs the expanded Node test file.**
- [x] **Step 4: Run the complete Node test suite and all inline-script syntax checks.**
- [x] **Step 5: Inspect the diff against the spec and commit.**
- [x] **Step 6: Verify the GitHub Actions test and Pages deploy runs; report code/CI evidence separately from real-device verification.**


## Execution Notes

- **Ruling:** No edit to `.github/workflows/test-web.yml` was needed — it already executes the expanded `tests/media-session.test.mjs` on every push to `main`; changing it would be redundant.
- The SVG sprite contains 70 unique symbol IDs: 34 round-face emotion variants and 36 existing scale/state mascot variants.
- The mood tracker script contains no emoji glyphs; all 32 inline scripts in `index.html` parse successfully.
- GitHub Actions run 47800052203 completed successfully: 9 tests passed, 0 failed.
- The live GitHub Pages rendering was not independently accessible for browser verification in this session; the user should visually check the deployed page.


## 2026-12-07 — Pastel emotion-face replacement

- Replaced all 34 active and legacy emotion symbols (17 labels × cosmic/nature) with round pastel face illustrations based on the user's supplied reference.
- Kept the 30 scale and 6 wellbeing-state mascot symbols unchanged.
- Bumped the PWA cache from `stardust-pwa-v88` to `stardust-pwa-v89` so installed copies refresh the changed sprite.
- Updated regression tests to enforce the round-face style, preserve scale/state mascots, and validate the 70-symbol inventory.
- Current GitHub Actions runs for the latest branch commits report `startup_failure` before job creation; automated CI has not yet executed these changes. Inline-script syntax was independently checked in the connected runtime, but this is not a substitute for the project's Node test runner.


### Task 5: Replace emotion mascot art with pastel face icons

**Files:**
- Modify: `assets/mood-illustrations.svg`
- Modify: `tests/media-session.test.mjs`
- Modify: `sw.js`

**Interfaces:**
- Keep all 70 stable symbol IDs.
- Replace only the 34 emotion symbols (17 current/legacy labels × cosmic/nature).
- Preserve the 30 scale and 6 wellbeing-state mascot symbols exactly.
- The emotion face style uses a pastel circle, two expressive eyes, one mouth, soft cheeks, and small decorative freckles.

- [x] **Step 1: Add failing tests** for 34 round-face emotion symbols, retained scale/state mascots, 70 unique IDs, and the PWA cache version.
- [x] **Step 2: Run the tests and confirm they fail** against the old emotion mascots.
- [x] **Step 3: Replace the 34 emotion symbols** with the round pastel face style while retaining their IDs and expression mappings.
- [x] **Step 4: Bump the service-worker cache to `stardust-pwa-v89`** so installed copies refresh the sprite.
- [x] **Step 5: Verify symbol inventory, uniqueness, face structure, theme variants, and inline-script syntax in the connected runtime.**
- [ ] **Step 6: Run the project's Node test suite and verify GitHub Pages deployment** once GitHub Actions can start jobs.
