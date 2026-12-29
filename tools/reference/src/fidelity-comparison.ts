/**
 * Comparaison des textes latins de Vigilia avec ceux du moteur Perl de Divinum Officium
 * (ADR 0007, section 6.4).
 *
 * Clé : (domaine, fichier, section). Côté Vigilia, les lignes `la` seulement. Statut de chaque clé,
 * dans cet ordre (celui de `cmp.py`, qui redonne la mesure du 1er décembre 2026) :
 * 1. section visée introuvable pour Divinum Officium (« … is missing! ») :
 *    `reported-missing-by-reference`, quel que soit notre côté. Son moteur ne cherche pas dans
 *    l'autre domaine ; le nôtre, si (repli messe ↔ office, ADR 0007) : nous avons souvent un texte ;
 * 1 bis. renvoi laissé tel quel par Divinum Officium (une ligne qui commence par « @ ») :
 *    `unresolved-by-reference`, quel que soit notre côté ;
 * 2. présente chez eux, absente chez nous : `excluded` si une règle de tri la vise, sinon
 *    `missing-from-vigilia` ;
 * 3. présente chez nous, absente chez eux : `absent-from-reference` ;
 * 4. plusieurs variantes chez nous, ou une variante qui dépend du jour : `day-dependent`, non comparée.
 *    Exception : un fichier d'un dossier hors langue (gabarits des heures). Les deux côtés en donnent
 *    le texte brut, conditions comprises : il se compare, bien qu'il dépende du jour ;
 * 5. égaux aux espaces près : `identical` ;
 * 6. sinon : `different`.
 *
 * Deux sous-comptes ne changent aucun statut :
 * - « identiques sous condition » : clé `identical` dont la seule variante a une condition. Elle est
 *   comparée dans le contexte « sans jour » de Divinum Officium, où sa condition est vraie ou fausse ;
 * - textes non comparés qui portent la marque « ⟦manquant … ⟧ » : sans ce compte, aucun contrôle ne
 *   les verrait.
 *
 * Le nombre de textes de Vigilia par statut (`vigiliaTextCounts`) ne change pas non plus les statuts.
 * Pour les statuts 1 et 1 bis, c'est le seul nombre qui voit notre côté : un texte retiré d'une telle
 * clé ne change aucun statut.
 */
import {
  MISSING_REFERENCE_MARKER_PREFIX,
  PREAMBLE_SECTION_NAME,
  TEXT_DOMAINS,
  type TextDomain,
} from '@vigilia/content-schema';
import {
  matchExclusionRule,
  type ComparableText,
  type ContentExclusions,
  type ExclusionMatch,
  type LanguageIndependentFolder,
} from '@vigilia/content-builder';
import { normalizeWhitespace } from './normalization.ts';
import { describeSectionKey, type ReferenceSection } from './reference-dump.ts';

/** Langue comparée : Divinum Officium est rendu en latin. */
export const COMPARED_LANGUAGE = 'la';

/** Statuts d'une clé, dans l'ordre où ils sont testés. */
export const FIDELITY_STATUSES = [
  'reported-missing-by-reference',
  'unresolved-by-reference',
  'excluded',
  'missing-from-vigilia',
  'absent-from-reference',
  'day-dependent',
  'identical',
  'different',
] as const;

/** Statut d'une clé. */
export type FidelityStatus = (typeof FIDELITY_STATUSES)[number];

/** Statuts dont les deux textes ont été comparés (« comparables »). */
export const COMPARED_STATUSES = ['identical', 'different'] as const satisfies readonly FidelityStatus[];

/**
 * Dit si les deux textes d'une clé de ce statut ont été comparés.
 * @param status Statut d'une clé.
 */
export function isComparedStatus(status: FidelityStatus): boolean {
  return (COMPARED_STATUSES as readonly FidelityStatus[]).includes(status);
}

/** Périmètres, par préfixe ; le premier qui convient l'emporte. */
export const FIDELITY_SCOPES = [
  { scope: 'mass-ordinary', label: 'Ordinaire de la messe', prefixes: ['missa/Ordo/'] },
  { scope: 'office-ordinary', label: "Prières communes de l'office", prefixes: ['horas/Psalterium/Common/'] },
  { scope: 'hour-templates', label: 'Gabarits des heures', prefixes: ['horas/Ordinarium/'] },
  { scope: 'psalter', label: 'Psautier', prefixes: ['horas/Psalterium/'] },
  { scope: 'martyrology', label: 'Martyrologe', prefixes: ['horas/Martyrologium/'] },
  {
    scope: 'propers-and-commons',
    label: 'Propres et communs',
    prefixes: TEXT_DOMAINS.flatMap((domain) =>
      ['Commune/', 'Sancti/', 'Tempora/'].map((folder) => `${domain}/${folder}`),
    ),
  },
  { scope: 'appendix', label: 'Appendice', prefixes: ['horas/Appendix/'] },
  { scope: 'other', label: 'Autres', prefixes: [] },
] as const satisfies readonly { scope: string; label: string; prefixes: readonly string[] }[];

/** Périmètre d'une clé. `other` ne devrait rien compter : chaque dossier lu a son périmètre. */
export type FidelityScope = (typeof FIDELITY_SCOPES)[number]['scope'];

/**
 * Périmètre d'un fichier.
 * @param domain `missa` ou `horas`.
 * @param file Chemin relatif au dossier de langue, avec « / ».
 */
export function selectFidelityScope(domain: TextDomain, file: string): FidelityScope {
  const path = `${domain}/${file}`;
  for (const definition of FIDELITY_SCOPES) {
    if (definition.prefixes.some((prefix) => path.startsWith(prefix))) return definition.scope;
  }
  return 'other';
}

/** Une variante de Vigilia pour une clé. */
export type VigiliaVariant = Pick<ComparableText, 'variantCondition' | 'isDayDependent' | 'content'>;

/** Résultat pour une clé. */
export type FidelityEntry = {
  domain: TextDomain;
  file: string;
  section: string;
  scope: FidelityScope;
  status: FidelityStatus;
  /** Section `__preamble` (fichier sans en-tête : psaumes, ordinaire de la messe). */
  isPreamble: boolean;
  /** Pour `identical` : égaux aussi sans normalisation. */
  isIdenticalExactly: boolean;
  /** Variantes de Vigilia (lignes `la`) pour cette clé. */
  vigiliaVariants: VigiliaVariant[];
  /** Texte de Divinum Officium, ou `null` s'il n'en rend pas. */
  referenceText: string | null;
  /** Règle de tri, pour `excluded`. */
  exclusion: ExclusionMatch | null;
};

/** Entrées de la comparaison. */
export type FidelityComparisonInput = {
  referenceSections: readonly ReferenceSection[];
  /** Textes de la base ; seules les lignes `la` sont lues. */
  vigiliaTexts: readonly ComparableText[];
  exclusions: ContentExclusions;
  /** Dossiers hors langue, dont les deux côtés rendent les fichiers bruts. Aucun par défaut. */
  languageIndependentFolders?: readonly LanguageIndependentFolder[];
};

/**
 * Dit si Divinum Officium signale une section visée introuvable : son moteur écrit alors
 * « fichier:section is missing! » à la place du texte.
 * @param text Texte rendu par Divinum Officium.
 */
export function isReportedMissingText(text: string): boolean {
  return text.includes('is missing!');
}

/**
 * Dit si Divinum Officium a laissé un renvoi non résolu : une ligne qui commence par « @ »
 * (setupstring ne résout pas certains renvois de l'office, comme ceux des sections `Commemoratio`,
 * qui le sont au moment d'afficher l'heure).
 * @param text Texte rendu par Divinum Officium.
 */
export function isUnresolvedReferenceText(text: string): boolean {
  return `\n${text}`.includes('\n@');
}

type KeyedRecord = {
  domain: TextDomain;
  file: string;
  section: string;
  reference: ReferenceSection | null;
  variants: VigiliaVariant[];
  /** Fichier d'un dossier hors langue : texte brut des deux côtés. */
  isRawFile: boolean;
};

function selectStatus(
  record: KeyedRecord,
  exclusions: ContentExclusions,
): {
  status: FidelityStatus;
  exclusion: ExclusionMatch | null;
  isIdenticalExactly: boolean;
} {
  const { reference, variants } = record;
  if (reference !== null && isReportedMissingText(reference.text)) {
    return { status: 'reported-missing-by-reference', exclusion: null, isIdenticalExactly: false };
  }
  if (reference !== null && isUnresolvedReferenceText(reference.text)) {
    return { status: 'unresolved-by-reference', exclusion: null, isIdenticalExactly: false };
  }
  if (reference !== null && variants.length === 0) {
    const exclusion = matchExclusionRule(exclusions, record);
    return { status: exclusion ? 'excluded' : 'missing-from-vigilia', exclusion, isIdenticalExactly: false };
  }
  const [variant] = variants;
  if (reference === null || variant === undefined) {
    return { status: 'absent-from-reference', exclusion: null, isIdenticalExactly: false };
  }
  if (variants.length > 1 || (variant.isDayDependent && !record.isRawFile)) {
    return { status: 'day-dependent', exclusion: null, isIdenticalExactly: false };
  }
  if (normalizeWhitespace(variant.content) === normalizeWhitespace(reference.text)) {
    return { status: 'identical', exclusion: null, isIdenticalExactly: variant.content === reference.text };
  }
  return { status: 'different', exclusion: null, isIdenticalExactly: false };
}

function compareKeys(left: KeyedRecord, right: KeyedRecord): number {
  const domainOrder = TEXT_DOMAINS.indexOf(left.domain) - TEXT_DOMAINS.indexOf(right.domain);
  if (domainOrder !== 0) return domainOrder;
  if (left.file !== right.file) return left.file < right.file ? -1 : 1;
  if (left.section !== right.section) return left.section < right.section ? -1 : 1;
  return 0;
}

/** Le fichier vient-il d'un dossier hors langue, que les deux côtés rendent brut ? */
function isRawFileOf(
  folders: readonly LanguageIndependentFolder[],
  { domain, file }: { domain: TextDomain; file: string },
): boolean {
  return folders.some((entry) => entry.domain === domain && file.startsWith(`${entry.folder}/`));
}

/**
 * Compare chaque clé (domaine, fichier, section) des deux côtés.
 * @param input Sections de Divinum Officium, textes de la base, règles de tri, dossiers hors langue.
 * @returns Une entrée par clé, triée par domaine, fichier, section.
 */
export function compareWithReference(input: FidelityComparisonInput): FidelityEntry[] {
  const rawFolders = input.languageIndependentFolders ?? [];
  const records = new Map<string, KeyedRecord>();
  const recordFor = (key: { domain: TextDomain; file: string; section: string }): KeyedRecord => {
    const id = describeSectionKey(key);
    let record = records.get(id);
    if (!record) {
      const { domain, file, section } = key;
      const isRawFile = isRawFileOf(rawFolders, key);
      record = { domain, file, section, reference: null, variants: [], isRawFile };
      records.set(id, record);
    }
    return record;
  };
  for (const section of input.referenceSections) recordFor(section).reference = section;
  for (const text of input.vigiliaTexts) {
    if (text.language !== COMPARED_LANGUAGE) continue;
    recordFor(text).variants.push({
      variantCondition: text.variantCondition,
      isDayDependent: text.isDayDependent,
      content: text.content,
    });
  }
  return [...records.values()].sort(compareKeys).map((record) => {
    const { status, exclusion, isIdenticalExactly } = selectStatus(record, input.exclusions);
    return {
      domain: record.domain,
      file: record.file,
      section: record.section,
      scope: selectFidelityScope(record.domain, record.file),
      status,
      isPreamble: record.section === PREAMBLE_SECTION_NAME,
      isIdenticalExactly,
      vigiliaVariants: record.variants,
      referenceText: record.reference?.text ?? null,
      exclusion,
    };
  });
}

/** Nombre de clés par statut. */
export type StatusCounts = Record<FidelityStatus, number>;

/** Compte vide. */
export function createEmptyStatusCounts(): StatusCounts {
  return Object.fromEntries(FIDELITY_STATUSES.map((status) => [status, 0])) as StatusCounts;
}

/**
 * Dit si une clé est « identique sous condition » : `identical`, et sa seule variante a une
 * condition. Divinum Officium l'a rendue sans jour : la condition y était vraie, elle ne l'est pas
 * forcément le jour où le texte s'affiche. Le statut reste `identical` (ADR 0007, section 6.4).
 * @param entry Entrée de la comparaison.
 */
export function isConditionalIdentical(entry: FidelityEntry): boolean {
  const [variant] = entry.vigiliaVariants;
  return entry.status === 'identical' && variant !== undefined && variant.variantCondition !== '';
}

/**
 * Variantes d'une clé non comparée dont le texte porte la marque « ⟦manquant … ⟧ ».
 * @param entry Entrée de la comparaison.
 * @returns Aucune pour une clé comparée (`identical`, `different`).
 */
export function listUncomparedMissingMarkerVariants(entry: FidelityEntry): VigiliaVariant[] {
  if (isComparedStatus(entry.status)) return [];
  return entry.vigiliaVariants.filter((variant) => variant.content.includes(MISSING_REFERENCE_MARKER_PREFIX));
}

/** Chiffres d'un ensemble de clés. */
export type FidelityCounts = {
  keyCount: number;
  statusCounts: StatusCounts;
  /** « Comparables » : `identical` + `different`. */
  comparableCount: number;
  /** Parmi les `identical` : égaux aussi sans normalisation. */
  identicalExactlyCount: number;
  /** Parmi les `identical` : la seule variante a une condition (`isConditionalIdentical`). */
  conditionalIdenticalCount: number;
  /** Textes (variantes) d'une clé non comparée qui portent la marque « ⟦manquant … ⟧ ». */
  uncomparedMissingMarkerTextCount: number;
  /**
   * Textes de Vigilia (variantes `la`), rangés par statut de leur clé. Seul témoin de notre côté pour
   * `reported-missing-by-reference` et `unresolved-by-reference`, statuts donnés quel que soit notre texte.
   */
  vigiliaTextCounts: StatusCounts;
};

/**
 * Compte les clés par statut, les deux sous-comptes, et les textes de Vigilia par statut.
 * @param entries Entrées à compter.
 */
export function countFidelityEntries(entries: readonly FidelityEntry[]): FidelityCounts {
  const statusCounts = createEmptyStatusCounts();
  const vigiliaTextCounts = createEmptyStatusCounts();
  let identicalExactlyCount = 0;
  let conditionalIdenticalCount = 0;
  let uncomparedMissingMarkerTextCount = 0;
  for (const entry of entries) {
    statusCounts[entry.status]++;
    vigiliaTextCounts[entry.status] += entry.vigiliaVariants.length;
    if (entry.isIdenticalExactly) identicalExactlyCount++;
    if (isConditionalIdentical(entry)) conditionalIdenticalCount++;
    uncomparedMissingMarkerTextCount += listUncomparedMissingMarkerVariants(entry).length;
  }
  return {
    keyCount: entries.length,
    statusCounts,
    comparableCount: statusCounts.identical + statusCounts.different,
    identicalExactlyCount,
    conditionalIdenticalCount,
    uncomparedMissingMarkerTextCount,
    vigiliaTextCounts,
  };
}
