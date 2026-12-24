/**
 * Nombres attendus de la comparaison liturgique : `tools/reference/liturgy-expected-counts.json`,
 * versionné, sans texte (ADR 0008, section 8.7). Des objets seulement, jamais de tableau : Prettier
 * remet un tableau court sur une ligne, et `format:check` échouerait après une mise à jour.
 *
 * Deux sortes de champs :
 * - déclarés à la main, gardés par `--update-expected-counts` : `comparedKeys` (chaque lot active ses
 *   clés) et `platformDependentDays` (procédure de l'ADR, section 8.9) ;
 * - mesurés : tout le reste. Avec `--check`, un nombre qui bouge fait échouer la commande (code 1).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeRepositoryPath } from '../paths.ts';
import { KEY_FAMILIES, isKeyFamily, type KeyFamily } from './comparable-day.ts';

/** Commande qui réécrit le fichier à partir de la mesure. */
export const UPDATE_LITURGY_EXPECTED_COUNTS_COMMAND = 'npm run liturgie:comparer -- --update-expected-counts';

/** Conseil affiché quand un nombre change. */
export const LITURGY_EXPECTED_COUNTS_UPDATE_HINT =
  'Si c’est voulu, mets à jour tools/reference/liturgy-expected-counts.json : ' +
  `« ${UPDATE_LITURGY_EXPECTED_COUNTS_COMMAND} », puis relis le diff et justifie-le au commit.`;

const countSchema = z.number().int().nonnegative();
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
// Retour `boolean` explicite : sans prédicat de type, la clé reste une chaîne (un `z.record` à clés
// connues serait exhaustif).
const keyFamilySchema = z
  .string()
  .refine((value): boolean => isKeyFamily(value), { error: 'famille de clés inconnue' });

/** Nombres d'une famille active, passe de fidélité. */
const familyCountsSchema = z.strictObject({
  identical: countSchema,
  identicalModuloBlankLines: countSchema,
  different: countSchema,
  classified: countSchema,
});

const rangeSchema = z
  .strictObject({
    first: isoDateSchema,
    last: isoDateSchema,
    days: countSchema,
    masses: countSchema,
    properSections: countSchema,
  })
  .refine(
    (range) => range.first.endsWith('-01-01') && range.last.endsWith('-12-31') && range.first <= range.last,
    {
      error: 'années civiles entières attendues (du 1er janvier au 31 décembre)',
    },
  );

/** Contenu du fichier. */
export const liturgyExpectedCountsSchema = z.strictObject({
  range: rangeSchema,
  policies: z.strictObject({ fidelity: z.literal('divinum-officium'), settings: z.literal('current') }),
  comparedKeys: z.record(keyFamilySchema, z.literal('active')),
  keys: z.record(keyFamilySchema, familyCountsSchema),
  oracleConsistency: z.strictObject({ laudesEqualsMass: countSchema }),
  decisionDisagreements: z.record(
    z.string().regex(/^[a-z][A-Za-z0-9]*$/u),
    z.strictObject({ optionsDisagreeDays: countSchema, attributedDifferences: countSchema }),
  ),
  pendingR1: countSchema,
  oracleFingerprints: z.strictObject({
    platform: z.string().min(1),
    divinumOfficiumCommit: z.string().regex(/^[0-9a-f]{40}$/u),
    outputs: z.record(
      z.string().regex(/^(?:horas|missa|propers|ordinary)-\d{4}\.jsonl$/u),
      z.string().regex(/^sha256:[0-9a-f]{64}$/u),
    ),
  }),
  platformDependentDays: z.record(isoDateSchema, z.string().trim().min(1)),
  transferTables: z.strictObject({ tables: countSchema, compared: countSchema, identical: countSchema }),
});

/** Contenu de `liturgy-expected-counts.json`. */
export type LiturgyExpectedCounts = z.infer<typeof liturgyExpectedCountsSchema>;

/** Nombres d'une famille active. */
export type FamilyCounts = z.infer<typeof familyCountsSchema>;

/**
 * Valide le contenu du fichier.
 * @param value JSON analysé.
 * @param sourceLabel Nom du fichier dans le message d'erreur.
 * @throws Error en français si le contenu est invalide.
 */
export function parseLiturgyExpectedCounts(value: unknown, sourceLabel: string): LiturgyExpectedCounts {
  const result = validateWithSchema(liturgyExpectedCountsSchema, value);
  if (!result.success) throw new Error(`${sourceLabel} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/**
 * Lit et valide le fichier.
 * @param path Chemin du fichier.
 * @throws Error en français si le fichier manque ou est invalide.
 */
export function readLiturgyExpectedCounts(path: string): LiturgyExpectedCounts {
  const label = describeRepositoryPath(path);
  if (!existsSync(path)) throw new Error(`${label} absent : il est versionné (ADR 0008, section 8.7).`);
  return parseLiturgyExpectedCounts(JSON.parse(readFileSync(path, 'utf8')), label);
}

/**
 * Écrit le fichier (indentation de deux espaces, comme Prettier), après validation.
 * @param path Chemin du fichier.
 * @param counts Nombres à écrire.
 */
export function writeLiturgyExpectedCounts(path: string, counts: LiturgyExpectedCounts): void {
  writeFileSync(
    path,
    `${JSON.stringify(parseLiturgyExpectedCounts(counts, describeRepositoryPath(path)), null, 2)}\n`,
  );
}

/**
 * Familles actives, dans l'ordre des rapports.
 * @param counts Nombres attendus.
 */
export function listActiveFamilies(counts: LiturgyExpectedCounts): KeyFamily[] {
  return KEY_FAMILIES.filter((family) => Object.hasOwn(counts.comparedKeys, family));
}

/** Un nombre (ou une empreinte) qui diffère : chemin dans le fichier, valeurs en JSON (`absent`). */
export type LiturgyExpectedCountMismatch = { name: string; expected: string; measured: string };

/** Feuilles d'un objet : chemin pointé → valeur en JSON. La plateforme n'est pas une mesure. */
function flattenCounts(value: unknown, prefix: string, leaves: Map<string, string>): Map<string, string> {
  if (typeof value !== 'object' || value === null) {
    leaves.set(prefix, JSON.stringify(value));
    return leaves;
  }
  for (const [key, child] of Object.entries(value)) {
    const name = prefix === '' ? key : `${prefix}.${key}`;
    if (name !== 'oracleFingerprints.platform') flattenCounts(child, name, leaves);
  }
  return leaves;
}

/**
 * Compare une mesure aux nombres attendus, feuille par feuille (`comparedKeys` et
 * `platformDependentDays` compris : la mesure les reprend du fichier, ils ne diffèrent donc jamais).
 * @param expected Nombres lus dans le fichier.
 * @param measured Nombres de la mesure.
 * @returns Chaque feuille qui diffère, triées ; vide si tout est égal.
 */
export function compareLiturgyExpectedCounts(
  expected: LiturgyExpectedCounts,
  measured: LiturgyExpectedCounts,
): LiturgyExpectedCountMismatch[] {
  const left = flattenCounts(expected, '', new Map());
  const right = flattenCounts(measured, '', new Map());
  const names = [...new Set([...left.keys(), ...right.keys()])].sort();
  return names.flatMap((name) => {
    const expectedValue = left.get(name) ?? 'absent';
    const measuredValue = right.get(name) ?? 'absent';
    return expectedValue === measuredValue
      ? []
      : [{ name, expected: expectedValue, measured: measuredValue }];
  });
}

/**
 * Un écart, en une ligne, sans texte.
 * @param mismatch Feuille qui diffère.
 */
export function describeLiturgyExpectedCountMismatch(mismatch: LiturgyExpectedCountMismatch): string {
  return `${mismatch.name} : attendu ${mismatch.expected}, mesuré ${mismatch.measured}`;
}
