# Stardust Supabase Storage Quota Audit

**Date:** 2026-12-08  
**Branch:** `feature/supabase-free-premium-design`  
**Scope:** Read-only inspection of the current `main` branch sync implementation and the Supabase usage figures supplied by the project owner.

## Observed usage

The Supabase dashboard figures supplied in the conversation were:

- File storage: 1.45 GB / 1 GB (later bucket view: 1.48 GB, 201 objects)
- Egress: 5.47 GB / 5 GB
- Database: 30 MB / 500 MB
- Monthly active users: 1 / 50,000

The bucket `stardust-files` contains the music objects according to the project owner's inspection. The bucket list shows a 50 MB per-object limit; this is not the bucket's aggregate usage.

## Confirmed source-code behaviour

In `index.html` on `main`:

1. `gatherAssets()` reads all rows from IndexedDB store `StardustMusic/audio` and includes every row with a value as a `kind: 'music'` asset.
2. Music objects are uploaded to deterministic paths of the form `<user-id>/music/<encoded-item-id>` using `upload(..., { upsert: true })`.
3. If the previous cloud manifest contains the same `kind|id` and the size and MIME type match, the upload is skipped. This avoids re-uploading unchanged objects during normal saves.
4. `restoreAssets()` downloads a music object only when the local IndexedDB item is missing its Blob and the cloud manifest contains a path. This can contribute to egress when a device/browser has no local copy (for example, first sync or cleared local storage).
5. The inspected sync implementation has no call to Storage `remove()`, no Storage bucket listing for reconciliation, and no cleanup of object paths that disappear from the latest manifest.

## Likely storage accumulation cause

When a music item is removed locally, the next manifest can omit it, but the corresponding object in Supabase Storage is not deleted by the inspected sync code. This leaves orphaned objects behind. Repeated additions/removals over time can therefore cause Storage usage to grow even if the user's current music library is smaller.

This is a strong code-level explanation for storage accumulation, but it does not prove that all 1.48 GB consists of orphaned objects. The 201 objects may include both active and obsolete music files.

## Egress interpretation

The inspected sync path downloads missing music Blobs from Storage to a device. First syncs on additional devices, browser data resets, or app reinstallations can therefore generate egress. The inspected code does not establish that these downloads alone account for 5.47 GB. Storage usage and egress need separate diagnosis.

## Safety constraints

- Do not delete objects manually based only on age, file name, or absence from one device.
- Do not change the existing bucket policies or RLS as part of quota cleanup.
- Before cleanup, build a server-side inventory and compare object paths against every authoritative account manifest, including active devices/accounts and any supported legacy data.
- Prefer a dry-run report listing candidate orphan paths and total bytes. Require explicit review and a recoverable backup before deletion.
- Any future cleanup should be server-side and idempotent; client devices must never be allowed to delete arbitrary Storage objects.
- Preserve user music and focus-loop recordings. Current code stores both in the same `StardustMusic/audio` store and uploads both under `kind: music`; source metadata may distinguish focus-loop recordings.

## Recommended next engineering steps

1. Add a read-only server-side inventory/dry-run process for the bucket and all user manifests. Do not delete anything in the first run.
2. Verify whether the 201 objects correspond to current manifests or include unreferenced paths.
3. Review the current music delete flow and decide how to safely record cloud deletions without breaking multi-device sync.
4. Design server-side garbage collection with a grace period, backup/recovery plan, and audit log.
5. Separately measure Storage downloads and identify whether repeated first-sync/restore events are driving egress.
6. Consider audio size/format limits or optional compression only after measuring current file types and confirming that quality and user-owned recordings are preserved.

## Verification limits

This audit is based on the public repository source and usage details supplied by the project owner. It did not inspect the live Supabase object listing, live manifests, Storage policies, database schema, or request logs. No Storage objects, database rows, policies, or deployed application code were changed.
