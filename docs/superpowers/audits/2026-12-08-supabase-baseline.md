# Supabase baseline audit — Stardust

**Date:** 2026-12-08  
**Branch:** feature/supabase-free-premium-design  
**Status:** Partial — repository-side inspection completed; live dashboard baseline remains blocked pending owner-side access.  
**Scope:** Read-only inspection. No Supabase settings, database objects, Storage objects, or deployed website were changed.

## 1. What the repository proves

The current website source on main contains a Supabase client configuration and uses:

- Existing Stardust Supabase project.
- Table: public.stardust_data.
- Columns read by the client: user_id, data, updated_at.
- Bucket: stardust-files.
- Row lookup is scoped to the authenticated session.user.id.
- Updates use user_id plus the previous updated_at value as a compare-and-swap condition; the client retries conflicts. This behavior must be preserved.
- Realtime listens to stardust_data changes filtered by the current user's ID.
- Signup uses Supabase Auth signUp with an email redirect. If signup returns no session, the UI asks the user to confirm the email and then sign in. The first valid session triggers cloud sync.
- The existing client uploads user media to stardust-files and stores a manifest in the data JSON payload.

These observations are from source code only. They do not prove that the live database schema or policies match the client assumptions.

## 2. What cannot be verified from GitHub

The repository does not contain a Supabase CLI project, migrations, Edge Functions, or a checked-in export of the live policies. The following must be inspected in the Supabase dashboard or obtained from a non-secret SQL export before any migration is applied:

| Item | Status |
|---|---|
| Actual stardust_data column types, constraints, indexes | Not verified |
| Whether RLS is enabled on stardust_data | Not verified |
| Every SELECT / INSERT / UPDATE / DELETE policy on stardust_data | Not verified |
| Storage policies for stardust-files | Not verified |
| Whether the bucket is public or private and its size/MIME restrictions | Not verified |
| Auth email-confirmation setting and redirect configuration | Not verified |
| Existing migration history / schema version | Not verified |
| Whether a separate staging Supabase project exists | Not verified |
| Backup/restore point and rollback procedure | Not verified |

No credentials or secret keys are requested or stored in this audit.

## 3. Safety conclusion

Do not apply a migration to the live project yet. First obtain the missing dashboard baseline and confirm a backup/rollback path. In particular, do not replace the current sync path with a direct client write or broad policy: the current merge and compare-and-swap behavior protects existing cross-device data.

## 4. Next owner-side checkpoint

When needed, the project owner or adult account holder can provide screenshots or a non-secret export of:

1. Table editor / SQL definition for stardust_data.
2. All RLS policies for stardust_data.
3. Storage policies and bucket settings for stardust-files.
4. Auth email-confirmation and redirect settings.
5. Confirmation whether a staging project and recent backup exist.

Do not share passwords, service-role keys, secret keys, access tokens, or recovery codes.
