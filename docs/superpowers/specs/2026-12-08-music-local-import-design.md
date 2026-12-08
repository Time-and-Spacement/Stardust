# Stardust Local Music Import — Design

**Date:** 2026-12-08

## Intent
Replace the fragile Android folder-handle scanner with one predictable import path that copies selected MP3/M4A files into the app's local IndexedDB library. The original files remain untouched in the phone's folder.

## Goals
- Use one folder-selection mechanism: the existing `webkitdirectory` file input.
- Detect audio by filename extension, independent of MIME type.
- Store each selected File/Blob locally in `StardustMusic.audio`.
- Preserve stable track IDs, lyrics, ordering metadata, and existing playlist behavior.
- Keep audio bytes out of Supabase. Only portable metadata and lyrics sync.
- Report added, skipped, and failed files; handle storage quota errors without losing already committed batches.

## Non-goals
- Do not change the music player, lyrics editor, Focus-loop recording uploads, cloud manifest compatibility, or existing songs.
- Do not delete original files from the phone or any existing Supabase Storage objects.
- Do not change the native Android branch in this website-first iteration.

## Approaches
1. **One browser folder input with local Blob copies (chosen).** Uses the FileList returned by the browser's folder picker; removes Android-specific FileSystemHandle enumeration and persistence from new imports. This matches the already-existing fallback path and the agreed local-only storage model.
2. Keep File System Access API and improve handle fallback. Rejected because it retains two import paths and the handle-persistence dependency that has repeatedly failed on the user's device.
3. Build a native Android Storage Access Framework importer. Deferred because the current production website is a PWA and this would require a separate native-app release.

## Architecture
- `music-local-library.mjs` owns extension validation, deterministic IDs, and pure preparation/merge of local track records.
- `index.html` owns the single folder input, bounded IndexedDB batch writes, user feedback, and one cloud-sync schedule after local writes.
- `music-sync-policy.mjs` remains the authority for cloud asset decisions: ordinary local songs never upload their Blob; Focus-loop recordings retain their existing policy.
- Keep legacy handle-reading support only so previously imported handle-backed songs can continue playing; new imports never create or persist handles.

## Constraints and failure behavior
- Strip `blob`, `localHandle`, and `relativePath` from cloud metadata.
- Never send audio Blobs or device paths to Supabase.
- Preserve existing lyrics and original `added` timestamps when the same track is re-imported.
- Process in small batches so quota failure leaves earlier committed batches intact and reports the partial result.
- Do not clear the existing playlist or delete cloud objects during import.

## Acceptance
- MP3/M4A import works even when MIME type is empty or `application/octet-stream`.
- Re-importing the same folder does not duplicate tracks or erase lyrics.
- New imported tracks contain a local Blob and no FileSystemHandle.
- Sync policy explicitly rejects Blob upload for ordinary local songs and retains Focus-loop upload behavior.
- Full Node test suite passes; GitHub Pages deployment and live asset/cache version are verified.
