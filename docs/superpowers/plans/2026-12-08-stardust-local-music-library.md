# Stardust Local Music Library and Supabase Audio Retirement Plan

**Date:** 2026-12-08  
**Status:** Approved direction; implementation not started  
**Target:** Website first; Android app after website verification  
**Related audit:** `docs/superpowers/audits/2026-12-08-storage-quota-audit.md`

## Goal

Move ordinary song audio out of Supabase Storage and make Stardust read songs from a user-selected local folder, while preserving song metadata, lyrics, playback preferences, and the existing ability to find lyrics online. The existing song named “Pop music” is intentionally retained in Supabase for now.

## User-approved behaviour

- Ordinary audio files remain in a folder selected by the user on their device; Stardust does not upload those audio files to Supabase.
- The website provides a “Connect music folder” flow where supported. Folder access is explicitly granted by the user; Stardust must not silently scan device storage.
- Where folder access is unsupported, provide a file-picker fallback that lets the user select multiple audio files.
- Android later uses the Storage Access Framework folder picker and persistable URI permission.
- Song titles, artists, stable song IDs, ordering, lyrics/text, and playback preferences may sync through the existing account data path.
- Device-specific file handles/URIs remain local and must never be treated as portable cross-device paths.
- On another device, synced song metadata and lyrics remain visible, but audio is marked unavailable until the user connects a folder or selects the corresponding files.
- Users can still paste or import lyrics and use the existing online lyrics search.
- Do not upload normal song blobs to Supabase. Preserve the existing separate Premium policy for personal Focus audio recordings if that feature is later used.
- Do not delete the remaining “Pop music” object as part of this change.

## Critical migration and safety rules

1. **Stop re-uploads before cleanup.** The current client uploads all records from the shared `StardustMusic/audio` IndexedDB store. A website release that disables ordinary-song blob uploads must be deployed before users reconnect the app or re-download their libraries.
2. **Do not remove the legacy cloud restore path until compatibility is tested.** Older clients may still have cloud manifests with `kind: music`. The new client must handle legacy metadata safely and must not delete cloud objects automatically.
3. **No automatic bulk deletion.** Keep all existing cloud objects, including “Pop music”, until a separately reviewed inventory and explicit cleanup plan proves which objects are safe to remove. The current Storage audit is not a complete object/manifest inventory.
4. **Do not silently erase local songs.** Folder disconnect, permission revocation, missing files, browser restart, or account sign-out must not delete local song metadata or lyrics.
5. **No cross-device URI sync.** Do not sync absolute paths, content URIs, FileSystemHandles, Blob URLs, or browser file handles.
6. **Keep Focus audio distinct.** The current store may contain both ordinary songs and Focus recordings. Classify by verified item metadata and preserve Focus recordings under their separately approved Premium policy. Unknown rows must be retained and reported, not guessed to be ordinary songs.
7. **No production deployment without tests.** Website changes must pass the existing Node test suite plus new music-library and sync regression tests. Deploy only after explicit release approval.

## Implementation sequence

### Task 1 — Characterise existing music and lyrics behaviour
- Inspect every read/write path for `StardustMusic/audio`, music manifests, playback, lyrics, online lyrics search, and Focus audio.
- Add tests that distinguish ordinary songs, Focus recordings, lyrics-only records, and unknown legacy records.
- Verify how existing metadata and lyrics are represented before choosing the synced schema.
- Expected: a documented classification table and tests that fail if any record is accidentally discarded.

### Task 2 — Introduce a local music-source abstraction
- Add a small tested abstraction for local file references and metadata.
- Persist browser file/directory handles locally only where the browser supports them and only after explicit user selection.
- Provide multi-file picker fallback.
- Handle permission denied/revoked, moved/deleted files, duplicate filenames, and same-name files with different content.
- Never store a blob URL as a durable identifier.
- Expected: song playback reads the selected local file without uploading it; missing local audio is reported without deleting metadata or lyrics.

### Task 3 — Stop ordinary song audio uploads to Supabase
- Write failing tests first for `gatherAssets`/cloud manifest generation.
- Exclude ordinary song Blobs from Storage uploads.
- Continue syncing portable metadata and lyrics through the established user data path.
- Keep Focus recordings on their explicitly approved path; do not infer their type from folder or filename.
- Ensure legacy manifests are read compatibly and do not trigger a new upload.
- Expected: adding/reopening/syncing an ordinary local song creates no Storage upload; title/artist/lyrics/preferences still sync; Focus recordings are unaffected.

### Task 4 — Preserve playback and lyrics experience
- Keep the existing song list, player controls, playback speed, and text display.
- Keep manual lyrics entry/import.
- Keep existing online lyrics search unchanged and test its entry point and result handling.
- On a device without the audio file, show the song and lyrics with an actionable “connect/select audio” state.
- Expected: lyrics remain available even when the audio file is absent locally.

### Task 5 — Safe transition for existing cloud objects
- Add a read-only compatibility report for legacy music manifest entries and local records.
- Do not delete any Storage object in this task.
- Keep “Pop music” and all other cloud objects intact.
- Once the new client is deployed and verified, prepare a separate dry-run inventory of object paths, references, sizes, and candidate orphan objects.
- Require explicit owner review before any deletion.
- Expected: no object deletion and no surprise loss of legacy audio during rollout.

### Task 6 — Website regression and release
- Run `node --test` for the full repository suite, including existing `tests/media-session.test.mjs`.
- Test first install, existing account, second device, folder permission revoked, missing file, offline use, sign-out/sign-in, and stale PWA cache.
- Confirm website playback, lyrics entry, online lyrics search, existing two-way data sync, task/points sync, habits, and language data remain functional.
- Bump the service-worker cache version.
- Do not merge to `main` or deploy until tests pass and the owner approves release.

### Task 7 — Android port (after website verification)
- Use Android Storage Access Framework folder selection and persistable URI permission.
- Keep audio in the user's shared folder; do not copy it into Supabase.
- Test permission persistence, folder removal, moved/deleted files, and media playback.
- Reuse the same portable song metadata/lyrics model as the website.

## Acceptance criteria

- Ordinary song audio does not upload to Supabase Storage on any supported website sync path.
- Song metadata, lyrics, order, and playback preferences still sync across the account.
- Lyrics can be added manually/imported and found online using the existing feature.
- Songs without a local file remain visible with lyrics and a clear reconnect/select action.
- No local file handle, URI, absolute path, Blob URL, or audio Blob is written to cloud metadata.
- Focus recordings and unknown legacy rows are not silently discarded or misclassified.
- No existing Storage object is deleted by this feature.
- Existing cross-device sync and core Stardust regressions pass.
- Android work starts only after website verification.

## Known technical constraints

- Browser directory access requires a supported browser and an explicit user gesture/permission; it is not universal. The file-picker fallback is required.
- Local folder handles and Android content URIs are device-specific. A different device must reconnect its own folder.
- Supabase Storage quota and egress usage are separate metrics. Removing current objects affects Storage usage over time; it does not reverse egress already counted in the current billing period.
- This plan does not itself change deployed code, Storage objects, database rows, or Supabase policies.
