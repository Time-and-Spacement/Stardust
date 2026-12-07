# Stardust Android app

This branch adds a native Android container around the existing Stardust web app using Capacitor 8. The web app is copied into the APK, so the app does not depend on opening GitHub Pages to render its interface.

## Build

The GitHub Actions workflow **Build Stardust Android APK** creates a debug APK on every push to this branch and on manual workflow dispatch. Download the `Stardust-Android-debug` artifact from the completed workflow run.

For a local build:

```bash
npm install
npm run build:web
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

## Startup screen

The native Android launch screen uses a dark background and then hands off to the existing full-screen Stardust loading overlay, which uses `loading-screen.jpg`. Android 12 and newer always show a short OS-controlled launch splash first; Android does not permit apps to replace that initial system transition with an arbitrary full-screen photograph. The photo appears as soon as the bundled WebView starts rendering Stardust.

## Data

The APK has its own WebView storage, separate from Chrome's installed PWA storage. Sign in with the same Stardust account so cloud-synced data can load. Data that exists only in the old PWA's local storage and has not synced to the cloud will not automatically be copied into the APK.

## Updating the debug APK

All debug builds use the same repository-managed Android debug signing key so a newer APK can be installed over the previous debug build. This key is for testing builds only; it is not a Play Store release key.

The website/PWA files and deployment configuration are not changed by this Android wrapper branch.
