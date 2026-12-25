// Greffon « rien ne part vers un autre téléphone » (ADR 0013, lot T). Un domaine oublié, ou un attribut absent, laisserait
// partir les données sans rien dire : la CI ne compile pas l'app et ne le verrait pas autrement.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AndroidConfig, compileModsAsync, withAndroidManifest, XML } from 'expo/config-plugins';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import withNoDataTransfer from '../../plugins/with-no-data-transfer.ts';

/** Recopiés de la documentation d'Android, pas du greffon : https://developer.android.com/identity/data/autobackup */
const EVERY_DOMAIN = [
  'database',
  'device_database',
  'device_file',
  'device_root',
  'device_sharedpref',
  'external',
  'file',
  'root',
  'sharedpref',
];

const EXPECTED_ATTRIBUTES = {
  'android:allowBackup': 'false',
  'android:dataExtractionRules': '@xml/data_extraction_rules',
  'android:fullBackupContent': '@xml/full_backup_content',
};

const MINIMAL_MANIFEST = `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application android:name=".MainApplication" android:allowBackup="false"/>
</manifest>`;

type Config = Parameters<typeof withNoDataTransfer>[0];
type Rule = { readonly $: Readonly<Record<string, string>> };
type Section = { readonly exclude?: readonly Rule[]; readonly include?: unknown };

let projectRoot = '';
const inMain = (path: string) => join(projectRoot, 'android/app/src/main', path);

beforeEach(() => {
  projectRoot = mkdtempSync(join(tmpdir(), 'vigilia-plugin-'));
  mkdirSync(inMain(''), { recursive: true });
  writeFileSync(inMain('AndroidManifest.xml'), MINIMAL_MANIFEST);
});
afterEach(() => rmSync(projectRoot, { recursive: true, force: true }));

/** Passe le greffon, et d'autres après lui, sur un petit projet Android. */
async function applyPlugin(alsoWith: (config: Config) => Config = (config) => config): Promise<void> {
  const config = alsoWith(withNoDataTransfer({ name: 'Essai', slug: 'essai' }));
  await compileModsAsync(config, { projectRoot, platforms: ['android'] });
}

async function readApplicationAttributes() {
  const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync(inMain('AndroidManifest.xml'));
  return AndroidConfig.Manifest.getMainApplicationOrThrow(manifest).$;
}

/** Fichier de règles que nomme un attribut du manifeste : « @xml/… ». */
async function readRules(attribute: string): Promise<Readonly<Record<string, unknown>>> {
  const name = (await readApplicationAttributes())[attribute]?.replace('@xml/', '');
  return XML.readXMLAsync({ path: inMain(`res/xml/${name}.xml`) });
}

/** Chaque domaine exclu en entier, et rien d'inclus : une seule inclusion change le sens de toute la section. */
function expectNothingLeaves(section: Section | undefined): void {
  expect(section?.include).toBeUndefined();
  expect(section?.exclude?.map(({ $ }) => $.domain).sort()).toEqual(EVERY_DOMAIN);
  for (const { $ } of section?.exclude ?? []) expect($).toEqual({ domain: $.domain, path: '.' });
}

describe('règles écrites', () => {
  test('Android 12 et suivants : sauvegarde en ligne et transfert direct, chaque domaine exclu', async () => {
    await applyPlugin();
    const rules = (await readRules('android:dataExtractionRules'))['data-extraction-rules'] as Record<
      string,
      readonly Section[]
    >;
    // Pas de « cross-platform-transfer » : l'écrire permettrait le transfert vers un iPhone.
    expect(Object.keys(rules).sort()).toEqual(['cloud-backup', 'device-transfer']);
    for (const sections of Object.values(rules)) {
      expect(sections).toHaveLength(1);
      expectNothingLeaves(sections[0]);
    }
  });

  test('Android 11 et avant : l’ancien format, chaque domaine exclu', async () => {
    await applyPlugin();
    expectNothingLeaves(
      (await readRules('android:fullBackupContent'))['full-backup-content'] as Section | undefined,
    );
  });

  test('passer deux fois donne les mêmes fichiers', async () => {
    const readAll = () =>
      ['AndroidManifest.xml', 'res/xml/data_extraction_rules.xml', 'res/xml/full_backup_content.xml'].map(
        (path) => readFileSync(inMain(path), 'utf8'),
      );
    await applyPlugin();
    const first = readAll();
    await applyPlugin();
    expect(readAll()).toEqual(first);
  });
});

describe('manifeste', () => {
  test('un greffon placé après ne remplace pas nos règles', async () => {
    await applyPlugin((config) =>
      withAndroidManifest(config, (modConfig) => {
        const { $ } = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
        $['android:dataExtractionRules'] = '@xml/autres_regles';
        $['android:fullBackupContent'] = 'true';
        return modConfig;
      }),
    );
    expect(await readApplicationAttributes()).toMatchObject(EXPECTED_ATTRIBUTES);
  });

  test('app.json, lu par Expo avec tous ses greffons : les attributs sont posés, la sauvegarde coupée', () => {
    const appRoot = fileURLToPath(new URL('../..', import.meta.url));
    const cli = createRequire(import.meta.url).resolve('expo/bin/cli');
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [cli, 'config', appRoot, '--type', 'introspect', '--json'],
      { encoding: 'utf8', env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1' } },
    );
    expect(status, stderr).toBe(0);
    const config = JSON.parse(stdout) as {
      plugins: readonly unknown[];
      _internal: { modResults: { android: { manifest: AndroidConfig.Manifest.AndroidManifest } } };
    };
    // En tête de la liste : Expo le passe en dernier (test précédent).
    expect(config.plugins[0]).toBe('./plugins/with-no-data-transfer.ts');
    const { manifest } = config._internal.modResults.android;
    expect(AndroidConfig.Manifest.getMainApplicationOrThrow(manifest).$).toMatchObject(EXPECTED_ATTRIBUTES);
    // Un processus à part, sur un poste chargé.
  }, 60_000);
});
