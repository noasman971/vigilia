/**
 * Rapports de la comparaison (ADR 0007, section 6.6), écrits dans `.cache/reference/fidelity/`,
 * ignoré par Git :
 * - `summary.json` : chiffres et clés, sans texte ; textes non comparés avec la marque « ⟦manquant »,
 *   écarts avec `expected-counts.json` (nombres, textes marqués) ;
 * - `differences.json` : chaque écart avec les deux textes, et les listes de clés ;
 * - `report.md` : lecture humaine, avec un extrait autour de chaque écart.
 */
import { MISSING_REFERENCE_MARKER_PREFIX, type TextDomain } from '@vigilia/content-schema';
import type { ContentDatabaseSchema, ExclusionKind } from '@vigilia/content-builder';
import {
  DIFFERENCE_CATEGORIES,
  type ClassificationOutcome,
  type ClassifiedDifference,
  type DifferenceCategory,
  type StaleClassification,
} from './classifications.ts';
import {
  EXPECTED_COUNTS_UPDATE_HINT,
  compareExpectedCounts,
  describeExpectedCountMismatch,
  measureExpectedCounts,
  type ExpectedCountMismatch,
  type ExpectedCounts,
} from './expected-counts.ts';
import {
  FIDELITY_SCOPES,
  countFidelityEntries,
  listUncomparedMissingMarkerVariants,
  type FidelityCounts,
  type FidelityEntry,
  type FidelityScope,
  type FidelityStatus,
} from './fidelity-comparison.ts';
import { locateFirstDifference, normalizeWhitespace } from './normalization.ts';
import type { RawPreambleResult } from './raw-preamble-check.ts';
import type { PerlDiagnostics } from './reference-dump.ts';

/** Ce qui situe une mesure : quand, sur quoi, avec quoi. */
export type FidelityRunContext = {
  /** Date de la mesure, UTC, à la seconde. */
  comparedAt: string;
  durationSeconds: number;
  perlDurationSeconds: number;
  rubricsVersion: string;
  divinumOfficium: { repositoryUrl: string; commit: string };
  database: {
    path: string;
    schemaVersion: ContentDatabaseSchema;
    contentFingerprint: string | null;
    fileSha256: string;
    divinumOfficiumCommit: string | null;
  };
  perl: { executable: string; origin: string };
  diagnostics: Omit<PerlDiagnostics, 'otherMessages'>;
};

/** Écarts par catégorie, `unclassified` compris. */
export type CategoryCounts = Record<DifferenceCategory | 'unclassified', number>;

/** Chiffres d'un périmètre (ou du total). */
export type ScopeSummary = FidelityCounts & {
  scope: FidelityScope | 'total';
  label: string;
  /** Les mêmes chiffres hors clés `__preamble` (mesure du 1er décembre). */
  withoutPreamble: FidelityCounts;
  differenceCategoryCounts: CategoryCounts;
  /** Fichiers sans en-tête comparés au fichier brut (`do_read`). */
  rawPreambleCheck: { checkedCount: number; identicalCount: number; dayDependentInVigiliaCount: number };
};

/** Une clé, sans texte. */
export type SectionKeyRecord = { domain: TextDomain; file: string; section: string };

/** Un texte d'une clé non comparée qui porte la marque « ⟦manquant … ⟧ », sans son texte. */
export type UncomparedMissingMarkerText = SectionKeyRecord & {
  scope: FidelityScope;
  status: FidelityStatus;
  variantCondition: string;
  /** Renvois introuvables lus dans les marques, « Fichier:Section ». */
  missingReferences: string[];
};

/** Contenu de summary.json. */
export type FidelitySummary = FidelityRunContext & {
  scopes: ScopeSummary[];
  total: ScopeSummary;
  differences: (SectionKeyRecord & {
    scope: FidelityScope;
    status: FidelityStatus;
    category: DifferenceCategory | 'unclassified';
  })[];
  staleClassifications: StaleClassification[];
  /** Préambules de Vigilia qui ne sont pas, aux espaces près, le fichier brut. */
  rawPreambleDifferences: Omit<RawPreambleResult, 'isIdenticalToRawFile'>[];
  /** Textes non comparés qui portent la marque « ⟦manquant … ⟧ ». */
  uncomparedMissingMarkerTexts: UncomparedMissingMarkerText[];
  /** Écarts de la mesure avec tools/reference/expected-counts.json : nombres et textes marqués. */
  expectedCountMismatches: ExpectedCountMismatch[];
  /**
   * Critère de `--check` : vrai s'il ne reste ni écart non classé, ni classement périmé, ni écart avec
   * expected-counts.json (nombre, ou texte marqué entré, sorti ou changé de statut).
   */
  isCheckSuccessful: boolean;
};

/** Fin de la marque « ⟦manquant Fichier:Section⟧ » (divinum-officium-corpus.ts de content-builder). */
const MISSING_REFERENCE_MARKER_END = '⟧';

/**
 * Renvois introuvables d'un texte, lus dans ses marques « ⟦manquant Fichier:Section⟧ ».
 * @param content Texte de la base.
 */
function listMissingReferences(content: string): string[] {
  const references: string[] = [];
  let start = content.indexOf(MISSING_REFERENCE_MARKER_PREFIX);
  while (start >= 0) {
    const referenceStart = start + MISSING_REFERENCE_MARKER_PREFIX.length;
    const end = content.indexOf(MISSING_REFERENCE_MARKER_END, referenceStart);
    if (end < 0) break;
    references.push(content.slice(referenceStart, end));
    start = content.indexOf(MISSING_REFERENCE_MARKER_PREFIX, end);
  }
  return references;
}

function listUncomparedMissingMarkerTexts(entries: readonly FidelityEntry[]): UncomparedMissingMarkerText[] {
  return entries.flatMap((entry) =>
    listUncomparedMissingMarkerVariants(entry).map((variant) => ({
      domain: entry.domain,
      file: entry.file,
      section: entry.section,
      scope: entry.scope,
      status: entry.status,
      variantCondition: variant.variantCondition,
      missingReferences: listMissingReferences(variant.content),
    })),
  );
}

function createEmptyCategoryCounts(): CategoryCounts {
  return Object.fromEntries(
    [...DIFFERENCE_CATEGORIES, 'unclassified'].map((category) => [category, 0]),
  ) as CategoryCounts;
}

function summarizeScope(
  scope: FidelityScope | 'total',
  label: string,
  entries: readonly FidelityEntry[],
  outcome: ClassificationOutcome,
  rawResults: readonly RawPreambleResult[],
): ScopeSummary {
  const differenceCategoryCounts = createEmptyCategoryCounts();
  for (const difference of outcome.differences) {
    if (scope === 'total' || difference.entry.scope === scope)
      differenceCategoryCounts[difference.category]++;
  }
  const scopedRawResults = rawResults.filter((result) => scope === 'total' || result.scope === scope);
  return {
    scope,
    label,
    ...countFidelityEntries(entries),
    withoutPreamble: countFidelityEntries(entries.filter((entry) => !entry.isPreamble)),
    differenceCategoryCounts,
    rawPreambleCheck: {
      checkedCount: scopedRawResults.length,
      identicalCount: scopedRawResults.filter((result) => result.isIdenticalToRawFile).length,
      dayDependentInVigiliaCount: scopedRawResults.filter((result) => result.isDayDependentInVigilia).length,
    },
  };
}

function listRawPreambleDifferences(
  rawResults: readonly RawPreambleResult[],
): FidelitySummary['rawPreambleDifferences'] {
  return rawResults
    .filter((result) => !result.isIdenticalToRawFile)
    .map(({ domain, file, scope, isDayDependentInVigilia }) => ({
      domain,
      file,
      scope,
      isDayDependentInVigilia,
    }));
}

function listSummaryDifferences(outcome: ClassificationOutcome): FidelitySummary['differences'] {
  return outcome.differences.map(({ entry, category }) => ({
    domain: entry.domain,
    file: entry.file,
    section: entry.section,
    scope: entry.scope,
    status: entry.status,
    category,
  }));
}

/**
 * Construit summary.json.
 * @param context Date, commit, base, Perl.
 * @param entries Toutes les entrées de la comparaison.
 * @param outcome Écarts classés et classements périmés.
 * @param rawResults Contrôle des fichiers sans en-tête.
 * @param expectedCounts Nombres lus dans expected-counts.json (ceux de la mesure, s'il vient d'être réécrit).
 */
export function buildFidelitySummary(
  context: FidelityRunContext,
  entries: readonly FidelityEntry[],
  outcome: ClassificationOutcome,
  rawResults: readonly RawPreambleResult[],
  expectedCounts: ExpectedCounts,
): FidelitySummary {
  const scopes = FIDELITY_SCOPES.map((definition) =>
    summarizeScope(
      definition.scope,
      definition.label,
      entries.filter((entry) => entry.scope === definition.scope),
      outcome,
      rawResults,
    ),
  );
  const total = summarizeScope('total', 'Total', entries, outcome, rawResults);
  const expectedCountMismatches = compareExpectedCounts(expectedCounts, measureExpectedCounts(entries));
  return {
    ...context,
    scopes,
    total,
    differences: listSummaryDifferences(outcome),
    staleClassifications: outcome.staleClassifications,
    rawPreambleDifferences: listRawPreambleDifferences(rawResults),
    uncomparedMissingMarkerTexts: listUncomparedMissingMarkerTexts(entries),
    expectedCountMismatches,
    isCheckSuccessful:
      total.differenceCategoryCounts.unclassified === 0 &&
      outcome.staleClassifications.length === 0 &&
      expectedCountMismatches.length === 0,
  };
}

/** Un écart avec ses textes (differences.json). */
export type DetailedDifference = SectionKeyRecord & {
  scope: FidelityScope;
  status: FidelityStatus;
  category: DifferenceCategory | 'unclassified';
  explanation: string | null;
  vigiliaTextSha256: string | null;
  referenceTextSha256: string | null;
  /** Textes normalisés (aux espaces près). */
  vigiliaText: string | null;
  referenceText: string | null;
  firstDifferenceIndex: number | null;
  vigiliaExcerpt: string | null;
  referenceExcerpt: string | null;
};

/** Contenu de differences.json. */
export type FidelityDifferences = {
  differences: DetailedDifference[];
  missingFromVigilia: SectionKeyRecord[];
  absentFromReference: SectionKeyRecord[];
  reportedMissingByReference: SectionKeyRecord[];
  unresolvedByReference: SectionKeyRecord[];
  dayDependent: (SectionKeyRecord & { variantCount: number })[];
  excluded: (SectionKeyRecord & { kind: ExclusionKind; element: string })[];
};

function toKey(entry: FidelityEntry): SectionKeyRecord {
  return { domain: entry.domain, file: entry.file, section: entry.section };
}

function detailDifference({
  entry,
  category,
  classification,
  fingerprints,
}: ClassifiedDifference): DetailedDifference {
  const [variant] = entry.vigiliaVariants;
  const vigiliaText = variant === undefined ? null : normalizeWhitespace(variant.content);
  const referenceText = entry.referenceText === null ? null : normalizeWhitespace(entry.referenceText);
  const location =
    vigiliaText !== null && referenceText !== null ? locateFirstDifference(vigiliaText, referenceText) : null;
  return {
    ...toKey(entry),
    scope: entry.scope,
    status: entry.status,
    category,
    explanation: classification?.explanation ?? null,
    ...fingerprints,
    vigiliaText,
    referenceText,
    firstDifferenceIndex: location?.firstDifferenceIndex ?? null,
    vigiliaExcerpt: location?.vigiliaExcerpt ?? null,
    referenceExcerpt: location?.referenceExcerpt ?? null,
  };
}

/**
 * Construit differences.json.
 * @param entries Toutes les entrées de la comparaison.
 * @param outcome Écarts classés.
 */
export function buildFidelityDifferences(
  entries: readonly FidelityEntry[],
  outcome: ClassificationOutcome,
): FidelityDifferences {
  const withStatus = (status: FidelityStatus) => entries.filter((entry) => entry.status === status);
  return {
    differences: outcome.differences.map(detailDifference),
    missingFromVigilia: withStatus('missing-from-vigilia').map(toKey),
    absentFromReference: withStatus('absent-from-reference').map(toKey),
    reportedMissingByReference: withStatus('reported-missing-by-reference').map(toKey),
    unresolvedByReference: withStatus('unresolved-by-reference').map(toKey),
    dayDependent: withStatus('day-dependent').map((entry) => ({
      ...toKey(entry),
      variantCount: entry.vigiliaVariants.length,
    })),
    excluded: withStatus('excluded').map((entry) => ({
      ...toKey(entry),
      kind: entry.exclusion?.kind ?? 'file',
      element: entry.exclusion?.element ?? '',
    })),
  };
}

/** Libellés français des statuts, pour le rapport Markdown. */
export const STATUS_LABELS: Record<FidelityStatus, string> = {
  'reported-missing-by-reference': 'Introuvables pour Divinum Officium (« is missing! »)',
  'unresolved-by-reference': 'Renvois non résolus par Divinum Officium',
  excluded: 'Exclus par une règle de tri',
  'missing-from-vigilia': 'Absents de Vigilia',
  'absent-from-reference': 'Absents de Divinum Officium',
  'day-dependent': 'Dépendant du jour',
  identical: 'Identiques',
  different: 'Différents',
};

/** Libellés français des catégories. */
export const CATEGORY_LABELS: Record<DifferenceCategory | 'unclassified', string> = {
  'vigilia-bug': 'bug chez nous',
  'divinum-officium-bug': 'bug chez Divinum Officium',
  'documented-choice': 'choix documenté',
  'owner-decision': 'décision du propriétaire',
  unclassified: 'non classé',
};

/**
 * Formate un nombre à la française, avec une espace simple entre les milliers (comme docs/).
 * @param value Nombre entier.
 */
export function formatCount(value: number): string {
  return value.toLocaleString('fr-FR').replace(/\s/g, ' ');
}

function describeKey(key: SectionKeyRecord): string {
  return `${key.domain}/${key.file} [${key.section}]`;
}

function renderScopeRow(summary: ScopeSummary): string {
  const counts = summary.statusCounts;
  const cells = [
    summary.scope === 'total' ? '**Total**' : summary.label,
    formatCount(summary.keyCount),
    formatCount(summary.comparableCount),
    formatCount(counts.identical),
    formatCount(summary.identicalExactlyCount),
    formatCount(summary.conditionalIdenticalCount),
    formatCount(counts.different),
    formatCount(counts['day-dependent']),
    formatCount(counts['reported-missing-by-reference']),
    formatCount(counts['unresolved-by-reference']),
    formatCount(counts['missing-from-vigilia']),
    formatCount(counts.excluded),
    formatCount(counts['absent-from-reference']),
  ];
  return `| ${cells.join(' | ')} |`;
}

function renderFence(text: string): string[] {
  const fence = text.includes('```') ? '~~~~' : '```';
  return [`${fence}text`, text, fence];
}

function renderHeader(summary: FidelitySummary): string[] {
  const { database, diagnostics } = summary;
  const fingerprint =
    database.contentFingerprint === null ? '(schéma 0 : aucune)' : `\`${database.contentFingerprint}\``;
  return [
    '# Fidélité des textes latins à Divinum Officium',
    '',
    'Rapport généré par `npm run contenu:comparer` (`tools/reference`). Ne pas versionner : il contient des textes.',
    '',
    `- Date de mesure : ${summary.comparedAt}`,
    `- Divinum Officium : commit \`${summary.divinumOfficium.commit}\`, version « ${summary.rubricsVersion} »`,
    `- Base : \`${database.path}\`, schéma ${database.schemaVersion}, empreinte du contenu ${fingerprint}, fichier \`${database.fileSha256}\``,
    `- Perl : ${diagnostics.perlVersion ?? '?'} (${summary.perl.origin === 'path' ? 'PATH' : 'Git pour Windows'})`,
    `- Durée : ${summary.durationSeconds} s, dont ${summary.perlDurationSeconds} s pour Perl`,
    `- Extraction : ${formatCount(diagnostics.fileCount ?? 0)} fichiers, ${formatCount(diagnostics.sectionCount ?? 0)} sections, ${formatCount(diagnostics.preambleCount ?? 0)} préambules, ${formatCount(diagnostics.warningCount ?? 0)} avertissements de Perl`,
    '',
  ];
}

function renderScopeTable(summary: FidelitySummary): string[] {
  return [
    '## Chiffres par périmètre',
    '',
    'Comparaison aux espaces près. « Comparables » = identiques + différents. « Sous condition » : la',
    'seule variante de la clé a une condition ; Divinum Officium l’a rendue sans jour, où cette',
    'condition était vraie. Elle peut être fausse le jour où le texte s’affiche.',
    '',
    '| Périmètre | Clés | Comparables | Identiques | dont à l’octet | dont sous condition | Différents | Dépendant du jour | Introuvables pour DO | Renvois non résolus par DO | Absents de Vigilia | Exclus | Absents de DO |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...summary.scopes.filter((scope) => scope.keyCount > 0 || scope.scope !== 'other').map(renderScopeRow),
    renderScopeRow(summary.total),
    '',
  ];
}

/** La mesure du 1er décembre comptait ensemble « is missing! » et renvois « @ » : 79 non résolus. */
function renderDecemberMeasure(summary: FidelitySummary): string[] {
  const propers = summary.scopes.find((scope) => scope.scope === 'propers-and-commons');
  if (propers === undefined) return [];
  const counts = propers.withoutPreamble.statusCounts;
  const reportedMissing = counts['reported-missing-by-reference'];
  const unresolved = counts['unresolved-by-reference'];
  return [
    '## Mesure du 1er décembre 2026 refaite (propres et communs, hors `__preamble`)',
    '',
    `${formatCount(counts.identical)} identiques sur ${formatCount(propers.withoutPreamble.comparableCount)} comparables, ${formatCount(counts.different)} différents, ${formatCount(counts['day-dependent'])} dépendant du jour, ${formatCount(reportedMissing + unresolved)} non résolus par Divinum Officium (${formatCount(reportedMissing)} « is missing! », ${formatCount(unresolved)} renvois « @ »).`,
    'Attendu sur la base de phase 0 : 31 366 sur 31 374, 8 différents, 144 dépendant du jour, 79 non résolus.',
    '',
  ];
}

function renderDifference(difference: DetailedDifference): string[] {
  const lines = [
    `### ${describeKey(difference)}`,
    '',
    `- Statut : \`${difference.status}\` ; périmètre : ${difference.scope} ; classement : **${CATEGORY_LABELS[difference.category]}**`,
  ];
  if (difference.explanation) lines.push(`- Explication : ${difference.explanation}`);
  if (difference.firstDifferenceIndex !== null) {
    lines.push(`- Premier caractère différent : ${difference.firstDifferenceIndex} (texte normalisé)`);
  }
  lines.push(
    `- Empreintes : Vigilia \`${difference.vigiliaTextSha256 ?? 'null'}\`, Divinum Officium \`${difference.referenceTextSha256 ?? 'null'}\``,
    '',
  );
  if (difference.vigiliaExcerpt !== null && difference.referenceExcerpt !== null) {
    lines.push(
      'Vigilia :',
      '',
      ...renderFence(difference.vigiliaExcerpt),
      '',
      'Divinum Officium :',
      '',
      ...renderFence(difference.referenceExcerpt),
      '',
    );
  }
  return lines;
}

function renderDifferences(differences: FidelityDifferences): string[] {
  const lines = [`## Écarts (${differences.differences.length})`, ''];
  if (differences.differences.length === 0) lines.push('Aucun.', '');
  for (const difference of differences.differences) lines.push(...renderDifference(difference));
  return lines;
}

function renderStaleClassifications(summary: FidelitySummary): string[] {
  const stale = summary.staleClassifications;
  const lines = [`## Classements périmés (${stale.length})`, ''];
  if (stale.length === 0) return [...lines, 'Aucun.', ''];
  for (const item of stale) {
    lines.push(
      `- ${describeKey(item)} : classé \`${item.classifiedStatus}\`, statut actuel \`${item.currentStatus ?? 'absent'}\` (${item.reasons.join(', ')})`,
    );
  }
  return [...lines, ''];
}

function renderRawPreambleCheck(summary: FidelitySummary): string[] {
  const raw = summary.total.rawPreambleCheck;
  const lines = [
    '## Fichiers sans en-tête face au fichier brut',
    '',
    'Divinum Officium lit les psaumes (`horasscripts.pl`, `sub psalm`) et l’ordinaire de la messe (`missa/ordo.pl`, `sub getordinarium`) par `do_read`, pas par `setupstring`. Le traitement de leurs lignes conditionnelles à l’affichage reste à établir (phase 3 pour l’ordinaire de la messe, phase 5 pour les psaumes).',
    'Il lit de même les gabarits des heures (`horas/horas.pl`, `sub getordinarium`), puis juge leurs conditions selon le jour (`process_conditional_lines`).',
    `${formatCount(raw.identicalCount)} préambules sur ${formatCount(raw.checkedCount)} sont, aux espaces près, le fichier brut. ${formatCount(raw.dayDependentInVigiliaCount)} portent \`is_day_dependent\` chez nous.`,
    '',
    ...summary.rawPreambleDifferences.map(
      (result) =>
        `- Différent du fichier brut : ${result.domain}/${result.file}${result.isDayDependentInVigilia ? ' (dépend du jour chez nous)' : ''}`,
    ),
  ];
  return summary.rawPreambleDifferences.length > 0 ? [...lines, ''] : lines;
}

function renderUncomparedMissingMarkerTexts(summary: FidelitySummary): string[] {
  const texts = summary.uncomparedMissingMarkerTexts;
  const lines = [
    `## Textes non comparés avec la marque « ⟦manquant » (${texts.length})`,
    '',
    'Textes de la base qui portent la marque d’un renvoi introuvable, dans une clé que la comparaison ne compare pas. Leur liste, avec leur statut, est dans `expected-counts.json`.',
    '',
  ];
  if (texts.length === 0) return [...lines, 'Aucun.', ''];
  for (const text of texts) {
    const condition = text.variantCondition === '' ? '' : ` (condition « ${text.variantCondition} »)`;
    lines.push(
      `- ${describeKey(text)}${condition} : statut \`${text.status}\`, renvois ${text.missingReferences.map((reference) => `\`${reference}\``).join(', ')}`,
    );
  }
  return [...lines, ''];
}

function renderExpectedCountMismatches(summary: FidelitySummary): string[] {
  const mismatches = summary.expectedCountMismatches;
  const lines = [
    `## Nombres attendus : \`tools/reference/expected-counts.json\` (${mismatches.length} écart(s))`,
    '',
  ];
  if (mismatches.length === 0) return [...lines, 'Tous les nombres sont ceux attendus.', ''];
  return [
    ...lines,
    ...mismatches.map((mismatch) => `- ${describeExpectedCountMismatch(mismatch)}`),
    '',
    EXPECTED_COUNTS_UPDATE_HINT,
    '',
  ];
}

function renderKeyLists(differences: FidelityDifferences): string[] {
  return [
    '## Listes de clés',
    '',
    `- Absents de Vigilia : ${differences.missingFromVigilia.length}`,
    `- Absents de Divinum Officium : ${differences.absentFromReference.length}`,
    `- Introuvables pour Divinum Officium (« is missing! ») : ${differences.reportedMissingByReference.length}`,
    `- Renvois non résolus par Divinum Officium : ${differences.unresolvedByReference.length}`,
    `- Dépendant du jour : ${differences.dayDependent.length}`,
    `- Exclus : ${differences.excluded.length}`,
    '',
    'Détail : `differences.json`.',
    '',
  ];
}

/**
 * Rapport Markdown, pour la lecture humaine. Contient des extraits de textes : il reste dans `.cache/`.
 * @param summary Contenu de summary.json.
 * @param differences Contenu de differences.json.
 * @returns Le rapport, section par section.
 */
export function renderFidelityMarkdown(summary: FidelitySummary, differences: FidelityDifferences): string {
  return [
    ...renderHeader(summary),
    ...renderScopeTable(summary),
    ...renderExpectedCountMismatches(summary),
    ...renderDecemberMeasure(summary),
    ...renderDifferences(differences),
    ...renderStaleClassifications(summary),
    ...renderUncomparedMissingMarkerTexts(summary),
    ...renderRawPreambleCheck(summary),
    ...renderKeyLists(differences),
  ].join('\n');
}
