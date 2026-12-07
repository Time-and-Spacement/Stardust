# Mood Tracker Illustrations — Design

Date: 2026-12-07
Status: Updated 2026-12-07 — pastel emotion faces implemented; live browser verification pending

## Intent

Replace every standard emoji currently used inside Stardust's mood and wellbeing tracker with original, hand-drawn-style SVG illustrations. Emotion icons use the supplied reference's round pastel face style in both worlds, with cosmic or forest palette accents. Scale and wellbeing-state illustrations retain their existing cosmic-character and forest-animal styles. Preserve the user's existing mood history and all existing data semantics.

## Goals

- Provide a round pastel face illustration for each of the 15 current emotions, plus two legacy labels retained for historical entries, in both cosmic and forest themes.
- Provide distinct illustrations for each of the three wellbeing scales (emotional, physical, moral), for all five levels, in both visual worlds.
- Reuse the same illustration mapping in the daily check-in, saved-history rows, and mood-related statistics.
- Remove standard emoji glyphs from the entire mood tracker, including its heading, drawer heading, scale choices, history, and mood-related chart labels.
- Keep labels readable and controls usable at mobile sizes, with accessible names and keyboard-operable choices.
- Adapt face colours and accents to the four existing themes: cosmic-dark, cosmic-bright, nature-dark, and nature-bright.
- Keep the existing mascot illustration style for the three wellbeing scales and three wellbeing states.

## Non-goals

- Do not change the meanings or Russian labels of emotions and scale levels.
- Do not change the saved `data.moodEntries` structure, date handling, save flow, cloud sync, or historical records.
- Do not redesign unrelated statistics cards or remove emoji/icons elsewhere in Stardust.
- Do not change the existing scale or wellbeing-state mascot artwork.
- Do not add a third-party illustration, icon, or UI dependency.

## Constraints and current implementation

- The tracker is created in an inline IIFE in `index.html` around lines 1332–1344.
- Emotion records currently store Russian labels, not emoji; scale records store the existing values 1–5. This allows the visual layer to change without migrating user data.
- The three scales are currently native selects. Since SVG cannot be reliably embedded inside native option rows, their visible controls must become custom, accessible choice cards while preserving the same underlying values and blank/unmarked state.
- Mood history is rendered by `renderMoodStats()` in the same IIFE. A later statistics patch also includes a mood chart label.
- Theme family is available through `document.documentElement.dataset.stardustTheme`: `cosmic-dark`, `cosmic-bright`, `nature-dark`, `nature-bright`. The two themes in each family should share illustration subjects while using theme-aware colors.
- Existing Node test infrastructure uses `node --test`; current tests are in `tests/media-session.test.mjs`.

## Approaches considered

1. **SVG sprite with reusable symbols (chosen).** Store the illustrations as named SVG symbols in one local asset, then render the matching symbol with inline `<svg><use>`. This keeps the artwork crisp, light, reusable across check-in and history, and avoids network requests or runtime image generation.
2. **Separate SVG file per illustration.** Gives each drawing an independent file, but creates many files and repetitive loading/markup for 70 variants.
3. **Raster illustrations.** Could support painterly artwork, but increases asset size and makes crisp scaling and theme palette adaptation harder.

The SVG sprite is chosen because Stardust already uses inline SVG and has four theme variants; a local sprite is the simplest maintainable option without adding dependencies.

## Design decisions

- Add one local asset: `assets/mood-illustrations.svg`.
- Add the sprite to the service worker precache list in `sw.js` and bump the PWA cache version so installed copies receive the asset with the updated page.
- Include 70 symbols:
  - 17 emotion labels (15 current plus two legacy labels) × 2 worlds (cosmic and nature) = 34;
  - 3 scales × 5 levels × 2 worlds = 30;
  - 3 wellbeing states × 2 worlds = 6.
- Use stable IDs such as `emotion-joy-cosmic`, `emotion-joy-nature`, `scale-mood-1-cosmic`, and `scale-mental-5-nature`; retain all existing IDs so saved history and UI mappings continue to resolve.
- Emotion illustrations use the uploaded reference as the visual direction: simple round pastel faces, small expressive eyes, a clear mouth, soft cheek colour, and a few tiny decorative marks. Avoid alien bodies, animal ears, props, or complex scenes in emotion icons. Both worlds use this same face language; their pastel fills and theme-coloured outlines distinguish the cosmic and forest palettes.
- The three wellbeing scales and three wellbeing states retain their existing cosmic character and forest-animal mascot illustrations. Scale illustrations communicate progression through their existing scene, posture, light, or activity.
- Use theme-family CSS variables for face outlines and accents so dark and bright versions remain legible without duplicating all artwork; use soft emotion-specific pastel face fills.
- Keep existing Russian text labels next to the illustrations. The illustration is supplementary, not the only label.
- Replace the three native selects with accessible custom choices, retaining the same selected values and empty value when the user chooses “Не отмечать”. Saving continues to write `mood`, `body`, and `mental` as the same strings used today.
- In the history rows, show the matching round-face emotion and existing scale/state SVGs. In mood-related charts, use the relevant scale illustration where there is room; otherwise use a plain text label and the same visual palette, never an emoji.
- Remove the moon glyph from the tracker and mood-statistics headings. Leave unrelated Stardust iconography unchanged.

## Accessibility and responsive behaviour

- Every SVG shown with adjacent text is decorative (`aria-hidden="true"`); any icon-only use must have a meaningful accessible label.
- Choice cards must be reachable and operable by keyboard, expose selected state, and retain visible focus styling.
- Artwork must not obscure labels, overflow the drawer, or make the mobile check-in substantially taller than necessary. Use consistent compact illustration sizes and allow the emotion choices to wrap.

## Builder check

A separate reviewer agent is not available in this environment, so the design was reviewed against the current implementation directly. One important delivery detail was added: the SVG sprite must be precached by the service worker, because the current PWA cache list only precaches the HTML and core app assets. No unanswered product decisions remain; exact illustration subjects and SVG path construction are implementation details.

## Verification

- Add Node tests for the 70-symbol inventory, round-face structure for all 34 current/legacy emotion variants, unchanged mascot artwork for scales and states, theme selection mapping, unchanged stored field names/values, and absence of emoji glyphs in mood-tracker UI and mood-related statistics.
- Run the full Node test suite and parse every inline script in `index.html`.
- Inspect the final diff to ensure only the tracker UI/assets/tests and the PWA cache version changed.
- Report separately what was verified in code/CI and what still requires checking in a real browser or installed PWA.
