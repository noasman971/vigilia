/**
 * Greffon de configuration d'Expo (ADR 0013, lot T) : rien de l'app ne part dans une sauvegarde d'Android, ni dans un
 * transfert direct vers un autre téléphone.
 *
 * `allowBackup` à `false` (`app.json`) coupe la sauvegarde en ligne. Android 12 et suivants l'ignorent pour le transfert
 * direct : il faut des règles, qui excluent chaque domaine. Android 11 et avant lisent un autre format, posé aussi.
 *
 * Il ne sert qu'à `expo prebuild`, donc à un build. Expo Go a son propre manifeste et n'en tient pas compte.
 *
 * Documentation : https://developer.android.com/identity/data/autobackup
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AndroidConfig, withAndroidManifest, withDangerousMod, type ConfigPlugin } from 'expo/config-plugins';

/**
 * Tous les domaines du format. Android parcourt chacun à part : exclure « root » n'exclut ni « file », ni « database »,
 * ni « sharedpref » (`BackupAgent.onFullBackup`). En oublier un le laisse partir en entier.
 */
const DOMAINS = [
  'root',
  'file',
  'database',
  'sharedpref',
  'external',
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
] as const;

/**
 * Sections d'Android 12 et suivants : sauvegarde en ligne, transfert direct. Une section absente laisse tout partir.
 *
 * `cross-platform-transfer` (vers un iPhone, Android 16 QPR2) manque exprès : l'écrire avec ses paramètres est ce qui
 * **permet** ce transfert, qu'Android refuse aussi quand `allowBackup` vaut `false`.
 */
const SECTIONS = ['cloud-backup', 'device-transfer'] as const;

/** Noms des deux fichiers, sans extension : ce sont aussi leurs noms de ressource. */
const EXTRACTION_RULES = 'data_extraction_rules';
const OLD_BACKUP_RULES = 'full_backup_content';

const XML_HEADER = '<?xml version="1.0" encoding="utf-8"?>';

const listExclusions = (indent: string): readonly string[] =>
  DOMAINS.map((domain) => `${indent}<exclude domain="${domain}" path="." />`);

const joinLines = (lines: readonly string[]): string => `${lines.join('\n')}\n`;

/** Android 12 et suivants. */
const buildExtractionRules = (): string =>
  joinLines([
    XML_HEADER,
    '<data-extraction-rules>',
    ...SECTIONS.flatMap((section) => [`  <${section}>`, ...listExclusions('    '), `  </${section}>`]),
    '</data-extraction-rules>',
  ]);

/** Android 11 et avant. */
const buildOldBackupRules = (): string =>
  joinLines([XML_HEADER, '<full-backup-content>', ...listExclusions('  '), '</full-backup-content>']);

/** Écrit les deux fichiers. Le manifeste les nomme : s'il en manque un, le build échoue. */
const withRuleFiles: ConfigPlugin = (config) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const directory = join(modConfig.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      await mkdir(directory, { recursive: true });
      await writeFile(join(directory, `${EXTRACTION_RULES}.xml`), buildExtractionRules());
      await writeFile(join(directory, `${OLD_BACKUP_RULES}.xml`), buildOldBackupRules());
      return modConfig;
    },
  ]);

/** Pose les deux attributs sur l'application, à la place de ceux qu'un autre greffon aurait mis. */
const withRuleAttributes: ConfigPlugin = (config) =>
  withAndroidManifest(config, (modConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    application.$['android:dataExtractionRules'] = `@xml/${EXTRACTION_RULES}`;
    application.$['android:fullBackupContent'] = `@xml/${OLD_BACKUP_RULES}`;
    return modConfig;
  });

/**
 * À garder en tête de `plugins` : pour une même partie du projet, Expo passe le premier greffon de la liste en dernier.
 * Aucun autre ne peut donc remplacer ces attributs.
 */
const withNoDataTransfer: ConfigPlugin = (config) => withRuleAttributes(withRuleFiles(config));

export default withNoDataTransfer;
