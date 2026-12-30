// Module natif `device-guard` (ADR 0013, section 6). La CI ne compile pas l'app Android : ces tests lisent le code Kotlin,
// et ne prouvent rien de ce qu'il fait sur un téléphone. Les essais de la section 10 restent la seule preuve.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEVICE_GUARD_REFUSAL } from '../../modules/device-guard/contract.ts';

const APP = join(import.meta.dirname, '../..');
const MODULE = join(APP, 'modules/device-guard');
const read = (path: string) => readFileSync(join(MODULE, path), 'utf8');
/** Le code sans ses commentaires, qui nomment ce qu'il ne faut pas faire. */
const readCode = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

const KOTLIN = 'android/src/main/java/org/vigilia/deviceguard/DeviceGuardModule.kt';

describe('module device-guard', () => {
  test('Android seulement, et la classe que lit Expo est celle du fichier', () => {
    expect(JSON.parse(read('expo-module.config.json'))).toEqual({
      platforms: ['android'],
      android: { modules: ['org.vigilia.deviceguard.DeviceGuardModule'] },
    });
    expect(readCode(KOTLIN)).toMatch(/^package org\.vigilia\.deviceguard$/m);
    expect(readCode(KOTLIN)).toContain('class DeviceGuardModule : Module()');
    expect(read('index.ts')).toContain("('DeviceGuard')");
    expect(readCode(KOTLIN)).toContain('Name("DeviceGuard")');
  });

  test('Expo le trouve pour Android, et pas pour iOS', () => {
    const find = (platform: string) =>
      execFileSync(
        process.execPath,
        [
          require.resolve('expo-modules-autolinking/bin/expo-modules-autolinking.js'),
          'resolve',
          '-p',
          platform,
          '--json',
        ],
        { cwd: APP, encoding: 'utf8' },
      );
    expect(find('android')).toContain('org.vigilia.deviceguard.DeviceGuardModule');
    expect(find('apple')).not.toContain('device-guard');
  });

  test('aucune permission, aucun composant : le manifeste est vide', () => {
    expect(read('android/src/main/AndroidManifest.xml').trim()).toBe('<manifest />');
  });

  test('le contrat et le module nomment les mêmes fonctions et le même refus', () => {
    const names = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => match[1]);
    expect(names(readCode(KOTLIN), /AsyncFunction\("(\w+)"\)/g)).toEqual(
      names(readCode('contract.ts'), /^ {2}(\w+)\(/gm),
    );
    expect(readCode(KOTLIN)).toContain(`"${DEVICE_GUARD_REFUSAL}"`);
  });

  test('détruire la clé, puis la redemander : `deleteEntry` se tait parfois sur une clé qui reste (Android 9)', () => {
    const destroy =
      /AsyncFunction\("destroyKeyAsync"\) \{([\s\S]*?)\n {4}\}/u.exec(readCode(KOTLIN))?.[1] ?? '';
    expect(destroy).toMatch(
      /deleteEntry\(KEY_NAME\)[\s\S]*findKey\(\) != null[\s\S]*throw DeviceGuardFailure\(\)/u,
    );
  });

  test('ni `containsAlias`, ni journal, ni empreinte, ni nonce choisi par l’app', () => {
    const code = readdirSync(join(MODULE, 'android/src'), { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.kt'))
      .map((path) => readCode(join('android/src', path)))
      .join('\n');
    expect(code).toContain('.getKey(');
    for (const forbidden of [
      'containsAlias',
      'android.util.Log',
      'println',
      'printStackTrace',
      'setUserAuthenticationRequired',
      'setUnlockedDeviceRequired',
      'setRandomizedEncryptionRequired(false)',
    ]) {
      expect(code, forbidden).not.toContain(forbidden);
    }
  });
});
