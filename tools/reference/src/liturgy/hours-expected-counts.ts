/**
 * Nombres attendus de la comparaison des heures : `tools/reference/hours-expected-counts.json`, versionné,
 * sans texte. À part de `liturgy-expected-counts.json` : la comparaison du calendrier et de la messe n'en
 * dépend pas. Des objets seulement, jamais de tableau (Prettier remettrait un tableau court sur une ligne).
 *
 * - Déclarés à la main, gardés par `--update-expected-counts` : `range.first` et `range.last`,
 *   `comparedKeys` (chaque lot active ses clés).
 * - Mesurés : tout le reste. Avec `--check`, un nombre qui bouge fait échouer la commande.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeRepositoryPath } from '../paths.ts';
import { findHourKey } from './hours-keys.ts';
import { HOURS_TEMPLATE_STATES } from './hours-line.ts';

/** Conseil affiché quand un nombre change. */
export const HOURS_EXPECTED_COUNTS_UPDATE_HINT =
  'Si c’est voulu : « npm run liturgie:comparer -- --hours --update-expected-counts », puis relis le diff de ' +
  'tools/reference/hours-expected-counts.json et justifie-le au commit.';

const countSchema = z.number().int().nonnegative();
const monthSchema = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/u);
// Retour `boolean` explicite : la clé reste une chaîne (un `z.record` à clés connues serait exhaustif).
const familySchema = z.string().refine((value): boolean => findHourKey(value) !== null);

const familyCountsSchema = z.strictObject({
  identical: countSchema,
  identicalModuloBlankLines: countSchema,
  different: countSchema,
  /** Vides des deux côtés : cela ne prouve rien. */
  bothEmpty: countSchema,
  /** Heures « Special » : non comparées. */
  special: countSchema,
});

/** Contenu du fichier. */
export const hoursExpectedCountsSchema = z.strictObject({
  range: z
    .strictObject({ first: monthSchema, last: monthSchema, days: countSchema, hours: countSchema })
    .refine((range) => range.first <= range.last, { error: 'premier mois après le dernier' }),
  template: z.enum(HOURS_TEMPLATE_STATES),
  policies: z.strictObject({ fidelity: z.literal('divinum-officium'), settings: z.literal('current') }),
  comparedKeys: z.record(familySchema, z.literal('active')),
  keys: z.record(familySchema, familyCountsSchema),
  /** Décision → écarts des réglages qui lui sont attribués, jour et lendemain réunis le soir. */
  attributedDifferences: z.record(z.string().regex(/^[a-z][A-Za-z0-9]*$/u), countSchema),
  crossCheck: z.strictObject({
    days: countSchema,
    sameWinner: countSchema,
    sameState: countSchema,
    sameCommemorations: countSchema,
    withoutCommemorations: countSchema,
  }),
  oracleFingerprints: z.strictObject({
    platform: z.string().min(1),
    divinumOfficiumCommit: z.string().regex(/^[0-9a-f]{40}$/u),
    outputs: z.record(
      z.string().regex(/^hours-\d{4}-\d{2}\.jsonl$/u),
      z.string().regex(/^sha256:[0-9a-f]{64}$/u),
    ),
  }),
});

/** Contenu de `hours-expected-counts.json`. */
export type HoursExpectedCounts = z.infer<typeof hoursExpectedCountsSchema>;

/**
 * Valide le contenu du fichier.
 * @param value JSON analysé.
 * @param sourceLabel Nom du fichier dans le message d'erreur.
 * @throws Error en français si le contenu est invalide.
 */
export function parseHoursExpectedCounts(value: unknown, sourceLabel: string): HoursExpectedCounts {
  const result = validateWithSchema(hoursExpectedCountsSchema, value);
  if (!result.success) throw new Error(`${sourceLabel} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/**
 * Lit et valide le fichier.
 * @param path Chemin du fichier.
 * @throws Error en français si le fichier manque ou est invalide.
 */
export function readHoursExpectedCounts(path: string): HoursExpectedCounts {
  const label = describeRepositoryPath(path);
  if (!existsSync(path)) throw new Error(`${label} absent : il est versionné.`);
  return parseHoursExpectedCounts(JSON.parse(readFileSync(path, 'utf8')), label);
}

/**
 * Écrit le fichier (indentation de deux espaces, comme Prettier), après validation.
 * @param path Chemin du fichier.
 * @param counts Nombres à écrire.
 */
export function writeHoursExpectedCounts(path: string, counts: HoursExpectedCounts): void {
  const valid = parseHoursExpectedCounts(counts, describeRepositoryPath(path));
  writeFileSync(path, `${JSON.stringify(valid, null, 2)}\n`);
}

/** Feuilles d'un objet : chemin pointé → valeur en JSON. La plateforme n'est pas une mesure. */
function flatten(value: unknown, prefix: string, leaves: Map<string, string>): Map<string, string> {
  if (typeof value !== 'object' || value === null) return leaves.set(prefix, JSON.stringify(value));
  for (const [key, child] of Object.entries(value)) {
    const name = prefix === '' ? key : `${prefix}.${key}`;
    if (name !== 'oracleFingerprints.platform') flatten(child, name, leaves);
  }
  return leaves;
}

/**
 * Compare une mesure aux nombres attendus, feuille par feuille.
 * @param expected Nombres lus dans le fichier.
 * @param measured Nombres de la mesure.
 * @returns Une phrase par feuille qui diffère, triées ; vide si tout est égal.
 */
export function listHoursCountMismatches(
  expected: HoursExpectedCounts,
  measured: HoursExpectedCounts,
): string[] {
  const left = flatten(expected, '', new Map());
  const right = flatten(measured, '', new Map());
  const names = [...new Set([...left.keys(), ...right.keys()])].sort();
  return names
    .filter((name) => left.get(name) !== right.get(name))
    .map((name) => `${name} : attendu ${left.get(name) ?? 'absent'}, mesuré ${right.get(name) ?? 'absent'}`);
}
