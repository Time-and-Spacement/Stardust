import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configureProject = join(repoRoot, 'scripts', 'configure-android-project.mjs');
const configureSigning = join(repoRoot, 'scripts', 'configure-android-signing.mjs');

test('Android project configuration pins Stardust ID, supported SDK floors, and version', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'stardust-android-config-'));
  try {
    await writeFile(join(fixture, 'capacitor.config.json'), JSON.stringify({
      appId: 'com.timeandspacement.stardust'
    }));
    await mkdir(join(fixture, 'android', 'app'), { recursive: true });
    await writeFile(join(fixture, 'android', 'variables.gradle'), `ext {
  minSdkVersion = 23
  compileSdkVersion = 35
  targetSdkVersion = 35
}`);
    await writeFile(join(fixture, 'android', 'app', 'build.gradle'), `android {
    namespace = "com.old.placeholder"
    defaultConfig {
        applicationId "com.old.placeholder"
        versionCode 1
        versionName "1.0"
    }
}`);

    const result = spawnSync(process.execPath, [configureProject], {
      cwd: fixture,
      encoding: 'utf8',
      env: { ...process.env, ANDROID_VERSION_CODE: '12', ANDROID_VERSION_NAME: '1.2.0' }
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);

    const variables = await readFile(join(fixture, 'android', 'variables.gradle'), 'utf8');
    const gradle = await readFile(join(fixture, 'android', 'app', 'build.gradle'), 'utf8');
    assert.match(variables, /minSdkVersion\s*=\s*24/);
    assert.match(variables, /compileSdkVersion\s*=\s*36/);
    assert.match(variables, /targetSdkVersion\s*=\s*36/);
    assert.match(gradle, /namespace\s*=\s*"com\.timeandspacement\.stardust"/);
    assert.match(gradle, /applicationId\s+"com\.timeandspacement\.stardust"/);
    assert.match(gradle, /versionCode\s+12/);
    assert.match(gradle, /versionName\s+"1\.2\.0"/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test('release signing is added from environment values without embedding secrets in source', async () => {
  const fixture = await mkdtemp(join(tmpdir(), 'stardust-android-signing-'));
  try {
    const gradlePath = join(fixture, 'android', 'app', 'build.gradle');
    const keystorePath = join(fixture, 'upload-key-placeholder.jks');
    await mkdir(dirname(gradlePath), { recursive: true });
    await writeFile(keystorePath, 'test-only placeholder');
    await writeFile(gradlePath, `android {
    buildTypes {
        release {
            minifyEnabled false
        }
    }
}`);

    const result = spawnSync(process.execPath, [configureSigning], {
      cwd: fixture,
      encoding: 'utf8',
      env: {
        ...process.env,
        ANDROID_UPLOAD_KEYSTORE_PATH: keystorePath,
        ANDROID_UPLOAD_STORE_PASSWORD: 'test-store-password',
        ANDROID_UPLOAD_KEY_ALIAS: 'test-alias',
        ANDROID_UPLOAD_KEY_PASSWORD: 'test-key-password'
      }
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);

    const gradle = await readFile(gradlePath, 'utf8');
    assert.match(gradle, /signingConfigs\s*\{[\s\S]*playRelease/);
    assert.match(gradle, /signingConfig signingConfigs\.playRelease/);
    assert.match(gradle, /System\.getenv\('ANDROID_UPLOAD_STORE_PASSWORD'\)/);
    assert.doesNotMatch(gradle, /test-store-password|test-key-password/);
    await access(keystorePath);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
