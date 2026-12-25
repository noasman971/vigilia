// Paquets du coffre (ADR 0013, section 6) : ce qu'un build en reçoit. La CI ne compile pas l'app et ne le verrait pas.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const APP_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const { resolve } = createRequire(import.meta.url);

/** Modules natifs d'un build, lus par la commande qu'appellent Gradle et CocoaPods. */
function listLinkedPackages(platform: 'android' | 'apple'): readonly string[] {
  const cli = resolve('expo-modules-autolinking/package.json').replace(
    /package\.json$/u,
    'bin/expo-modules-autolinking.js',
  );
  const output = execFileSync(process.execPath, [cli, 'resolve', '-p', platform, '--json'], {
    cwd: APP_ROOT,
    encoding: 'utf8',
  });
  const { modules } = JSON.parse(output) as { modules: readonly { packageName: string }[] };
  return modules.map(({ packageName }) => packageName);
}

describe('modules natifs d’un build', () => {
  test('Android : expo-crypto, jamais expo-secure-store, dont une lecture peut détruire la clé', () => {
    const linked = listLinkedPackages('android');
    expect(linked).toContain('expo-crypto');
    expect(linked).not.toContain('expo-secure-store');
    // Témoin : l'exclusion n'ôte rien d'autre.
    expect(linked).toEqual(expect.arrayContaining(['expo-sqlite', 'expo-file-system']));
  }, 60_000);

  test('iPhone : les deux', () => {
    expect(listLinkedPackages('apple')).toEqual(expect.arrayContaining(['expo-crypto', 'expo-secure-store']));
  }, 60_000);
});

test('ni règle de sauvegarde ni phrase de Face ID : le greffon d’expo-secure-store n’en pose pas', () => {
  const { expo } = JSON.parse(readFileSync(`${APP_ROOT}/app.json`, 'utf8')) as {
    expo: { plugins: readonly unknown[] };
  };
  expect(expo.plugins).toContainEqual([
    'expo-secure-store',
    { configureAndroidBackup: false, faceIDPermission: false },
  ]);
});

test('aucun fichier ne charge expo-secure-store dès son import : un build Android ne l’a pas, et s’arrêterait', () => {
  const importers = readdirSync(`${APP_ROOT}/src`, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/u.test(name))
    .filter((name) =>
      /^(?:import (?!type)|export )[^;]*'expo-secure-store'/mu.test(
        readFileSync(`${APP_ROOT}/src/${name}`, 'utf8'),
      ),
    );
  expect(importers).toEqual([]);
});
