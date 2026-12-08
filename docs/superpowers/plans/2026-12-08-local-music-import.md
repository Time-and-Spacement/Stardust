# Local Music Import Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace folder-handle scanning with one reliable browser folder input that stores audio copies locally and never uploads ordinary song audio to Supabase.

**Architecture:** `music-local-library.mjs` prepares deterministic local track records. `index.html` imports the browser-provided FileList into IndexedDB in bounded batches and schedules metadata sync once. Existing cloud sync policy remains authoritative and Focus-loop uploads are unchanged.

**Tech Stack:** Vanilla JavaScript modules, IndexedDB, browser `webkitdirectory` input, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-08-music-local-import-design.md`

## Global Constraints
- Original files in the phone folder must never be modified.
- Ordinary song Blobs must never be uploaded to Supabase.
- Only metadata and lyrics sync; device-local paths and handles do not sync.
- Preserve existing Focus-loop audio behavior and legacy handle playback.
- Do not delete existing Supabase Storage objects or playlist data.
- Website first; no Android native branch changes in this iteration.

## Review Focus
- Empty or non-standard MIME types for valid MP3/M4A files.
- Re-importing a folder must preserve lyrics and avoid duplicates.
- A storage quota error midway must preserve earlier committed batches and report partial progress.
- Metadata must not contain Blobs, FileSystemHandles, or relative device paths.
- Old handle-backed songs and Focus-loop recordings must retain their current behavior.

---

### Task 1: Pure local-import preparation

**Files:**
- Modify: `music-local-library.mjs`
- Test: `tests/music-local-library.test.mjs`

**Interfaces:**
- Add `prepareLocalMusicItems(files, existingItems = [])`.
- It returns unique local song records with `id`, `name`, `title`, `artist`, `blob`, `added`, `source:'local'`, `relativePath`, `fileSize`, and `lastModified`.
- It preserves previous lyrics and added time, replaces old handle-only availability with the new Blob, and rejects non-audio extensions.

- [ ] Write tests for MP3/M4A with empty and octet-stream MIME types, duplicate IDs, lyrics preservation, and handle-free output.
- [ ] Run the focused test and confirm it fails for the missing helper.
- [ ] Implement the helper minimally.
- [ ] Run focused tests and then the full test suite.

### Task 2: One folder import path and bounded local persistence

**Files:**
- Modify: `index.html`
- Test: `tests/music-local-library.test.mjs`

**Interfaces:**
- `musicConnectFolder` always opens the existing `webkitdirectory` input.
- `musicFolder.onchange` calls one shared import function.
- The shared function writes prepared records to `StardustMusic.audio` in batches of 20, calls `allowMusicIds` after each successfully committed batch, and schedules cloud sync once after successful writes.
- The standalone file picker uses the same importer; remove the later duplicate `musicFiles.onchange` override.
- Keep `musicHandleGet` for legacy records, but remove new folder scanner/handle persistence calls.

- [ ] Add failing integration assertions for one folder path, Blob persistence, no new handle writes, and no duplicate file-input handler.
- [ ] Run focused tests and confirm failure.
- [ ] Implement the shared importer and remove the old directory-scanner flow.
- [ ] Run focused tests and the full suite.

### Task 3: Verify cloud boundary and deployment

**Files:**
- Modify: `tests/music-local-library.test.mjs`
- Modify: `sw.js`

- [ ] Add assertions that ordinary local Blob records are excluded from upload and Focus-loop audio retains upload eligibility.
- [ ] Bump the PWA cache version and update every exact test expectation.
- [ ] Run the full suite through GitHub Actions.
- [ ] Review the complete diff for unintended playlist, player, Focus, or cloud-storage changes.
- [ ] Create a PR, verify CI, merge only after successful checks, then verify the live site serves the new cache and helper code.
