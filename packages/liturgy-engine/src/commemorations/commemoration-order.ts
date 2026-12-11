// Ordre et nombre des mémoires, d'après orationes.pl (`oratio`, l. 591-614) et missa/propers.pl
// (`setcc`, `getcc`, l. 379-443) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Ordre et nombre des mémoires dites (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot P11) ») :
 * DO trie ses clés en chaînes et garde, aux jours de IIe classe ou plus, une seule mémoire (la première
 * par clé à Laudes, la première insérée à la messe, sauf du 25 au 31 décembre) ; à la messe, trois au
 * plus. Points de décision : `seasonCommemoration`, `commemorationOrder`, `massCommemorationLimitChoice`,
 * `commemorationCountLowerClasses` (CR n. 111, 113, 114 ; à vérifier). L'issue de chaque option est
 * calculée sans rien noter ; l'étape est notée ensuite.
 */
import type { FileId, TextDomain } from '@vigilia/content-schema';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { PrecedenceSlot } from '../precedence/precedence-table.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { comparePerlStrings, type Commemoration } from './commemoration.ts';

/** Une mémoire candidate, avant les limites, dans l'ordre d'insertion de DO. */
export type CommemorationCandidate = {
  readonly commemoration: Commemoration;
  /** Vrai si c'est le temporal que l'occurrence a mis en tête de la liste (mémoire « du temps » de DO). */
  readonly isTemporalSide: boolean;
  /** Vrai si le fichier est un jour de la liste lue (`listed-season-days`, supposée). */
  readonly isListedSeasonDay: boolean;
  /** Numéro du tableau n. 91 (rattachement supposé), ou `commemoration`. */
  readonly slot: PrecedenceSlot;
};

/** Ce qui règle la sélection d'un jour. */
export type CommemorationSelection = {
  readonly domain: TextDomain;
  /** Limite de 1960 à une mémoire : IIe classe ou plus. */
  readonly isLimitedToOne: boolean;
  /**
   * Vrai du 25 au 31 décembre. Lu à la messe seulement : DO n'y applique pas la limite (`nooctnat`,
   * option `do` de `massCommemorationLimitChoice`) ; l'office l'applique.
   */
  readonly isInChristmasOctave: boolean;
  /** Jour de IIIe ou IVe classe (ni IIe classe ni plus, ni férie de rang 4). */
  readonly isLowerClass: boolean;
  readonly decisions: DecisionContext;
};

/** Plafond de `setcc` (`pr` l. 400). */
const MASS_CAP = 3;

const describeList = (items: readonly CommemorationCandidate[]) =>
  items.map((item) => item.commemoration.id).join(', ') || 'aucune';

/** Ordre de DO : clés triées en chaînes (Perl `sort keys`), stable. */
function orderByKey(candidates: readonly CommemorationCandidate[]): CommemorationCandidate[] {
  return [...candidates].sort((left, right) =>
    comparePerlStrings(left.commemoration.key ?? '', right.commemoration.key ?? ''),
  );
}

/** Rang d'un numéro pour le tri : une simple mémoire après tous les numéros. */
const slotOrder = (slot: PrecedenceSlot) => (slot === 'commemoration' ? 29 : slot);

/** `seasonCommemoration` : identifiants des mémoires « du temps ». CR n. 81, 112c, 113 (à vérifier). */
function decideSeason(candidates: readonly CommemorationCandidate[], context: DecisionContext) {
  const ids = (isSeason: (item: CommemorationCandidate) => boolean) =>
    candidates.filter(isSeason).map((item) => item.commemoration.id);
  const outcomes = {
    do: () => ids((item) => item.isTemporalSide),
    'listed-season-days': () => ids((item) => item.isListedSeasonDay),
  };
  const describe = (season: readonly string[]) => season.join(', ') || 'aucune';
  const decided = decideWithTrace('seasonCommemoration', outcomes, context, describe);
  recordStep(
    context.recorder,
    'commemorations.season',
    { season: describe(decided.value) },
    decided.decision,
  );
  return new Set(decided.value);
}

/** Mémoire du temps d'abord, puis numéro de n. 91, l'ordre de DO départageant (stable). */
function orderByPrecedenceTable(
  byKey: readonly CommemorationCandidate[],
  season: ReadonlySet<string>,
): CommemorationCandidate[] {
  const rank = (item: CommemorationCandidate) => (season.has(item.commemoration.id) ? 0 : 1);
  return [...byKey].sort(
    (left, right) => rank(left) - rank(right) || slotOrder(left.slot) - slotOrder(right.slot),
  );
}

/** `commemorationOrder`, s'il y a deux candidates au moins. CR n. 113, 114 (à vérifier). */
function decideOrder(
  candidates: readonly CommemorationCandidate[],
  context: DecisionContext,
): readonly CommemorationCandidate[] {
  const byKey = orderByKey(candidates);
  if (candidates.length < 2) return byKey;
  const season = decideSeason(candidates, context);
  const outcomes = { do: () => byKey, 'precedence-table': () => orderByPrecedenceTable(byKey, season) };
  const decided = decideWithTrace('commemorationOrder', outcomes, context, describeList);
  recordStep(
    context.recorder,
    'commemorations.order',
    { list: describeList(decided.value) },
    decided.decision,
  );
  return decided.value;
}

/**
 * Limite de 1960 à une mémoire (`or` l. 591-601 ; `pr` l. 391-399). À la messe, option `do` de
 * `massCommemorationLimitChoice` : la première insérée, et aucune limite du 25 au 31 décembre (`nooctnat`,
 * `hc` l. 2295-2297 ; plafond 3, `pr` l. 400) ; option `first-by-order` : la première selon l'ordre,
 * octave comprise. CR n. 111b, 111c, 113 (à vérifier).
 */
function keepOnlyOne(
  insertion: readonly CommemorationCandidate[],
  ordered: readonly CommemorationCandidate[],
  selection: CommemorationSelection,
): readonly CommemorationCandidate[] {
  const { recorder } = selection.decisions;
  if (selection.domain === 'horas') {
    recordStep(recorder, 'commemorations.second-class-limit', { list: describeList(ordered.slice(0, 1)) });
    return ordered.slice(0, 1);
  }
  const doKept = insertion.slice(0, selection.isInChristmasOctave ? MASS_CAP : 1);
  const outcomes = { do: () => doKept, 'first-by-order': () => ordered.slice(0, 1) };
  const decided = decideWithTrace(
    'massCommemorationLimitChoice',
    outcomes,
    selection.decisions,
    describeList,
  );
  const ruleId =
    decided.value.length > 1 ? 'commemorations.christmas-octave-mass' : 'commemorations.second-class-limit';
  recordStep(recorder, ruleId, { list: describeList(decided.value) }, decided.decision);
  return decided.value;
}

/** Plafond des jours de IIIe et IVe classe (`pr` l. 400 ; rien à Laudes). CR n. 111d (à vérifier). */
function keepLowerClassCount(
  insertion: readonly CommemorationCandidate[],
  ordered: readonly CommemorationCandidate[],
  selection: CommemorationSelection,
): readonly CommemorationCandidate[] {
  const doKept = selection.domain === 'missa' ? insertion.slice(0, MASS_CAP) : ordered;
  if (!selection.isLowerClass || ordered.length <= 2) return doKept;
  const outcomes = {
    do: () => ordered.filter((item) => doKept.includes(item)),
    two: () => ordered.slice(0, 2),
  };
  const decided = decideWithTrace(
    'commemorationCountLowerClasses',
    outcomes,
    selection.decisions,
    describeList,
  );
  const parameters = { list: describeList(decided.value) };
  recordStep(selection.decisions.recorder, 'commemorations.lower-class-count', parameters, decided.decision);
  return decided.value;
}

/**
 * Mémoires dites, dans l'ordre : ordre (décisions), puis limite de 1960 ou plafond.
 * @param candidates Candidates, dans l'ordre d'insertion de DO.
 * @param selection Domaine, limites du jour, réglages et carnet.
 */
export function selectCommemorations(
  candidates: readonly CommemorationCandidate[],
  selection: CommemorationSelection,
): Commemoration[] {
  const ordered = decideOrder(candidates, selection.decisions);
  const kept =
    selection.isLimitedToOne && candidates.length > 1
      ? keepOnlyOne(candidates, ordered, selection)
      : keepLowerClassCount(candidates, ordered, selection);
  return ordered.filter((item) => kept.includes(item)).map((item) => item.commemoration);
}

/**
 * Vrai si le fichier est un jour de la liste lue de `seasonCommemoration` (`listed-season-days`,
 * supposée) : dimanche, férie de l'Avent, du Carême ou de la Passion, Quatre-Temps, jour dans l'octave
 * de Noël. Les grandes litanies n'en sont pas (n. 81), ni un texte inclus dans un office ou une vigile
 * (identifiant suffixé : Sept Douleurs dans `Tempora/Quad5-5Feria`).
 * @param file Fichier ou identifiant.
 * @param title Titre de sa ligne de rang.
 */
export function isListedSeasonDay(file: FileId, title: string): boolean {
  if (file.includes('#')) return false;
  if (/^Tempora\/Nat(?:2[6-9]|3[01])$/.test(file)) return true;
  if (/^Tempora\/[^/]*-0[a-z]*$/.test(file) && /Dominica/i.test(title)) return true;
  if (/^Tempora\/(?:Adv\d|Quad\d)-[1-6]/.test(file) || /^Tempora\/Quadp3-[3-6]/.test(file)) return true;
  return /Quattuor Temporum/i.test(title) || /^Tempora\/093-/.test(file);
}
