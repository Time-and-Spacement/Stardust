# Android Media Session Implementation Plan

> **For agentic workers:** Implement the steps in order. Each task uses the repository's existing inline JavaScript and Node's built-in test runner.

**Goal:** Expose the existing Stardust music player through Android system media controls in Chrome and installed PWA.

**Architecture:** Add Media Session integration inside the existing unified music playback IIFE in index.html. Reuse its audio element, setTrack(), step(), and close handler; do not add dependencies or another player.

**Tech Stack:** HTML, browser Media Session API, Node.js built-in node:test.

**Spec:** docs/superpowers/specs/2026-12-07-android-media-session-design.md

## Global Constraints
- One persistent audio element remains the source of truth.
- Existing playback, playlist navigation, storage, and sync behavior remain unchanged.
- Media Session calls must be feature-detected and non-fatal when unavailable.
- Artwork is optional and only included when a usable existing artwork URL/data URL exists.

## Review Focus
- Browser without Media Session support: in-page controls continue working.
- Track switch while playing: metadata changes to the newly selected track.
- Track switch while paused: metadata changes but playback remains paused.
- Explicit stop/close: metadata is cleared and playback state becomes none.
- End-of-track automatic advance: system metadata follows the next track.

---

### Task 1: Media Session integration

**Files:**
- Modify: index.html, inside the existing Unified music playback IIFE.
- Create: tests/media-session.test.mjs.

**Interfaces:**
- Internal helper: updateMediaMetadata(track), using the browser's MediaMetadata constructor only when navigator.mediaSession is available.
- Internal helper: syncMediaPlaybackState(), reflecting the existing audio element's paused/playing state.
- Existing window.playMusicTrack, setTrack, step, and close behavior remain the public playback path.

- [ ] **Step 1: Write a failing source-contract test**
  Test that index.html's unified player block registers the four action handlers (play, pause, previoustrack, nexttrack), updates MediaMetadata from setTrack, synchronizes playbackState from audio events, and clears metadata on explicit close.
- [ ] **Step 2: Run the test and verify it fails**
  Run: node --test tests/media-session.test.mjs
  Expected: failures identify the missing Media Session integration.
- [ ] **Step 3: Implement the integration in index.html**
  Register action handlers once; delegate previous/next to step(-1/1), play/pause to the existing audio element; update title/artist and optional art when setTrack loads a track; sync playbackState on play/pause; clear metadata and state on close. Catch unsupported actions/API failures without disrupting playback.
- [ ] **Step 4: Run the test and verify it passes**
  Run: node --test tests/media-session.test.mjs
  Expected: all assertions pass.
- [ ] **Step 5: Validate inline JavaScript syntax and review the diff**
  Extract each inline script from index.html and run node --check on it; inspect the final diff to confirm no unrelated player/storage code changed.
- [ ] **Step 6: Commit**
  Commit the test and implementation as one focused change.
