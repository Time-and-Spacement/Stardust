# Stardust Free/Premium on Supabase — Design

**Date:** 2026-12-08  
**Status:** Draft for owner approval  
**Target:** Website first; Android app after the website flow is verified

## Intent

Add a server-authoritative Free/Premium system to Stardust without replacing the existing Supabase Auth, `stardust_data` cloud storage, Storage bucket, or cross-device synchronization. The purpose is to make access rules consistent across website and app, protect Premium entitlement from client-side tampering, preserve user data on downgrade, and provide a permanent developer entitlement for the owner's account.

## Goals

- Keep existing accounts, passwords, user IDs, cloud data, stored media, and synchronization intact.
- Give newly registered accounts a one-time 14-day Premium trial.
- Give accounts created before rollout the same one-time 14-day trial, beginning at their first successful authenticated use after the rollout.
- Keep guest accounts Free, without a trial.
- Downgrade expired trials to Free automatically; never create a paid subscription or charge automatically.
- Preserve Premium-only data and preferences after downgrade; restore access if Premium is later activated again.
- Make the developer role permanent, server-assigned, and independent of trial/subscription dates.
- Show ordinary ads only to Free users (including guests); show no ordinary ads to trial, Premium, or developer users.
- Offer one chosen Premium theme for 24 hours after a completed, server-verified rewarded ad. No other Premium feature is ad-unlockable.
- Require an online old client to update before it can continue using cloud-backed features after the minimum-supported-version policy changes, while preserving offline/local data.
- Enforce authorization on the server and database, not only by hiding interface controls.

## Non-goals for this phase

- No migration from Supabase to Firebase or to another backend.
- No Google Play Billing implementation, subscription pricing, or automatic payments in this phase. Keep server fields ready for a later verified subscription source.
- No promo codes or hidden client-side developer button.
- No deletion of Premium data when a trial/subscription expires.
- No Android release or changes to the separate Android branch until the website implementation has been tested.
- No live ad serving until the adult account holder has completed the relevant publisher setup and the required privacy/consent and audience settings are confirmed.

## Approaches considered

1. **Extend the existing Supabase project (selected).** Keep Supabase Auth, data, Storage and sync. Add private entitlement/role tables, database policies/functions, and authenticated Edge Functions. This avoids account migration and preserves existing user IDs and data.
2. **Move the full backend to Firebase.** Rejected because it would require migrating accounts, data and stored files, mapping Supabase user IDs to Firebase IDs, and handling password reauthentication/reset. It adds risk without solving a need the existing Supabase project cannot address.
3. **Store Premium flags only in the browser or in the existing user-editable JSON.** Rejected because a user could change local storage or issue their own database update and grant themselves an apparent Premium state.

## Architecture

### 1. Server-authoritative entitlement records

Add private tables through versioned SQL migrations:

- `stardust_entitlements`: one row per Supabase Auth user. Stores the one-time trial start/end, subscription source/status/expiry placeholders for later billing, and timestamps.
- `stardust_roles`: server-managed role assignments such as `developer`. Client users may read only their own effective role if needed; they cannot insert, update, or delete role records.
- `stardust_reward_sessions`: short-lived, single-use reward attempts bound to a verified Auth identity (registered or anonymous), selected theme, provider, and hashed nonce. Expired/consumed sessions cannot be reused.
- `stardust_theme_unlocks`: records a theme ID, start/end timestamps, provider, and unique provider transaction ID for each verified rewarded-ad grant. A replayed provider transaction must never grant a second reward.

All client writes to entitlement and role tables are denied by RLS. A user can never set `is_premium`, `developer`, a trial date, or an ad reward by editing local storage, JavaScript, or their normal `stardust_data` JSON.

### 2. Server functions

Use authenticated Supabase Edge Functions and narrowly scoped database functions:

- `get-entitlements`: returns the caller's effective plan, developer flag, trial dates, active subscription state, active theme unlock, and server time. It may initialize an eligible account's trial exactly once.
- `create-theme-reward-session`: creates a short-lived, single-use reward attempt bound to the selected theme and either a registered user's verified identity or a Supabase anonymous Auth identity created only when a guest requests a reward. Guest users must not be forced to register to claim a theme reward. The anonymous identity must remain separate from local guest data and must never initialize a Premium trial.
- `ad-reward-webhook`: provider-specific callback. It verifies the provider's signature, timestamp, transaction ID, expected ad unit and reward-session nonce before recording a 24-hour theme unlock. It is not callable as a client-side grant endpoint.
- `get-app-policy`: returns the minimum supported client version/build and update policy.
- Future billing webhook/verification functions can update subscription fields only after Google Play purchase validation is designed and approved.

Authenticated functions must validate the Supabase user JWT. Any elevated server key stays in Supabase secrets and is never placed in the website, PWA, Android package, or Git repository. Service-role operations must use the authenticated caller ID from verified claims and explicit ownership filters.

### 3. Trial rules

- A new account receives one 14-day trial after registration is successfully completed and the account first has a valid authenticated session.
- An account created before rollout receives one 14-day trial the first time it successfully authenticates against the updated application.
- Trial creation is atomic and idempotent. Repeated calls, reinstallations, other devices, or repeated onboarding cannot restart it.
- Guests receive Free access and no trial.
- At expiry, effective access becomes Free without a charge and without creating a subscription.
- A later verified Premium subscription can restore access; trial dates remain unchanged.
- Developer accounts bypass trial and subscription expiry checks.

The exact definition of completed registration (especially accounts requiring email confirmation) will be implemented so a user does not lose trial time before they can first sign in.

### 4. Developer role

- The developer role is stored only in `stardust_roles` and is assigned manually by the project owner through a trusted Supabase administrative path.
- No public self-claim endpoint, secret button, promo code, or client-editable flag exists.
- The developer role grants all current and future Premium features, disables ordinary ads, and never expires.
- The developer's Supabase Auth user ID must be confirmed before assigning the role. No password, service key, or other credential is needed in the repository.

### 5. Effective plan and feature gates

The server returns one effective access state with this precedence:

1. Developer
2. Active verified Premium subscription (when billing is added)
3. Active 14-day trial
4. Active verified 24-hour theme unlock (theme only; not full Premium)
5. Free

The client uses the returned state to render controls, but client checks are presentation only. Any server-backed Premium operation must independently enforce the same entitlement. The implementation must audit the current `stardust_data` sync path and map Premium-only fields before deciding whether a database trigger or a guarded server write path is needed. It must not break the existing merge/CAS synchronization behavior.

The agreed feature matrix remains:

- Free: core tasks, habits, lists, basic notes/categories, reading and translation tools, word cards, core Focus, and the base light cosmic theme.
- Premium: advanced statistics, emotion tracker, additional themes and visual customization, “Мой блог”, additional categories/lists and their styling, multiple study languages, additional language-learning games/tools, transfer of highlighted text words into cards, personal audio uploads in Focus, online song search, and no ordinary ads.
- Free retains all existing Premium-only records and preferences. Restricted features become unavailable/read-only as appropriate; no stored records are deleted.
- A 24-hour rewarded theme unlock grants only the selected theme. It does not grant statistics, tracker, languages, blog, lists, audio upload, song search, or ad-free status.

The precise mapping between these feature names and the current data fields/UI controls is an implementation-audit task, not an assumption.

### 6. Advertising and rewarded themes

- Ordinary ads are limited to small, unobtrusive placements; no fullscreen/interstitial ads, autoplay, or intrusive popups.
- Free guests and Free registered accounts may see ordinary ads from their first day of use. Registered users in their 14-day Premium trial, active Premium subscribers, and developer accounts do not see ordinary ads.
- Guests may claim the 24-hour theme reward from their first day; they do not receive a Premium trial. The trial is an account-registration benefit, not a prerequisite for watching rewarded ads.
- A completed 30-second rewarded video may unlock one chosen Premium theme for 24 hours.
- A client-side callback alone is not sufficient proof of a reward. The chosen provider must offer a server-verifiable signed callback for the relevant platform. Android AdMob supports server-side verification; the web provider must also provide a verifiable server callback or the web reward feature must remain disabled until a suitable provider is chosen.
- Every callback is signature-checked and idempotent by provider transaction ID. No reward is granted for an ad that was skipped, failed, or whose callback cannot be verified.
- Guest rewards use Supabase anonymous Auth, created only when a guest requests a reward; the verified anonymous Auth subject is the reward owner. Do not upload or merge local guest data into the anonymous account or a later registered account. Apply server-side per-identity limits and provider fraud controls. Clearing browser storage can create a new anonymous identity, so do not claim that identity resets can be made impossible.
- Provider account setup, publisher approval, ad-unit IDs, privacy/consent configuration, and age/audience treatment are external prerequisites. These values must be supplied through provider dashboards/Supabase secrets, never hardcoded as credentials.
- No ad provider is treated as approved merely because the integration code exists.

### 7. Client update policy

- Publish a server-controlled minimum supported version/build.
- When an older online client detects that it is below the minimum, show a blocking update screen before cloud-backed use and guide the user to the current website/app update.
- If offline, do not erase or lock local data. Keep local data accessible/exportable and apply the update check when connectivity returns.
- Bump the PWA service-worker cache version with each website release that changes the client.
- Test the update path on a stale cached PWA as well as a fresh browser session.

### 8. Security and data preservation

- Audit the existing RLS policies for `stardust_data` and `stardust-files` before changing access behavior; the current repository does not contain the live Supabase policy configuration.
- Never put a Supabase secret/service-role key in client code or source control.
- Enable RLS on new tables; deny client writes to entitlements, roles, and verified reward records.
- Verify that each signed-in user can read only their own entitlement and reward state.
- Make reward callbacks idempotent and reject expired/replayed nonces and transaction IDs.
- Do not trust client-supplied plan names, trial timestamps, reward completion, theme expiry, or user IDs.
- Back up and test migrations before applying them to the live Supabase project.
- Preserve the existing `stardust_data` schema and sync merge semantics unless a separately tested change is required.

## Rollout sequence

1. **Access and baseline audit:** inspect live Supabase RLS policies, Storage policies, Auth confirmation settings, project migration state, and current data model. Confirm the developer account's Auth user ID using a trusted dashboard path.
2. **Backend foundation:** add SQL migrations, entitlement/role/reward tables, RLS policies, trial initialization, and authenticated entitlement functions. Test against a staging project or isolated test users first.
3. **Website feature gates:** map current controls/data fields, add server-backed entitlement loading, apply feature gates, preserve data on downgrade, and test sync across two devices.
4. **Update enforcement:** add server policy/version check and stale-PWA update handling, with offline data preservation.
5. **Ads:** configure approved provider(s), implement ordinary ad placements, and add rewarded-theme callbacks only where server-side verification is available.
6. **Verification and release:** regression-test guest, old account, new account, expired trial, developer, theme reward, offline mode, RLS isolation, and sync. Deploy the website only after the checks pass.
7. **Android:** port the verified entitlement and ad integrations to the Android branch; do not assume PWA changes automatically update a separate native build.

## Acceptance criteria

- Existing users retain the same Supabase Auth identity and all cloud data/files.
- Existing users get exactly one 14-day trial beginning at first authenticated use after rollout.
- New users get exactly one 14-day trial after completed registration.
- Guests never receive the trial, but may watch rewarded ads and receive the selected theme for 24 hours from their first day.
- Trial expiry returns users to Free with no charge and no data deletion.
- Editing local storage, client JavaScript, or the user's own `stardust_data` JSON cannot create a Premium/developer entitlement or a theme reward.
- A user cannot read or alter another user's entitlement, role, or reward record.
- Developer access is permanent, cross-device, ad-free, and cannot be self-assigned.
- Theme reward is granted only after a valid, non-replayed server-verified ad callback and expires after 24 hours.
- Existing two-way sync, point calculations, habit deletion, language data, audio metadata, and local media remain intact.
- Stale online clients are directed to update; offline local data remains available.
- Website checks pass before Android work begins.

## Open decisions for implementation

1. How to implement a secure guest identity for rewarded ads without requiring registration, while keeping guest data separate from registered-account data. Supabase anonymous Auth is one candidate; verify compatibility with the current guest-mode implementation before choosing.
2. Whether a second rewarded ad may extend/replace an already-active theme unlock, or whether only one active unlock is allowed and another ad becomes available after expiry. Proposed default: one active unlock at a time; no stacking or early replacement.
3. The adult account holder must choose/complete the publisher account and the web/native ad products. Until a provider with server-verifiable web reward callbacks is confirmed, rewarded theme access on the website remains disabled rather than trusting a spoofable browser event.

## External references

- Supabase Edge Function authentication: https://supabase.com/docs/guides/functions/auth
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase secret handling: https://supabase.com/docs/guides/functions/secrets
- Google AdMob rewarded-ad server-side verification: https://developers.google.com/admob/android/ssv
- Google Publisher Tag rewarded web ads: https://developers.google.com/publisher-tag/samples/display-rewarded-ad
- Google AdSense age requirement: https://support.google.com/adsense/answer/14230
