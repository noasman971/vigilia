/**
 * Manifeste de l'oracle : `.cache/reference/liturgy/oracle/oracle-manifest.json` (ADR 0008, section 8.2).
 *
 * Il note ce qui détermine les sorties (clé de cache : commit de Divinum Officium, empreintes des
 * scripts, version de Perl, plateforme) et, pour chaque sortie, son empreinte sha256, son nombre
 * d'unités et ses diagnostics. Une sortie déjà produite avec la même clé, et dont le fichier a toujours
 * la même empreinte, n'est pas recalculée. Le manifeste ne contient aucun texte.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeRepositoryPath } from '../paths.ts';
import { computeFileSha256Label } from './oracle-fingerprints.ts';
import { ORACLE_OUTPUT_KINDS } from './oracle-line.ts';

/** Version du format du manifeste. */
export const ORACLE_MANIFEST_SCHEMA_VERSION = 1;

/** Sorties notées au manifeste : les trois sorties annuelles et les deux tables. */
export const ORACLE_MANIFEST_OUTPUT_KINDS = [
  ...ORACLE_OUTPUT_KINDS,
  'transfer-tables',
  'temporal-substitutions',
] as const;

/** Une sorte de sortie notée au manifeste. */
export type OracleManifestOutputKind = (typeof ORACLE_MANIFEST_OUTPUT_KINDS)[number];

const sha256Schema = z.string().regex(/^sha256:[0-9a-f]{64}$/);

/** Ce qui détermine les sorties : la clé de cache. */
const cacheKeySchema = z.strictObject({
  divinumOfficiumCommit: z.string().regex(/^[0-9a-f]{40}$/),
  /** Chemin du script depuis la racine du dépôt → empreinte. */
  scripts: z.record(z.string(), sha256Schema),
  perlVersion: z.string().min(1),
  platform: z.string().min(1),
});

/**
 * Une sortie : sorte, année (null pour les tables), empreinte, nombre d'unités (lignes des sorties
 * annuelles, tables de transfert, remplacements du temporal), diagnostics numériques.
 */
const outputSchema = z.strictObject({
  kind: z.enum(ORACLE_MANIFEST_OUTPUT_KINDS),
  year: z.number().int().nullable(),
  sha256: sha256Schema,
  unitCount: z.number().int().nonnegative(),
  diagnostics: z.record(z.string(), z.number()),
});

/** Contenu de `oracle-manifest.json`. */
export const oracleManifestSchema = z.strictObject({
  schema: z.literal(ORACLE_MANIFEST_SCHEMA_VERSION),
  cacheKey: cacheKeySchema,
  /** Années des sorties annuelles présentes, triées. */
  years: z.array(z.number().int()),
  /** Nom du fichier → sortie. */
  outputs: z.record(z.string(), outputSchema),
});

/** Clé de cache. */
export type OracleCacheKey = z.infer<typeof cacheKeySchema>;
/** Une sortie notée au manifeste. */
export type OracleManifestOutput = z.infer<typeof outputSchema>;
/** Contenu du manifeste. */
export type OracleManifest = z.infer<typeof oracleManifestSchema>;

/**
 * Clé de cache d'une exécution.
 * @param input Commit de la copie, version de Perl, plateforme, scripts (chemin affiché → chemin lu).
 */
export function computeOracleCacheKey(input: {
  divinumOfficiumCommit: string;
  perlVersion: string;
  platform: string;
  scripts: Record<string, string>;
}): OracleCacheKey {
  const scripts = Object.fromEntries(
    Object.entries(input.scripts)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([label, path]) => [label, computeFileSha256Label(path)]),
  );
  return {
    divinumOfficiumCommit: input.divinumOfficiumCommit,
    scripts,
    perlVersion: input.perlVersion,
    platform: input.platform,
  };
}

/**
 * Deux clés de cache sont-elles égales ?
 * @param left Première clé.
 * @param right Seconde clé.
 */
export function isSameOracleCacheKey(left: OracleCacheKey, right: OracleCacheKey): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Lit le manifeste d'un dossier de sorties.
 * @param outputDirectory Dossier des sorties.
 * @param fileName Nom du manifeste.
 * @returns Le manifeste, ou `null` s'il n'existe pas.
 * @throws Error en français s'il est illisible ou invalide.
 */
export function readOracleManifest(outputDirectory: string, fileName: string): OracleManifest | null {
  const path = join(outputDirectory, fileName);
  if (!existsSync(path)) return null;
  const label = describeRepositoryPath(path);
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(`${label} : JSON illisible. Supprime-le : les sorties seront recalculées.`);
  }
  const result = validateWithSchema(oracleManifestSchema, value);
  if (!result.success) {
    throw new Error(
      `${label} invalide :\n- ${result.problems.join('\n- ')}\nSupprime-le : les sorties seront recalculées.`,
    );
  }
  return result.data;
}

/**
 * Sortie réutilisable : même clé de cache, notée au manifeste, fichier présent avec la même empreinte.
 * @param manifest Manifeste précédent, ou `null`.
 * @param cacheKey Clé de cache de l'exécution.
 * @param outputDirectory Dossier des sorties.
 * @param fileName Nom de la sortie.
 */
export function findReusableOutput(
  manifest: OracleManifest | null,
  cacheKey: OracleCacheKey,
  outputDirectory: string,
  fileName: string,
): OracleManifestOutput | null {
  if (manifest === null || !isSameOracleCacheKey(manifest.cacheKey, cacheKey)) return null;
  const output = manifest.outputs[fileName];
  if (output === undefined) return null;
  const path = join(outputDirectory, fileName);
  if (!existsSync(path) || computeFileSha256Label(path) !== output.sha256) return null;
  return output;
}

/**
 * Manifeste d'une exécution : les sorties de l'exécution, plus celles du manifeste précédent encore
 * valables (même clé), pour les années hors de la plage demandée.
 * @param cacheKey Clé de cache de l'exécution.
 * @param previous Manifeste précédent, ou `null`.
 * @param outputs Sorties de l'exécution (nom du fichier → sortie).
 */
export function buildOracleManifest(
  cacheKey: OracleCacheKey,
  previous: OracleManifest | null,
  outputs: ReadonlyMap<string, OracleManifestOutput>,
): OracleManifest {
  const kept = previous !== null && isSameOracleCacheKey(previous.cacheKey, cacheKey) ? previous.outputs : {};
  const entries = [...new Map([...Object.entries(kept), ...outputs])].sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
  const years = [...new Set(entries.flatMap(([, output]) => output.year ?? []))].sort((a, b) => a - b);
  return { schema: ORACLE_MANIFEST_SCHEMA_VERSION, cacheKey, years, outputs: Object.fromEntries(entries) };
}

/**
 * Écrit le manifeste (indentation de deux espaces).
 * @param outputDirectory Dossier des sorties.
 * @param fileName Nom du manifeste.
 * @param manifest Contenu.
 */
export function writeOracleManifest(
  outputDirectory: string,
  fileName: string,
  manifest: OracleManifest,
): void {
  writeFileSync(join(outputDirectory, fileName), `${JSON.stringify(manifest, null, 2)}\n`);
}
