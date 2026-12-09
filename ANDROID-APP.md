# Stardust Android

The Android app wraps the current Stardust website source using Capacitor 8. The Android branch is based on the current website `main`; it is not merged from the older `android-native-app` branch.

## Local debug build

```bash
npm install
npm run build:web
npx cap add android
npx cap sync android
npm run android:configure
cd android
./gradlew assembleDebug
```

The generated Android project is intentionally ignored by Git and recreated by CI. The staging script copies all current local pages, imported ES modules, icons, service worker, and the mood illustration SVG into `www/`.

## Google Play release AAB

The release workflow is manually started from the `build/android-play-release` branch after the adult publisher has configured these GitHub Actions repository secrets:

- `ANDROID_UPLOAD_KEYSTORE_BASE64`
- `ANDROID_UPLOAD_STORE_PASSWORD`
- `ANDROID_UPLOAD_KEY_ALIAS`
- `ANDROID_UPLOAD_KEY_PASSWORD`

The upload keystore must be created and retained securely by the adult owner of the Google Play developer account. Never commit it, put it in an issue, or paste its passwords into chat. Do not use the repository's historical debug keystore as the Play upload key.

The workflow creates a signed `app-release.aab` artifact. The Android version code comes from the workflow run number; the version name is supplied at dispatch (defaults to `1.0.0`). Keep version codes unique for every Play upload.

## Verified application identity

- Capacitor app ID: `com.timeandspacement.stardust`
- App name: `Stardust`
- Capacitor major version: 8
- Required Android compile and target SDK: 36 or higher

CI checks the generated Gradle application ID and SDK values before building. It also runs the website regression suite.

## Data and review

The native WebView has its own local storage, separate from Chrome's installed PWA. Users must sign in to the same Stardust account for cloud-synced data to appear. Unsynced PWA-only local data does not automatically transfer into the Android app.

Before Play submission, the publisher must complete the privacy policy, account-deletion flow, Data safety form, content rating, target-audience declaration, app-access instructions, store graphics, screenshots, and all other Play Console declarations. These must describe the actual release build and verified backend behavior.
