# Stardust Rewarded Themes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let guests and registered Free users unlock one chosen Premium theme for 24 hours after a completed, server-verified 30-second rewarded video, without granting any other Premium feature.

**Architecture:** Create a short-lived reward session on the server, associate it with a verified registered or anonymous Supabase Auth identity, and grant the theme only from a provider-signed server callback. Keep the provider adapter separate from Stardust entitlement logic; do not enable web rewards until the adult account holder selects and configures a provider with server-verifiable callbacks.

**Tech Stack:** Supabase Auth (including anonymous Auth for guests), Supabase Edge Functions, Postgres, Deno/TypeScript, provider-specific rewarded-ad SDK and signed callback.

**Spec:** `docs/superpowers/specs/2026-12-08-stardust-supabase-free-premium-design.md`

## Global Constraints

- Guests receive no 14-day Premium trial, but may watch rewarded ads from their first day.
- Registered users in the 14-day trial do not see ordinary ads; after expiry they are Free and may use rewarded themes.
- Free guests and Free registered users may see ordinary small ad placements.
- A completed 30-second rewarded ad grants only the selected Premium theme for 24 hours.
- A theme reward does not grant statistics, emotion tracking, blog, extra lists/categories, extra languages, audio uploads, song search, or ad-free status.
- Do not trust client-side completion events or client-supplied user IDs.
- Every provider callback must be signature-verified and idempotent by provider transaction ID.
- No live web reward until a server-verifiable web callback provider is selected, approved, and configured by the adult account holder.
- A single active theme unlock is allowed; no stacking or early replacement. Another reward is available after expiry.

## Review Focus

- A guest who clears browser storage may obtain a new anonymous identity; the system must apply provider fraud controls and server-side rate limits without claiming this can be made impossible.
- A callback with an invalid signature, expired nonce, wrong ad unit, or duplicate transaction ID must grant nothing.
- A skipped or failed ad must not grant a theme even if the client reports completion.
- A theme unlock must expire by server time even if the client clock is changed.
- A theme reward must never turn off ordinary ads or unlock unrelated Premium features.

---

### Task 1: Add server-issued identity and reward-session creation

**Files:**
- Create: `supabase/functions/create-theme-reward-session/index.ts`
- Create: `supabase/functions/create-theme-reward-session/index.test.ts`
- Create/modify: `supabase/migrations/<timestamp>_stardust_entitlements.sql` for reward-session nonce/session storage.
- Modify: `assets/js/stardust-ads.js` in the website plan only after backend contract is stable.

**Interfaces:**
- Consumes: the entitlement tables and Edge Function authentication from the Supabase plan.
- Produces:
  - `create-theme-reward-session({ themeId: string })` for an authenticated caller.
  - Server response `{ sessionId: string, nonce: string, expiresAt: string, provider: string }`.
  - Session bound to the JWT subject and selected theme; request body never supplies the user ID.

- [ ] **Step 1: Write failing Deno tests**
  - Registered Free user can create a reward session.
  - Guest identity with Supabase `is_anonymous=true` can create a reward session without receiving a trial.
  - Active trial/Premium/developer user cannot create an ordinary-ad reward session because those users are ad-free.
  - Invalid theme IDs, expired sessions, and multiple concurrent active reward sessions are rejected.
  - Free user cannot create a second reward while a theme unlock is active.
- [ ] **Step 2: Run tests to confirm failure**
  - Run: `deno test supabase/functions/create-theme-reward-session/index.test.ts`
  - Expected: FAIL because reward-session creation is not implemented.
- [ ] **Step 3: Implement guest identity handling**
  - On a guest's first reward attempt, create a Supabase anonymous Auth session using the supported `signInAnonymously()` flow.
  - Keep the anonymous session separate from the user's local Stardust data; do not upload, merge, or overwrite guest data as a side effect.
  - Mark anonymous identities as ineligible for trial initialization.
  - Preserve the local-only guest experience when the user does not request a rewarded theme.
- [ ] **Step 4: Implement reward-session creation**
  - Validate the theme against the server-owned theme allowlist.
  - Bind the session to verified JWT subject, theme ID, short expiry, and one-time nonce.
  - Apply server-side per-identity and provider-supported rate limits.
  - Do not promise protection against all identity resets: clearing browser storage can create a new anonymous identity, so rely additionally on provider fraud controls and conservative server limits.
- [ ] **Step 5: Run tests and commit**
  - Run: `deno test supabase/functions/create-theme-reward-session/index.test.ts`
  - Expected: all identity, eligibility, nonce, and concurrency assertions pass.
  - Commit message: `feat: add secure Stardust theme reward sessions`.

### Task 2: Add provider callback verification and idempotent theme grants

**Files:**
- Create: `supabase/functions/ad-reward-webhook/index.ts`
- Create: `supabase/functions/ad-reward-webhook/index.test.ts`
- Create: `supabase/functions/_shared/reward-provider.ts`
- Create: `supabase/functions/_shared/reward-provider.test.ts`
- Modify: reward migration with unique transaction and session constraints if required.

**Interfaces:**
- Consumes: Task 1 reward sessions and the chosen provider's official signed callback contract.
- Produces:
  - `verifyRewardCallback(request: Request, secrets: ProviderSecrets): Promise<VerifiedReward | null>`.
  - `ad-reward-webhook` that records one 24-hour unlock only after successful signature, nonce, ad-unit, identity, expiry, and transaction validation.

- [ ] **Step 1: Confirm provider prerequisites before coding**
  - The adult account holder selects the ad provider/product for web or Android and completes publisher setup.
  - Read the provider's current official callback/SSV documentation and record the exact signature algorithm, key rotation process, transaction fields, and retry semantics.
  - If the web provider cannot provide a verifiable server callback, keep web rewards disabled and do not substitute a client-side event.
- [ ] **Step 2: Write failing callback tests using provider fixtures**
  - Valid signed callback grants exactly one selected theme for 24 hours.
  - Invalid signature, unknown key ID, stale timestamp, expired nonce, wrong theme, wrong ad unit, mismatched identity, and duplicate transaction ID grant nothing.
  - Callback retries return success without extending or duplicating the reward.
  - Advancing or rolling back the browser clock does not change the server-calculated 24-hour expiry.
  - Client-side completion without a server callback grants nothing.
- [ ] **Step 3: Run tests to confirm failure**
  - Run: `deno test supabase/functions/ad-reward-webhook/index.test.ts supabase/functions/_shared/reward-provider.test.ts`
  - Expected: FAIL until the provider adapter and webhook exist.
- [ ] **Step 4: Implement the provider adapter**
  - Verify signatures using the provider's documented algorithm and public-key rotation mechanism.
  - Validate every required callback field and reject replayed/expired reward sessions.
  - Keep provider secrets in Supabase secrets; never put them in website or Android code.
- [ ] **Step 5: Implement idempotent grant logic**
  - Insert the provider transaction ID under a unique constraint.
  - Grant exactly 24 hours using server time and only the selected theme.
  - Enforce one active unlock; do not stack, extend, or replace it early.
- [ ] **Step 6: Run tests and commit**
  - Run: `deno test supabase/functions/ad-reward-webhook/index.test.ts supabase/functions/_shared/reward-provider.test.ts`
  - Expected: all valid, invalid, replay, and retry cases pass.
  - Commit message: `feat: verify rewarded theme callbacks server-side`.

### Task 3: Connect the website reward experience after provider approval

**Files:**
- Modify: `assets/js/stardust-ads.js`
- Modify: `assets/js/stardust-entitlements.js`
- Modify: `index.html` theme picker and rewarded-ad entry point.
- Create: `tests/rewarded-theme-flow.test.mjs`

**Interfaces:**
- Consumes: `create-theme-reward-session`, the provider's web SDK, `ad-reward-webhook`, and entitlement refresh.
- Produces: a user flow that selects one theme, starts one rewarded video, waits for the server-verified grant, and refreshes the theme entitlement. The browser never grants the reward.

- [ ] **Step 1: Write failing website flow tests**
  - Guest can start the flow without registering; anonymous Auth is created only when needed.
  - Registered Free user can start the flow.
  - Trial/Premium/developer users do not see the reward prompt.
  - Closing/skipping/failing the ad does not unlock the theme.
  - The theme appears only after server entitlement refresh confirms an active reward.
  - Other Premium controls remain locked and ordinary ads remain visible for Free users.
- [ ] **Step 2: Run tests to confirm failure**
  - Run: `node --test tests/rewarded-theme-flow.test.mjs`
  - Expected: FAIL until the provider flow and server refresh are connected.
- [ ] **Step 3: Implement the provider-backed flow**
  - Request a server reward session before showing the ad.
  - Pass only the opaque reward-session nonce/ID required by the provider.
  - Display a pending state while waiting for the signed provider callback to reach the server.
  - Refresh entitlement state and unlock only after the server confirms the active theme.
- [ ] **Step 4: Keep feature disabled if provider verification is unavailable**
  - If provider setup, consent, or callback verification is incomplete, show no active reward claim and grant nothing.
- [ ] **Step 5: Run tests and commit**
  - Run: `node --test tests/rewarded-theme-flow.test.mjs`
  - Expected: all flow and security assertions pass.
  - Commit message: `feat: connect verified Stardust rewarded themes`.

## Release gates

- Do not enable reward UI until the provider's server callback is verified end-to-end in a test environment.
- Do not grant rewards based only on browser SDK events.
- Test guest, registered Free, active trial, Premium, developer, skipped ad, failed ad, duplicate callback, expired session, and changed device clock.
- Provider approval, consent/privacy setup, and publisher account setup are external prerequisites.
- Android-specific SDK integration is deferred until the website entitlement and reward flows are verified.
