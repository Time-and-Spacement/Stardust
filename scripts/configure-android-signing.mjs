import { access, readFile, writeFile } from 'node:fs/promises';

const required = [
  'ANDROID_UPLOAD_KEYSTORE_PATH',
  'ANDROID_UPLOAD_STORE_PASSWORD',
  'ANDROID_UPLOAD_KEY_ALIAS',
  'ANDROID_UPLOAD_KEY_PASSWORD'
];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required release-signing environment variable: ${name}`);
}
await access(process.env.ANDROID_UPLOAD_KEYSTORE_PATH);

const path = 'android/app/build.gradle';
let gradle = await readFile(path, 'utf8');
if (gradle.includes('playRelease')) throw new Error('playRelease signing config already exists; refusing to patch twice');

const block = /(^[ \\t]*)buildTypes\\s*\\{\\s*release\\s*\\{/m;
if (!block.test(gradle)) throw new Error('Could not find the generated Android release buildTypes block');

gradle = gradle.replace(block, (_match, indent) => `${indent}signingConfigs {
${indent}    playRelease {
${indent}        storeFile file(System.getenv('ANDROID_UPLOAD_KEYSTORE_PATH'))
${indent}        storePassword System.getenv('ANDROID_UPLOAD_STORE_PASSWORD')
${indent}        keyAlias System.getenv('ANDROID_UPLOAD_KEY_ALIAS')
${indent}        keyPassword System.getenv('ANDROID_UPLOAD_KEY_PASSWORD')
${indent}    }
${indent}}
${indent}buildTypes {
${indent}    release {
${indent}        signingConfig signingConfigs.playRelease`);
await writeFile(path, gradle);
console.log('Configured the Play upload signing key from environment variables.');
