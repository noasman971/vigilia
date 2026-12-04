/**
 * Nombres attendus de la comparaison : `tools/reference/expected-counts.json`, versionné.
 *
 * Pour chaque périmètre : le nombre de clés par statut, le nombre de textes de Vigilia par statut, les
 * « identiques sous condition », et la liste des textes non comparés qui portent la marque
 * « ⟦manquant … ⟧ » (clé et statut, sans le texte). Avec `--check`, un nombre qui change, ou un texte
 * marqué qui entre, sort ou change de statut, fait échouer la commande (code 1). Une sortie de Perl
 * partielle, un dossier oublié, un texte devenu introuvable, un texte retiré d'une clé que Divinum
 * Officium ne rend pas (`reported-missing-by-reference`, `unresolved-by-reference`) ou une marque
 * déplacée d'un texte à un autre ne passent donc plus en silence.
 *
 * Changement voulu : `npm run contenu:comparer -- --update-expected-counts`, puis relire le diff.
 * Le fichier ne contient aucun texte : des nombres, des clés et des statuts.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import {
  FIDELITY_SCOPES,
  FIDELITY_STATUSES,
  countFidelityEntries,
  listUncomparedMissingMarkerVariants,
  type FidelityEntry,
  type FidelityScope,
  type FidelityStatus,
} from './fidelity-comparison.ts';
import { describeRepositoryPath } from './paths.ts';

/** Commande qui réécrit expected-counts.json à partir de la mesure. */
export const UPDATE_EXPECTED_COUNTS_COMMAND = 'npm run contenu:comparer -- --update-expected-counts';

/** Conseil affiché quand un nombre change. */
export const EXPECTED_COUNTS_UPDATE_HINT =
  'Si c’est voulu, mets à jour tools/reference/expected-counts.json : ' +
  `« ${UPDATE_EXPECTED_COUNTS_COMMAND} », puis relis le diff.`;

/** Nom, dans expected-counts.json, de la liste des textes non comparés avec la marque. */
const MARKED_TEXTS_NAME = 'uncomparedMissingMarkerTexts';

const countSchema = z.number().int().nonnegative();

const FIDELITY_SCOPE_NAMES = FIDELITY_SCOPES.map((definition) => definition.scope);

/** Un nombre par statut, chaque statut présent. */
const statusCountsSchema = z.record(z.enum(FIDELITY_STATUSES), countSchema);

/**
 * Un objet plutôt qu'un tableau : Prettier garde un objet déplié tel que JSON.stringify l'écrit, mais
 * remet un tableau court sur une ligne, ce qui ferait échouer « format:check » après une mise à jour.
 */
const scopeCountsSchema = z.strictObject({
  statusCounts: statusCountsSchema,
  /** Textes de Vigilia (variantes `la`), par statut de leur clé. */
  vigiliaTextCounts: statusCountsSchema,
  conditionalIdenticalCount: countSchema,
  [MARKED_TEXTS_NAME]: z.record(z.string().min(1), z.enum(FIDELITY_STATUSES)),
});

/** Contenu de expected-counts.json : chaque périmètre, chaque statut, rien d'autre. */
export const expectedCountsFileSchema = z.strictObject({
  scopes: z.record(z.enum(FIDELITY_SCOPE_NAMES), scopeCountsSchema),
});

/** Nombres attendus d'un périmètre. */
export type ExpectedScopeCounts = z.infer<typeof scopeCountsSchema>;

/** Contenu de expected-counts.json. */
export type ExpectedCounts = z.infer<typeof expectedCountsFileSchema>;

/**
 * Un écart avec expected-counts.json : un nombre qui diffère, ou un texte marqué non comparé, présent
 * d'un seul côté ou avec un autre statut (`null` : absent de ce côté).
 */
export type ExpectedCountMismatch =
  | {
      scope: FidelityScope;
      /** Nom du nombre dans expected-counts.json, par exemple `statusCounts.identical`. */
      name: string;
      expected: number;
      measured: number;
    }
  | {
      scope: FidelityScope;
      name: typeof MARKED_TEXTS_NAME;
      /** Clé du texte : « domaine/fichier [section] », puis la condition entre parenthèses s'il en a une. */
      text: string;
      expected: FidelityStatus | null;
      measured: FidelityStatus | null;
    };

/**
 * Clé d'un texte marqué, telle qu'écrite dans expected-counts.json.
 * @param entry Entrée de la comparaison.
 * @param variantCondition Condition de la variante marquée, vide s'il n'y en a pas.
 */
function describeMarkedText(entry: FidelityEntry, variantCondition: string): string {
  const key = `${entry.domain}/${entry.file} [${entry.section}]`;
  return variantCondition === '' ? key : `${key} (${variantCondition})`;
}

/**
 * Textes non comparés avec la marque, rangés par clé : clé → statut.
 * @param entries Entrées d'un périmètre.
 */
function listMarkedTexts(entries: readonly FidelityEntry[]): Record<string, FidelityStatus> {
  const marked = entries.flatMap((entry) =>
    listUncomparedMissingMarkerVariants(entry).map(
      (variant) => [describeMarkedText(entry, variant.variantCondition), entry.status] as const,
    ),
  );
  return Object.fromEntries(marked.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)));
}

/**
 * Nombres d'une mesure, au format de expected-counts.json.
 * @param entries Toutes les entrées de la comparaison.
 */
export function measureExpectedCounts(entries: readonly FidelityEntry[]): ExpectedCounts {
  const scopes = Object.fromEntries(
    FIDELITY_SCOPES.map(({ scope }) => {
      const scopedEntries = entries.filter((entry) => entry.scope === scope);
      const counts = countFidelityEntries(scopedEntries);
      const scopeCounts: ExpectedScopeCounts = {
        statusCounts: counts.statusCounts,
        vigiliaTextCounts: counts.vigiliaTextCounts,
        conditionalIdenticalCount: counts.conditionalIdenticalCount,
        [MARKED_TEXTS_NAME]: listMarkedTexts(scopedEntries),
      };
      return [scope, scopeCounts];
    }),
  ) as ExpectedCounts['scopes'];
  return { scopes };
}

/** Les nombres d'un périmètre, nommés comme dans le fichier, dans l'ordre du fichier. */
const NAMED_COUNTS: { name: string; read: (counts: ExpectedScopeCounts) => number }[] = [
  ...FIDELITY_STATUSES.map((status) => ({
    name: `statusCounts.${status}`,
    read: (counts: ExpectedScopeCounts) => counts.statusCounts[status],
  })),
  ...FIDELITY_STATUSES.map((status) => ({
    name: `vigiliaTextCounts.${status}`,
    read: (counts: ExpectedScopeCounts) => counts.vigiliaTextCounts[status],
  })),
  { name: 'conditionalIdenticalCount', read: (counts) => counts.conditionalIdenticalCount },
];

/** Textes marqués d'un périmètre présents d'un seul côté, ou avec un autre statut. */
function compareMarkedTexts(
  scope: FidelityScope,
  expected: ExpectedScopeCounts,
  measured: ExpectedScopeCounts,
): ExpectedCountMismatch[] {
  const expectedTexts = expected[MARKED_TEXTS_NAME];
  const measuredTexts = measured[MARKED_TEXTS_NAME];
  const texts = [...new Set([...Object.keys(expectedTexts), ...Object.keys(measuredTexts)])].sort();
  return texts.flatMap((text) => {
    const expectedStatus = Object.hasOwn(expectedTexts, text) ? expectedTexts[text]! : null;
    const measuredStatus = Object.hasOwn(measuredTexts, text) ? measuredTexts[text]! : null;
    if (expectedStatus === measuredStatus) return [];
    return [{ scope, name: MARKED_TEXTS_NAME, text, expected: expectedStatus, measured: measuredStatus }];
  });
}

/**
 * Compare les nombres d'une mesure aux nombres attendus, puis la liste des textes marqués.
 * @param expected Nombres lus dans expected-counts.json.
 * @param measured Nombres de la mesure (`measureExpectedCounts`).
 * @returns Chaque écart, périmètre par périmètre ; vide si tout est égal.
 */
export function compareExpectedCounts(
  expected: ExpectedCounts,
  measured: ExpectedCounts,
): ExpectedCountMismatch[] {
  const mismatches: ExpectedCountMismatch[] = [];
  for (const { scope } of FIDELITY_SCOPES) {
    for (const { name, read } of NAMED_COUNTS) {
      const expectedValue = read(expected.scopes[scope]);
      const measuredValue = read(measured.scopes[scope]);
      if (measuredValue !== expectedValue) {
        mismatches.push({ scope, name, expected: expectedValue, measured: measuredValue });
      }
    }
    mismatches.push(...compareMarkedTexts(scope, expected.scopes[scope], measured.scopes[scope]));
  }
  return mismatches;
}

/**
 * Un écart, en une ligne.
 * @param mismatch Nombre ou texte marqué qui diffère.
 */
export function describeExpectedCountMismatch(mismatch: ExpectedCountMismatch): string {
  if (!('text' in mismatch)) {
    return `${mismatch.scope} ${mismatch.name} : attendu ${mismatch.expected}, mesuré ${mismatch.measured}`;
  }
  const expected = mismatch.expected ?? 'absent';
  const measured = mismatch.measured ?? 'absent';
  return `${mismatch.scope} ${mismatch.name} « ${mismatch.text} » : attendu ${expected}, mesuré ${measured}`;
}

/**
 * Valide le contenu de expected-counts.json.
 * @param value JSON analysé.
 * @param sourceLabel Nom du fichier dans le message d'erreur.
 * @throws Error en français si le contenu est invalide.
 */
export function parseExpectedCounts(value: unknown, sourceLabel = 'expected-counts.json'): ExpectedCounts {
  const result = validateWithSchema(expectedCountsFileSchema, value);
  if (!result.success) throw new Error(`${sourceLabel} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/**
 * Lit et valide expected-counts.json.
 * @param path Chemin du fichier.
 * @throws Error en français si le fichier manque ou est invalide.
 */
export function readExpectedCounts(path: string): ExpectedCounts {
  const label = describeRepositoryPath(path);
  if (!existsSync(path)) {
    throw new Error(`${label} absent. Lance « ${UPDATE_EXPECTED_COUNTS_COMMAND} », puis versionne-le.`);
  }
  return parseExpectedCounts(JSON.parse(readFileSync(path, 'utf8')), label);
}

/**
 * Écrit expected-counts.json (indentation de deux espaces, comme Prettier).
 * @param path Chemin du fichier.
 * @param counts Nombres de la mesure.
 */
export function writeExpectedCounts(path: string, counts: ExpectedCounts): void {
  writeFileSync(path, `${JSON.stringify(parseExpectedCounts(counts), null, 2)}\n`);
}
