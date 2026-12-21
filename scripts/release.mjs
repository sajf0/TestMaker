#!/usr/bin/env node
// Publish an update: npm run release -- 1.1 "What changed (shown in the app)"
//   (or: npm run release -- 1.1 --notes-file notes.md)
// Raises the app version, builds the signed release APK, then — after you
// confirm — commits the version, pushes, and creates the GitHub release with
// the APK attached. Installed apps find it with their update check.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

const GRADLE_FILE = 'android/app/build.gradle';
const APK = 'android/app/build/outputs/apk/release/app-release.apk';

const run = (command, options = {}) => execSync(command, { stdio: 'inherit', ...options });
const output = (command) => execSync(command, { encoding: 'utf8' }).trim();
const fail = (message) => { console.error(`\n✗ ${message}\n`); process.exit(1); };

const [version, ...rest] = process.argv.slice(2);
if (!/^\d+(\.\d+){1,2}$/.test(version || '')) fail('Usage: npm run release -- 1.1 "What changed"');
let notes = rest.join(' ').trim();
const notesFile = rest[0] === '--notes-file' ? rest[1] : null;
if (notesFile) notes = readFileSync(notesFile, 'utf8').trim();
if (!notes) fail('Write what changed, e.g. npm run release -- 1.1 "Faster PDF saving"');

// Work must be committed first, so the release is exactly what is on GitHub.
if (output('git status --porcelain')) fail('Commit (or stash) your changes first: git add . && git commit -m "..."');

const gradle = readFileSync(GRADLE_FILE, 'utf8');
const currentCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
const currentName = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
if (!currentCode || !currentName) fail(`Could not read the version in ${GRADLE_FILE}`);
const newer = (a, b) => {
  const x = a.split('.').map(Number); const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
if (!newer(version, currentName)) fail(`${version} is not newer than the current version ${currentName}`);
if (output(`git tag -l v${version}`)) fail(`The tag v${version} already exists`);

const nextCode = currentCode + 1;
console.log(`\n→ Test Maker ${currentName} (${currentCode})  ⇒  ${version} (${nextCode})\n`);
writeFileSync(GRADLE_FILE, gradle
  .replace(/versionCode\s+\d+/, `versionCode ${nextCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${version}"`));

try {
  run('npm run build');
  run('npx cap sync android');
  run('./gradlew assembleRelease', { cwd: 'android' });
} catch {
  run(`git checkout -- ${GRADLE_FILE}`);
  fail('The build failed; the version was put back.');
}
if (!existsSync(APK)) fail(`No APK at ${APK}`);

const sizeMb = (readFileSync(APK).length / 1024 / 1024).toFixed(1);
console.log(`\n✓ Built ${APK} (${sizeMb} MB)\n\nRelease notes:\n${notes}\n`);
const ask = createInterface({ input: process.stdin, output: process.stdout });
const answer = (await ask.question(`Publish Test Maker ${version} on GitHub now? [y/N] `)).trim().toLowerCase();
ask.close();
if (answer !== 'y' && answer !== 'yes') {
  console.log(`\nNot published. The version in ${GRADLE_FILE} is now ${version}; run "git checkout -- ${GRADLE_FILE}" to undo.\n`);
  process.exit(0);
}

run(`git commit -q -m "Release ${version}" -- ${GRADLE_FILE}`);
run('git push -q');
run(`gh release create v${version} "${APK}#TestMaker-${version}.apk" --title "Test Maker ${version}" --notes-file -`, { input: notes, stdio: ['pipe', 'inherit', 'inherit'] });
console.log(`\n✓ Test Maker ${version} is published. Installed apps will offer it at their next update check.\n`);
