/**
 * Manifeste de l'oracle des heures : `.cache/reference/liturgy/hours/hours-manifest.json`.
 *
 * Il est à part de celui de l'oracle du calendrier et de la messe : ni l'un ni l'autre ne fait recalculer
 * l'autre. Clé de cache : celle de `oracle-manifest.ts` (commit, motifs du sparse-checkout, script, Perl,
 * plateforme). Le commit et les motifs, sur une copie sans modification, disent aussi les gabarits. Il est écrit
 * après chaque mois fini : un lancement interrompu reprend où il s'est arrêté. Il ne contient aucun texte.
 *
 * Le Petit Office a le sien, de même forme, dans son dossier (`hours-pass.ts`). Les noms des scripts disent la passe.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeRepositoryPath } from '../paths.ts';
import { HOURS_MANIFEST_FILE_NAME } from './hours-paths.ts';
import { findHoursPass, type HoursPass } from './hours-pass.ts';
import { computeFileSha256Label } from './oracle-fingerprints.ts';
import { oracleManifestSchema, type OracleCacheKey } from './oracle-manifest.ts';

/** Version du format. Un manifeste d'une autre version est ignoré (tout est recalculé). */
export const HOURS_MANIFEST_SCHEMA_VERSION = 2;

const sha256Schema = z.string().regex(/^sha256:[0-9a-f]{64}$/u);

const outputSchema = z.strictObject({
  month: z.string().regex(/^\d{4}-\d{2}$/u),
  sha256: sha256Schema,
  /** Lignes d'heures (huit par jour), définitions non comprises. */
  hourCount: z.number().int().nonnegative(),
  diagnostics: z.record(z.string(), z.number()),
});

/** Contenu de `hours-manifest.json`. */
export const hoursManifestSchema = z.strictObject({
  schema: z.literal(HOURS_MANIFEST_SCHEMA_VERSION),
  cacheKey: oracleManifestSchema.shape.cacheKey,
  /** Nom du fichier → sortie, triés. */
  outputs: z.record(z.string(), outputSchema),
});

/** Clé de cache des heures. */
export type HoursCacheKey = OracleCacheKey;
/** Une sortie notée au manifeste. */
export type HoursManifestOutput = z.infer<typeof outputSchema>;
/** Contenu du manifeste. */
export type HoursManifest = z.infer<typeof hoursManifestSchema>;

function isOtherVersion(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || !('schema' in value)) return false;
  return typeof value.schema === 'number' && value.schema !== HOURS_MANIFEST_SCHEMA_VERSION;
}

/**
 * Lit le manifeste d'un dossier de sorties.
 * @param outputDirectory Dossier des sorties.
 * @param pass Passe attendue, pour la commande que cite une erreur.
 * @returns Le manifeste, ou `null` s'il n'existe pas ou s'il est d'une autre version du format.
 * @throws Error en français s'il est illisible ou invalide.
 */
export function readHoursManifest(
  outputDirectory: string,
  pass: HoursPass = findHoursPass(null),
): HoursManifest | null {
  const path = join(outputDirectory, HOURS_MANIFEST_FILE_NAME);
  if (!existsSync(path)) return null;
  const label = describeRepositoryPath(path);
  const hint = `Relance « npm run liturgie:oracle -- ${pass.flags} --force ».`;
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${label} : JSON illisible. ${hint}`);
  }
  if (isOtherVersion(value)) return null;
  const result = validateWithSchema(hoursManifestSchema, value);
  if (!result.success) throw new Error(`${label} invalide :\n- ${result.problems.join('\n- ')}\n${hint}`);
  return result.data;
}

/**
 * Le manifeste est-il de cette passe ? Ses scripts ont alors les mêmes noms, quelles que soient leurs empreintes. Le
 * Petit Office a les scripts de l'office du jour, plus le sien : comparer les seules empreintes ne suffirait pas.
 * @param cacheKey Clé de cache du manifeste.
 * @param scripts Scripts de la passe, par nom.
 */
export function isSamePass(cacheKey: HoursCacheKey, scripts: Readonly<Record<string, string>>): boolean {
  const describe = (value: Readonly<Record<string, string>>): string => Object.keys(value).sort().join('\n');
  return describe(cacheKey.scripts) === describe(scripts);
}

/**
 * Refuse d'écrire une passe dans le dossier d'une autre, même avec `--force` : ses mois seraient remplacés, et ils sont
 * longs à refaire.
 * @param manifest Manifeste du dossier, ou `null`.
 * @param pass Passe à calculer.
 * @param outputDirectory Dossier des sorties, pour le message.
 * @throws Error en français, qui nomme les scripts trouvés.
 */
export function refuseOtherPass(
  manifest: HoursManifest | null,
  pass: HoursPass,
  outputDirectory: string,
): void {
  if (manifest === null || isSamePass(manifest.cacheKey, pass.scripts)) return;
  const names = Object.keys(manifest.cacheKey.scripts).join(', ');
  throw new Error(
    `${describeRepositoryPath(outputDirectory)} contient une autre passe de l'oracle (${names}). Donne un autre --output.`,
  );
}

/**
 * Deux clés de cache sont-elles égales ? L'ordre des champs ne compte pas.
 * @param left Première clé.
 * @param right Seconde clé.
 */
export function isSameHoursCacheKey(left: HoursCacheKey, right: HoursCacheKey): boolean {
  return JSON.stringify(sortFields(left)) === JSON.stringify(sortFields(right));
}

/** Copie d'une valeur JSON, champs des objets triés ; les tableaux gardent leur ordre. */
function sortFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortFields);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).sort(([left], [right]) => (left < right ? -1 : 1));
  return Object.fromEntries(entries.map(([key, child]) => [key, sortFields(child)]));
}

/**
 * Sorties d'un manifeste encore valables pour une clé de cache : celles des autres mois y restent.
 * @param manifest Manifeste précédent, ou `null`.
 * @param cacheKey Clé de l'exécution.
 */
export function listKeptOutputs(
  manifest: HoursManifest | null,
  cacheKey: HoursCacheKey,
): Record<string, HoursManifestOutput> {
  return manifest !== null && isSameHoursCacheKey(manifest.cacheKey, cacheKey) ? { ...manifest.outputs } : {};
}

/**
 * Sortie notée au manifeste dont le fichier est présent, avec la même empreinte.
 * @param outputs Sorties valables (`listKeptOutputs`).
 * @param outputDirectory Dossier des sorties.
 * @param fileName Nom de la sortie.
 */
export function findIntactOutput(
  outputs: Readonly<Record<string, HoursManifestOutput>>,
  outputDirectory: string,
  fileName: string,
): HoursManifestOutput | null {
  const output = outputs[fileName];
  const path = join(outputDirectory, fileName);
  if (output === undefined || !existsSync(path)) return null;
  return computeFileSha256Label(path) === output.sha256 ? output : null;
}

/**
 * Écrit le manifeste, d'abord sous un autre nom : une interruption ne laisse jamais un fichier tronqué.
 * @param outputDirectory Dossier des sorties.
 * @param cacheKey Clé de cache.
 * @param outputs Sorties.
 */
export function writeHoursManifest(
  outputDirectory: string,
  cacheKey: HoursCacheKey,
  outputs: Readonly<Record<string, HoursManifestOutput>>,
): void {
  const manifest: HoursManifest = {
    schema: HOURS_MANIFEST_SCHEMA_VERSION,
    cacheKey,
    outputs: Object.fromEntries(Object.entries(outputs).sort(([left], [right]) => (left < right ? -1 : 1))),
  };
  const path = join(outputDirectory, HOURS_MANIFEST_FILE_NAME);
  writeFileSync(`${path}.partial`, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(`${path}.partial`, path);
}
