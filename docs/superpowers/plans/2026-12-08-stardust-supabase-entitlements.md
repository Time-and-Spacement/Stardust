# Stardust Supabase Entitlements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a server-authoritative entitlement backend on the existing Supabase project without changing existing Auth identities, cloud data, Storage objects, or synchronization behavior.

**Architecture:** Add versioned SQL migrations for private entitlement, role, and rewarded-theme records; enforce ownership with RLS and preserve Premium-only JSON fields with a database trigger after the current data schema is audited. Expose narrow authenticated Edge Functions for entitlement reads and trial initialization; all privileged writes remain server-side.

**Tech Stack:** Supabase Postgres, SQL migrations, Row Level Security, Supabase Edge Functions (Deno/TypeScript), existing Supabase Auth.

**Spec:** `docs/superpowers/specs/2026-12-08-stardust-supabase-free-premium-design.md`

## Global Constraints

- Keep the existing Supabase Auth project, user IDs, `stardust_data` table, `stardust-files` bucket, and current sync merge/CAS behavior.
- New and existing registered accounts receive exactly one 14-day trial; existing accounts start it on their first successful authenticated use after rollout.
- Guests receive no trial; guest theme rewards are handled in the separate rewarded-themes plan.
- Trial expiry returns users to Free without a charge and without deleting Premium-only records.
- The developer role is permanent, server-assigned, ad-free, and independent of trial/subscription dates.
- Client users cannot write entitlement, role, or verified reward records.
- Never put a Supabase secret/service-role key in client code or source control.
- Do not apply migrations to the live project until current RLS, Storage policies, Auth confirmation settings, and a backup/rollback path have been reviewed.

## Review Focus

- An email-confirmation account must not lose trial days before its first valid authenticated session; test sign-up without a session, then first sign-in.
- Concurrent first sign-ins on two devices must create one identical trial window; test two simultaneous initializations.
- An expired trial must not be extended by repeated calls, clock changes, reinstallations, or another device; test idempotency against server time.
- A Free user must not be able to modify another user's entitlement or role; test direct table reads and writes with two JWTs.
- A Free user's unrelated task sync must preserve protected Premium JSON fields; test a mixed payload containing both Free and Premium data.

---

### Task 1: Establish the Supabase security baseline and current data-field map

**Files:**
- Create: `docs/superpowers/audits/2026-12-08-supabase-baseline.md`
- Create: `docs/superpowers/audits/2026-12-08-premium-data-field-map.md`
- Inspect: current Supabase project dashboard; `index.html` cloud-sync block; current Storage and RLS configuration.

**Interfaces:**
- Consumes: the approved design spec and the existing live Supabase project.
- Produces: a documented baseline of current table/storage policies, Auth confirmation settings, migration state, and an exact list of Premium-only data keys and preference keys. No schema changes are made in this task.

- [ ] **Step 1: Record the current live database and Auth configuration**
  - Record the `stardust_data` columns, RLS enabled state, every current policy, Storage bucket policies for `stardust-files`, Auth email-confirmation behavior, and whether a staging project exists.
  - Do not copy secret keys, passwords, or personal credentials into the audit.
- [ ] **Step 2: Map current Premium data fields**
  - Trace the actual read/write paths in `index.html`.
  - For each agreed Premium feature, record its exact JSON key(s), local preference key(s), UI entry point, and whether it is derived or persisted.
  - Explicitly include mood tracker records, blog records, additional categories/lists, language data, audio metadata/assets, themes, and customization.
- [ ] **Step 3: Review the audit**
  - Confirm that every proposed protected key exists in the current data model and that Free task/habit/word sync keys are not accidentally classified as Premium.
  - Expected: both audit files are complete and no live configuration has changed.

### Task 2: Add entitlement, role, and theme-reward database foundations

**Files:**
- Create: `supabase/config.toml`
- Create: `supabase/migrations/<timestamp>_stardust_entitlements.sql`
- Create: `supabase/tests/database/entitlements.test.sql`

**Interfaces:**
- Consumes: Task 1's exact field map and live-policy baseline.
- Produces:
  - `public.stardust_entitlements`: one row per Auth user, with immutable one-time trial start/end and future subscription metadata.
  - `public.stardust_roles`: server-managed role assignments such as `developer`.
  - `public.stardust_reward_sessions`: short-lived, single-use sessions bound to Auth user, theme, provider, hashed nonce, expiry, and consumption state.
  - `public.stardust_theme_unlocks`: selected theme, start/end timestamps, provider, and unique provider transaction ID.
  - SQL helpers `public.stardust_has_premium_access(p_user_id uuid, p_now timestamptz)` and `public.stardust_effective_plan(p_user_id uuid, p_now timestamptz)`.

- [ ] **Step 1: Write failing pgTAP tests**
  - Assert RLS is enabled on all three tables.
  - Assert authenticated users cannot insert, update, or delete entitlement/role/reward rows.
  - Assert a user can read only their own effective entitlement.
  - Assert duplicate provider transaction IDs cannot create duplicate rewards.
  - Assert developer access overrides trial/subscription expiry and Free users do not receive Premium.
- [ ] **Step 2: Run the database tests and confirm they fail**
  - Run: `supabase test db`
  - Expected: failures because the tables, policies, and helper functions do not yet exist.
- [ ] **Step 3: Implement the migration**
  - Use UUID foreign keys to `auth.users(id)`, server timestamps, check constraints, unique provider transaction IDs, and indexes for user/expiry lookups.
  - Enable RLS and create explicit policies; default to deny.
  - Keep subscription fields inert until billing is separately implemented and verified.
- [ ] **Step 4: Run database tests**
  - Run: `supabase test db`
  - Expected: all ownership, RLS, uniqueness, developer precedence, and effective-plan assertions pass.
- [ ] **Step 5: Commit**
  - Commit message: `feat: add secure Stardust entitlement tables`.

### Task 3: Implement atomic one-time trial initialization and entitlement reads

**Files:**
- Create: `supabase/functions/_shared/entitlements.ts`
- Create: `supabase/functions/get-entitlements/index.ts`
- Create: `supabase/functions/get-entitlements/index.test.ts`
- Modify: `supabase/migrations/<timestamp>_stardust_entitlements.sql` only if a tested database function is required.

**Interfaces:**
- Consumes: Task 2's tables and helpers.
- Produces:
  - `getEffectiveEntitlement(userId: string, now: Date)` returning `{ plan: "developer" | "premium" | "trial" | "free", isDeveloper: boolean, trialStartedAt: string | null, trialEndsAt: string | null, serverTime: string }`.
  - Authenticated Edge Function `get-entitlements`, returning the same effective state for the verified caller.
  - Atomic one-time trial initialization for registered, non-anonymous Auth users only.

- [ ] **Step 1: Write failing Deno tests**
  - Test new registered account: trial is exactly 14 days.
  - Test pre-existing account: first post-rollout authenticated call starts exactly one 14-day trial.
  - Test email-confirmation sign-up without a session: no trial clock starts until valid sign-in.
  - Test anonymous Auth user: no trial.
  - Test repeated and concurrent calls: same trial dates are returned.
  - Test expired trial: effective plan is Free and no new trial is created.
  - Test developer role: permanent developer plan even when trial dates are expired.
- [ ] **Step 2: Run tests to confirm failure**
  - Run: `deno test supabase/functions/get-entitlements/index.test.ts`
  - Expected: FAIL because the function and shared entitlement logic are not implemented.
- [ ] **Step 3: Implement shared entitlement resolution**
  - Use verified JWT claims for caller identity; never accept a user ID supplied in the request body.
  - Use a database transaction/unique row plus conflict-safe insert to initialize the trial once.
  - Use server time only; do not accept client timestamps.
  - Keep anonymous users out of the trial path.
- [ ] **Step 4: Implement the Edge Function**
  - Require a valid Supabase Auth JWT.
  - Return only the caller's effective entitlement and server time.
  - Keep service-role access inside the function environment and apply explicit caller ownership filters.
- [ ] **Step 5: Run tests and commit**
  - Run: `deno test supabase/functions/get-entitlements/index.test.ts`
  - Expected: all trial, concurrency, guest exclusion, expiry, and developer tests pass.
  - Commit message: `feat: add server-authoritative Stardust trial state`.

### Task 4: Protect Premium-only JSON data without breaking ordinary sync

**Files:**
- Modify: `supabase/migrations/<timestamp>_stardust_entitlements.sql`
- Create: `supabase/tests/database/premium-data-guard.test.sql`
- Modify later in the website plan: `index.html` cloud-sync code only if the tests show a client merge adjustment is required.

**Interfaces:**
- Consumes: Task 1's exact Premium field map and Task 2's entitlement helpers.
- Produces: a `BEFORE INSERT OR UPDATE` trigger on `public.stardust_data` that preserves protected Premium JSON keys for users without effective Premium access, while allowing unrelated Free data to sync.

- [ ] **Step 1: Write failing database tests**
  - A Free user cannot create protected Premium fields in a new cloud row.
  - A Free user cannot overwrite or delete already stored Premium fields.
  - A Free user can update tasks, habits, words, points, and other mapped Free fields in the same JSON payload.
  - A trial/Premium/developer user can update their own Premium fields.
  - One user cannot affect another user's row.
- [ ] **Step 2: Run tests to confirm failure**
  - Run: `supabase test db`
  - Expected: the current unguarded JSON write path fails the new protection assertions.
- [ ] **Step 3: Implement the trigger using the audited key map**
  - For Free writes, restore protected keys from OLD row on UPDATE and strip/reject them on INSERT.
  - Do not reject an entire mixed payload merely because it contains stale local Premium fields; preserve server values and allow ordinary Free fields to save.
  - Do not modify the existing compare-and-swap merge contract.
- [ ] **Step 4: Run all database tests**
  - Run: `supabase test db`
  - Expected: Premium fields remain unchanged for Free users while Free sync fields continue to update.
- [ ] **Step 5: Commit**
  - Commit message: `fix: protect Stardust premium data in cloud sync`.


### Task 5: Publish a server-controlled minimum client version policy

**Files:**
- Create: `supabase/functions/get-app-policy/index.ts`
- Create: `supabase/functions/get-app-policy/index.test.ts`
- Configure: Supabase function environment values `MIN_WEB_VERSION`, `CURRENT_WEB_VERSION`, and `WEB_UPDATE_URL`.

**Interfaces:**
- Consumes: server-managed Supabase function configuration.
- Produces: public read-only Edge Function `get-app-policy` returning `{ minimumWebVersion: string, currentWebVersion: string, updateUrl: string }`. It accepts no user-supplied policy values and grants no elevated access.

- [ ] **Step 1: Write failing Deno tests**
  - Configured valid versions and update URL are returned unchanged.
  - Missing or malformed configuration returns a safe error response and never silently lowers the minimum version.
  - Request parameters cannot override any policy field.
  - The endpoint exposes no secrets or user-specific data.
- [ ] **Step 2: Run tests to confirm failure**
  - Run: `deno test supabase/functions/get-app-policy/index.test.ts`
  - Expected: FAIL because the policy endpoint does not exist.
- [ ] **Step 3: Implement the public policy endpoint**
  - Read only the three server-side environment values.
  - Keep the function read-only and do not require a user session; the stale client must be able to learn where to update.
  - Validate version strings and HTTPS update URL before responding.
- [ ] **Step 4: Run tests and commit**
  - Run: `deno test supabase/functions/get-app-policy/index.test.ts`
  - Expected: all configuration, validation, and no-client-override tests pass.
  - Commit message: `feat: publish Stardust minimum client version policy`.

## Execution gates

- Do not apply migrations to production until the live baseline is reviewed, a backup exists, and the same migration/test sequence passes in an isolated Supabase project.
- The developer Auth UUID must be confirmed through a trusted dashboard path before assigning the developer role. Do not request or store the account password.
- The rewarded-theme session and webhook implementation is in the separate rewarded-themes plan.
- The website UI and update policy are in the separate website plan.
- Android work starts only after the website flow is verified.
