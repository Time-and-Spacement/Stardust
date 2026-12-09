import { readFile, writeFile } from 'node:fs/promises';

const appId = JSON.parse(await readFile('capacitor.config.json', 'utf8')).appId;
if (appId !== 'com.timeandspacement.stardust') {
  throw new Error(`Unexpected Capacitor appId: ${appId}`);
}

const variablesPath = 'android/variables.gradle';
let variables = await readFile(variablesPath, 'utf8');
for (const [key, minimum] of [['minSdkVersion', 24], ['compileSdkVersion', 36], ['targetSdkVersion', 36]]) {
  const pattern = new RegExp(`(\\b${key}\\s*=\\s*)(\\d+)`);
  const match = variables.match(pattern);
  if (!match) throw new Error(`Could not find ${key} in ${variablesPath}`);
  if (Number(match[2]) < minimum) variables = variables.replace(pattern, `$1 ${minimum}`);
}
await writeFile(variablesPath, variables);

const gradlePath = 'android/app/build.gradle';
let gradle = await readFile(gradlePath, 'utf8');
const defaultConfig = gradle.match(/defaultConfig\s*\{/);
if (!defaultConfig) throw new Error('Could not find defaultConfig block in android/app/build.gradle');

const applicationIdPattern = /(\bapplicationId\s*=?\s*)["'][^"']+["']/;
if (applicationIdPattern.test(gradle)) {
  gradle = gradle.replace(applicationIdPattern, `$1"${appId}"`);
} else {
  gradle = gradle.replace(defaultConfig[0], `${defaultConfig[0]}\n        applicationId "${appId}"`);
}
const applicationId = gradle.match(/\bapplicationId\s*=?\s*["']([^"']+)["']/)?.[1];
if (applicationId !== appId) {
  throw new Error(`Android applicationId mismatch: expected ${appId}, found ${applicationId ?? 'missing'}`);
}

const namespacePattern = /(\bnamespace\s*=?\s*)["'][^"']+["']/;
if (namespacePattern.test(gradle)) {
  gradle = gradle.replace(namespacePattern, `$1"${appId}"`);
} else {
  throw new Error('Could not find Android namespace in android/app/build.gradle');
}

const versionCode = Number(process.env.ANDROID_VERSION_CODE || process.env.GITHUB_RUN_NUMBER || '1');
if (!Number.isSafeInteger(versionCode) || versionCode < 1) {
  throw new Error('ANDROID_VERSION_CODE must be a positive integer');
}
const versionName = process.env.ANDROID_VERSION_NAME || '1.0.0';
if (!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(versionName)) {
  throw new Error(`Invalid ANDROID_VERSION_NAME: ${versionName}`);
}

if (/versionCode\s+\d+/.test(gradle)) {
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
} else {
  gradle = gradle.replace(defaultConfig[0], `${defaultConfig[0]}\n        versionCode ${versionCode}`);
}
if (/versionName\s+["'][^"']+["']/.test(gradle)) {
  gradle = gradle.replace(/versionName\s+["'][^"']+["']/, `versionName "${versionName}"`);
} else {
  gradle = gradle.replace(/versionCode\s+\d+/, match => `${match}\n        versionName "${versionName}"`);
}
await writeFile(gradlePath, gradle);

const sdkValue = key => Number(variables.match(new RegExp(`\\b${key}\\s*=\\s*(\\d+)`))?.[1]);
const minSdk = sdkValue('minSdkVersion');
const compileSdk = sdkValue('compileSdkVersion');
const targetSdk = sdkValue('targetSdkVersion');
if (minSdk < 24 || compileSdk < 36 || targetSdk < 36) {
  throw new Error(`Android SDK configuration is too low (min ${minSdk}, compile ${compileSdk}, target ${targetSdk})`);
}
console.log(`Verified ${appId}; minSdk=${minSdk}, compileSdk=${compileSdk}, targetSdk=${targetSdk}, versionCode=${versionCode}, versionName=${versionName}.`);
