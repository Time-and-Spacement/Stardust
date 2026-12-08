# Stardust Website Free/Premium Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate server-backed Free, trial, Premium, and developer states into the Stardust website while preserving user data, current two-way sync, and offline access.

**Architecture:** Keep the existing single-page website and current Supabase client; expose a narrow entitlement interface from the existing cloud-sync module and put plan resolution/UI policy in a focused new script. Add feature guards to the actual actions, not just visual hiding, and coordinate Free sync with the database Premium-data guard. Add a server-controlled minimum client version and safe stale-PWA update flow.

**Tech Stack:** Existing HTML/CSS/JavaScript, Supabase JS v2, Supabase Edge Functions, Node 22 built-in test runner, PWA service worker.

**Spec:** `docs/superpowers/specs/2026-12-08-stardust-supabase-free-premium-design.md`

## Global Constraints

- Website first; do not modify the separate `android-native-app` branch in this plan.
- Preserve existing Auth identities, local data, cloud data, files, merge behavior, and compare-and-swap synchronization.
- New and pre-existing registered accounts receive one 14-day trial; pre-existing accounts start on first successful authenticated use after rollout.
- Guests receive no trial and may use Free features from day one.
- Trial/Premium/developer users see no ordinary ads; Free registered users and guests may see only small, unobtrusive placements.
- Expired trials become Free without payment, auto-charge, or data deletion.
- Premium-only data and preferences remain stored and return when Premium is reactivated.
- A rewarded theme unlock grants only one selected theme for 24 hours; it never grants other Premium features or ad-free status.
- Offline local data must remain accessible and exportable when an update is required.
- Bump the service-worker cache version for each client release.

## Review Focus

- A user with a cached stale PWA who goes offline must retain local access/export; test the stale client offline before and after reconnecting.
- A Free user with old Premium data must retain it through sync and downgrade; test mixed local/cloud snapshots.
- A user whose trial expires while the page is open must lose Premium access at server-authoritative expiry, not keep it indefinitely from cached UI state.
- A user with multiple devices must see the same registered-account entitlement after refresh; test two browser contexts.
- A failed entitlement endpoint or network outage must not grant Premium; test timeout, 401, and 5xx paths while leaving local data accessible.

---

### Task 1: Add a tested website entitlement client boundary

**Files:**
- Create: `assets/js/stardust-entitlements.js`
- Modify: `index.html` around the existing Supabase cloud-sync IIFE and script includes.
- Create: `tests/entitlements-client.test.mjs`

**Interfaces:**
- Consumes: backend `get-entitlements` response from the Supabase entitlements plan.
- Produces:
  - `window.__stardustEntitlements.refresh(): Promise<EntitlementState>`
  - `window.__stardustEntitlements.current(): EntitlementState`
  - `window.__stardustEntitlements.can(feature: string): boolean`
  - `window.__stardustEntitlements.onChange(callback: (state: EntitlementState) => void): () => void`
  - Entitlement state shape: `{ plan, isDeveloper, trialStartedAt, trialEndsAt, themeUnlock, serverTime, loaded }`.

- [ ] **Step 1: Write failing Node tests**
  - Mock the existing Supabase client boundary and assert `refresh()` invokes `get-entitlements`.
  - Assert a failed/expired/missing response never returns Premium.
  - Assert an already-open page refreshes entitlement at expiry and immediately removes Premium access using server time.
  - Assert two browser contexts for the same registered account receive the same plan and trial dates.
  - Assert `can("theme:<id>")` recognizes only an active selected theme reward; `can("statistics")`, `can("emotion-tracker")`, and other Premium features remain false for a theme-only reward.
  - Assert developer, active trial, active Premium, and Free states resolve in the agreed precedence.
- [ ] **Step 2: Run the tests and confirm failure**
  - Run: `node --test tests/entitlements-client.test.mjs`
  - Expected: FAIL because the entitlement client does not exist.
- [ ] **Step 3: Expose the existing Supabase client safely**
  - In the existing cloud-sync IIFE, expose only the existing client and current session access needed by the entitlement module; do not create a second independently configured Supabase client.
  - Preserve all current `saveCloud`, `initialSync`, `watchCloud`, and auth-listener behavior.
- [ ] **Step 4: Implement the entitlement client**
  - Invoke the authenticated `get-entitlements` Edge Function.
  - Keep state in memory; never trust a plan flag from localStorage or `stardust_data`.
  - Refresh after auth changes, tab visibility restoration, and before Premium-only actions; use server time for expiry decisions.
  - If the endpoint is unavailable, fail closed for Premium but do not block Free/offline local data.
- [ ] **Step 5: Run tests and commit**
  - Run: `node --test tests/entitlements-client.test.mjs`
  - Expected: all entitlement precedence, feature-scope, and failure-path tests pass.
  - Commit message: `feat: add Stardust website entitlement client`.

### Task 2: Apply feature gates and preserve Premium data

**Files:**
- Modify: `index.html` UI markup and existing feature action handlers.
- Modify: `assets/js/stardust-entitlements.js`
- Create: `tests/premium-feature-gates.test.mjs`

**Interfaces:**
- Consumes: `window.__stardustEntitlements.can(feature)`.
- Produces: a single feature-key map and consistent `requireFeature(feature, action)` guard used by Premium-only entry points.

- [ ] **Step 1: Write failing feature-gate tests**
  - Assert the base light cosmic theme, core tasks, habits, main lists, basic notes, reading/translation, cards, and core Focus remain Free.
  - Assert advanced statistics, emotion tracker, “Мой блог”, extra themes/customization, additional categories/lists, multiple study languages, Premium games/tools, highlighted-word transfer, personal audio uploads, and online song search require Premium.
  - Assert a theme reward unlocks only the chosen theme.
  - Assert hidden controls cannot be invoked through their action handlers as a Free user.
- [ ] **Step 2: Run tests and confirm failure**
  - Run: `node --test tests/premium-feature-gates.test.mjs`
  - Expected: FAIL until the feature map and action guards are implemented.
- [ ] **Step 3: Build the feature map from the live code**
  - Use the field map from the backend baseline audit.
  - Add guards to the actual create/edit/upload/search handlers; hiding a button alone is not authorization.
  - Keep editing/reordering the two base note categories Free; only user-created extra categories and “Мой блог” are Premium.
  - Keep the existing Free language cards, text reading, highlighting, and translation actions available.
- [ ] **Step 4: Implement downgrade and reactivation behavior**
  - On downgrade, hide or make Premium-only views read-only as agreed, revert the active appearance to the base light cosmic theme, and retain every Premium record/preference.
  - On reactivation, restore the saved theme, tracker, blog, categories, lists, and other Premium data without migration or data recreation.
  - For a Free user's cloud sync, merge current Free changes while preserving server-side Premium fields protected by the database trigger; do not discard local data.
- [ ] **Step 5: Run tests and commit**
  - Run: `node --test tests/premium-feature-gates.test.mjs`
  - Expected: all Free/Premium feature matrix and data-retention tests pass.
  - Commit message: `feat: gate Stardust website premium features`.

### Task 3: Add Free ad placements and the temporary theme UI boundary

**Files:**
- Create: `assets/js/stardust-ads.js`
- Modify: `index.html` ad placement containers and theme picker.
- Create: `tests/ad-visibility.test.mjs`

**Interfaces:**
- Consumes: the current entitlement state and provider integration interface from the separate rewarded-themes plan.
- Produces: ordinary ad placement visibility rules and a theme-only reward entry point. This task must not implement an unapproved provider or grant a reward from a browser event.

- [ ] **Step 1: Write failing ad visibility tests**
  - Guests and Free registered accounts show only the approved small placements.
  - Active trial, Premium, and developer accounts show no ordinary ads.
  - A theme-only reward does not disable ordinary ads.
  - No fullscreen/interstitial, autoplay, or intrusive popup placement is introduced.
- [ ] **Step 2: Run tests and confirm failure**
  - Run: `node --test tests/ad-visibility.test.mjs`
  - Expected: FAIL until placement policy is implemented.
- [ ] **Step 3: Add placement containers and policy**
  - Keep ad rendering isolated from core task controls and content editing.
  - Hide ordinary ads when the effective plan is trial, Premium, or developer.
  - Keep rewarded theme UI disabled until a provider with server-verifiable web callbacks is selected and configured.
- [ ] **Step 4: Run tests and commit**
  - Run: `node --test tests/ad-visibility.test.mjs`
  - Expected: all ad visibility and placement restrictions pass.
  - Commit message: `feat: add Stardust free-tier ad placements`.

### Task 4: Add server-controlled minimum-version enforcement and safe PWA updates

**Files:**
- Create: `assets/js/stardust-update-policy.js`
- Modify: `index.html`
- Modify: `sw.js` (bump `stardust-pwa-v98` to the next unique cache name on release).
- Modify: `tests/media-session.test.mjs`
- Create: `tests/update-policy.test.mjs`

**Interfaces:**
- Consumes: authenticated/public `get-app-policy` response from the backend plan, with `minimumWebVersion`, `currentWebVersion`, and `updateUrl`.
- Produces: an update policy that blocks cloud-backed use for stale online clients but never erases or locks offline local data.

- [ ] **Step 1: Write failing update-policy tests**
  - Current client at/above minimum version: no blocking update screen.
  - Stale online client: block cloud-backed operations and show update guidance.
  - Stale offline client: allow local read/write/export and defer enforcement until connectivity returns.
  - Missing policy or server outage: do not erase local data; show a non-destructive warning and retry online.
  - Service worker uses a cache name newer than `stardust-pwa-v98`.
- [ ] **Step 2: Run tests and confirm failure**
  - Run: `node --test tests/update-policy.test.mjs tests/media-session.test.mjs`
  - Expected: update policy assertions fail against the current service worker and client.
- [ ] **Step 3: Implement the update policy**
  - Check the policy before cloud-backed use.
  - Never clear localStorage, IndexedDB, local media, or export data because of an outdated version.
  - Keep the offline path usable and retry the policy check on reconnect.
  - Provide a stable update URL for the website/PWA.
- [ ] **Step 4: Bump the PWA cache and run regressions**
  - Update the cache name to a new version, not a reused identifier.
  - Run: `node --test tests/update-policy.test.mjs tests/media-session.test.mjs`
  - Expected: update tests and all existing media-session tests pass.
- [ ] **Step 5: Commit**
  - Commit message: `feat: enforce Stardust minimum web version safely`.

## Release gates

- The backend entitlements plan and Premium-data trigger must be deployed to a staging Supabase project first.
- Test guest, new account, pre-existing account, unconfirmed registration, active trial, expired trial, developer, Free, and Premium states.
- Test two-way sync on two devices, including a Free write containing stale Premium fields.
- Test stale cached PWA online and offline; confirm local data remains accessible/exportable.
- Do not merge to `main` or deploy until the complete website regression suite passes and the user approves release.
- Android implementation is explicitly deferred until the website is verified.
