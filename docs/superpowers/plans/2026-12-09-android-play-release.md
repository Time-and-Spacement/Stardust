# Android Google Play Release Implementation Plan

> **For agentic workers:** Execute task-by-task and verify every build claim with CI evidence.

**Goal:** Build a current Capacitor Android application from the latest `main` website source and produce a Play-ready signed Android App Bundle when the adult publisher supplies the upload key.

**Architecture:** Keep `main` as the website source. Create the Android release branch from current `main`, add the Capacitor 8 wrapper and a deterministic web asset staging script, then generate the Android project in CI and build a signed AAB. Never merge the stale `android-native-app` branch into `main`.

**Tech Stack:** Node.js 22, Capacitor 8, Android Gradle Plugin, Java 21, Android SDK 36, GitHub Actions.

**Spec:** Google Play Android app release requirements and the existing Stardust source tree.

## Global Constraints
- Application ID remains `com.timeandspacement.stardust`.
- New Google Play submissions must target Android 16 / API 36 or higher.
- Google Play delivery uses an Android App Bundle (AAB).
- Never commit a release/upload keystore, passwords, or other credentials.
- Do not use the repository's debug keystore for production signing.
- Keep the website source and website deployment workflow unchanged.
- The current web source includes `music-tab.mjs`, `music-local-library.mjs`, `music-sync-policy.mjs`, `thought-category-policy.mjs`, and `assets/mood-illustrations.svg`; all must be staged in the Android web bundle.
- Account deletion and privacy disclosures must reflect actual backend data handling; do not claim compliance until verified.

## Review Focus
- Missing local ES modules or SVG assets in the packaged `www/` directory.
- Package ID drift between Capacitor and generated Android Gradle files.
- Generated target SDK below API 36.
- Release AAB produced without the correct adult-owned upload signing key.
- Existing web/PWA cache or asset paths behaving differently in the native WebView.
- App versionCode reuse after the first Play upload.

---

### Task 1: Deterministic web staging

**Files:**
- Create: `tests/prepare-web.test.mjs`
- Create: `scripts/prepare-web.mjs`

**Interfaces:**
- Produces `www/` with all app pages, icons, root modules, and nested assets required by current `main`.

- [ ] Add a test that stages a fixture project and asserts every required web file is copied.
- [ ] Run the test and confirm it fails because the staging script is missing.
- [ ] Implement the minimal staging script with parent-directory creation and clear missing-source errors.
- [ ] Run the focused test and the complete web test suite.

### Task 2: Capacitor and release workflow

**Files:**
- Create: `package.json`
- Create: `capacitor.config.json`
- Create: `.github/workflows/build-android-aab.yml`
- Modify: `.gitignore`
- Create: `ANDROID-APP.md`

- [ ] Keep the known application ID and Capacitor 8 dependencies.
- [ ] Generate the Android project in CI, sync the complete web bundle, and assert package ID and target SDK.
- [ ] Configure release signing only from GitHub Actions secrets supplied by the adult publisher.
- [ ] Build `bundleRelease` and upload the signed AAB as a workflow artifact.
- [ ] Verify the artifact, package ID, target SDK, and CI run result.

### Task 3: Store listing draft and submission blockers

**Files:**
- Create: `play-store/ru-RU/listing.md`
- Create: `play-store/RELEASE-CHECKLIST.md`

- [ ] Draft accurate Russian store metadata within Google Play character limits.
- [ ] Record assets and publisher-controlled declarations still needed.
- [ ] Do not fabricate legal identity, contact details, privacy disclosures, age rating, or data-safety answers.
- [ ] Identify account deletion and privacy policy requirements that must be completed before submission.
