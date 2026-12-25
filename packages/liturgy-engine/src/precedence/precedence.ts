// Préséance d'un jour, d'après horascommon.pl de Divinum Officium (`precedence`, l. 1682-1870, jour
// même ; `extract_common`, l. 1589-1633) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Préséance (lot P10 ; `docs/calendrier.md`, « Préséance ») : gagnant lu, règle du jour, commun, retraits
 * de mémoires « Tempora none » et « No Sunday commemoratio », rang de l'office du samedi. Lot P11 : liste
 * des mémoires après l'occurrence (`temporal-commemoration.ts`), paires de fêtes du Seigneur, 28 juin un
 * dimanche (l. 1804-1820). Restent au lot P12 : messes multiples, commun `Epi1-0a`, rangs de la messe.
 */
import type { FileId } from '@vigilia/content-schema';
import { readCivilDate, readOfficeString } from '../calendar/office-string.ts';
import { confirmWithTrace } from '../calendar/calendar-decisions.ts';
import type { DayOfWeek } from '../dates/civil-date.ts';
import { parseRankLine, type RankLine } from '../data/rank-line.ts';
import { matchesRule, parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { OccurrenceResult } from './occurrence.ts';
import { describeSide, type OccurrenceInput, type OccurrenceSide } from './occurrence-state.ts';
import type { WinnerOrigin } from './winner.ts';
import { describeSaturdayCommune, SATURDAY_OFFICE_TITLE } from './saturday-of-our-lady.ts';
import { computeCommemorationEntries } from './temporal-commemoration.ts';

/** Commun d'un office (`extract_common`) : `ex` ou `vide`, et nom (`C10b`, `Sancti/01-06`, `Tempora/Nat1-0`). */
export type CommuneReference = { readonly type: string; readonly name: string };

/** Résultat de la préséance. */
export type PrecedenceResult = {
  /** Fichier gagnant (`$winner`). */
  readonly winnerFile: FileId | null;
  /** Nombre du gagnant (`$rank`). */
  readonly rank: number;
  /** Ligne de rang du gagnant (`$winner{Rank}`), après celle de l'office du samedi. */
  readonly rankLine: RankLine | null;
  /** Règle du jour (`$rule`). */
  readonly rule: RuleLines;
  /** Commun (`$communetype`, `$commune`), ou `null`. */
  readonly commune: CommuneReference | null;
  /** Vrai si le gagnant est l'office de la Vierge le samedi posé par l'occurrence (`Commune/C10x`). */
  readonly isSaturdayOffice: boolean;
  /** Mémoires du jour (`@commemoentries`), après l'occurrence et les retraits. */
  readonly commemorations: readonly FileId[];
  /** Mémoire retenue (`$commemoratio`), ou `null`. */
  readonly retainedCommemoration: FileId | null;
  /** Temporal mis en tête de la liste sous un saint (mémoire « du temps » de DO), ou `null`. */
  readonly temporalCommemoration: FileId | null;
  /** Règle qui a ôté toutes les mémoires, ou `null`. */
  readonly commemorationsRemovedBy: CommemorationRemovalRule | null;
};

/** Règles qui ôtent toutes les mémoires (l. 1790-1820). */
export type CommemorationRemovalRule =
  | 'precedence.tempora-none'
  | 'precedence.no-sunday-commemoratio'
  | 'precedence.lords-feast-pair'
  | 'precedence.june-28-on-sunday';

/**
 * Commun d'un champ 3 de rang (`extract_common`, l. 1589-1633), sans le suffixe pascal `p` ni les
 * dossiers des ordres : vrai commun `C<n>`, autre office du sanctoral, sinon fichier du temporal.
 * @param field Champ 3 (`ex C11`, `vide Sancti/01-06`), ou `null`.
 */
export function readCommuneReference(field: string | null): CommuneReference | null {
  const source = field ?? '';
  const genuine = /^(ex|vide)\s*(?!Sancti)((?:[a-z\s]*\/)?C[0-9]+[a-z]*-*[123]*)/i.exec(source);
  if (genuine !== null) return { type: genuine[1]!, name: genuine[2]! };
  const sanctoral = /(ex|vide)\s*Sancti(?:M|OP|Cist)?\/(.*)\s*$/i.exec(source);
  if (sanctoral !== null) return { type: sanctoral[1]!, name: `Sancti/${sanctoral[2]!}` };
  const other = /(ex|vide)\s*(.*)\s*$/i.exec(source);
  if (other === null) return null;
  const name = other[2]!.replace(/Tempora(?:M|OP|Cist)?\//i, '');
  return { type: other[1]!, name: /Sancti|Commune/i.test(name) ? name : `Tempora/${name}` };
}

/**
 * Gagnant tel que la préséance le lit : celui de l'occurrence, ou, à Vêpres, celui de la concurrence (lot L6).
 */
export type PrecedenceSubject = {
  readonly origin: WinnerOrigin;
  readonly winning: OccurrenceSide;
  /** Vrai si une mémoire pourrait tomber (décision `holyFamilyJanuary13Sunday`). */
  readonly hasMemory: boolean;
};

/**
 * Vrai si le gagnant est l'office de la Vierge le samedi (`Commune/C10x`).
 * @param subject Gagnant.
 */
export function isSaturdayOfficeWinner(subject: Pick<PrecedenceSubject, 'origin' | 'winning'>): boolean {
  return subject.origin === 'temporal' && /^Commune\/C10/.test(subject.winning.file ?? '');
}

/**
 * Règle du jour : [Rule] du gagnant lu par `officestring` (l. 1757-1781).
 * @param subject Gagnant.
 * @param input Contexte de l'occurrence.
 */
export function readWinnerRule(subject: PrecedenceSubject, input: OccurrenceInput): RuleLines {
  const { winning } = subject;
  if (!isSaturdayOfficeWinner(subject) || winning.file === null) return winning.rule;
  return readOfficeString(winning.file, input)?.rule ?? parseRuleLines(null);
}

/**
 * Retrait de toutes les mémoires (l. 1788-1802), avec `holyFamilyJanuary13Sunday` (confirmation).
 * Règles : CR n. 17b, 30a ; VAR n. 24 (à vérifier).
 * @param subject Gagnant.
 * @param rule Sa règle (`readWinnerRule`).
 * @param input Contexte de l'occurrence du jour où l'on est (férie comprise).
 */
export function findCommemorationRemoval(
  subject: PrecedenceSubject,
  rule: RuleLines,
  input: OccurrenceInput,
): {
  readonly ruleId: CommemorationRemovalRule | null;
  readonly decision: AppliedDecision | null;
} {
  if (subject.origin === 'sanctoral' && matchesRule(rule, /Tempora none/i)) {
    return { ruleId: 'precedence.tempora-none', decision: null };
  }
  if (input.dayOfWeek !== 0 || !matchesRule(rule, /No Sunday commemoratio/i))
    return { ruleId: null, decision: null };
  const describe = (file: string) => `${file} sans mémoire`;
  const file = describeSide(subject.winning);
  const decision = subject.hasMemory
    ? confirmWithTrace('holyFamilyJanuary13Sunday', file, input.decisions, describe).decision
    : null;
  return { ruleId: 'precedence.no-sunday-commemoratio', decision };
}

/**
 * Retraits qui suivent, si une mémoire est retenue (l. 1804-1820) : fête du Seigneur contre fête du
 * Seigneur (règle du gagnant « Festum Domini », casse comprise ; celle de la mémoire lue par
 * `officestring`, casse ignorée) ; 28 juin un dimanche. Règles : CR n. 33, 112a (à vérifier).
 * @param retained Mémoire retenue, ou `null`.
 * @param retainedRule Sa règle.
 * @param winnerRule Règle du gagnant.
 * @param dayOfWeek Férie du jour où l'on est.
 */
export function findRetainedRemoval(
  retained: FileId | null,
  retainedRule: RuleLines,
  winnerRule: RuleLines,
  dayOfWeek: DayOfWeek,
): CommemorationRemovalRule | null {
  if (retained === null) return null;
  if (matchesRule(winnerRule, /Festum Domini/) && matchesRule(retainedRule, /Festum Domini/i)) {
    return 'precedence.lords-feast-pair';
  }
  return /06-28r?/i.test(retained) && dayOfWeek === 0 ? 'precedence.june-28-on-sunday' : null;
}

/** `findRetainedRemoval`, avec la règle de la mémoire retenue, lue par `officestring`. */
function findRemovalByRetained(
  retained: FileId | null,
  winnerRule: RuleLines,
  input: OccurrenceInput,
): CommemorationRemovalRule | null {
  if (retained === null) return null;
  const retainedRule = readOfficeString(retained, input)?.rule ?? parseRuleLines(null);
  return findRetainedRemoval(retained, retainedRule, winnerRule, input.dayOfWeek);
}

/** Mémoires après l'occurrence, puis retraits de la préséance (l. 1790-1820), notés. */
function applyCommemorationRemovals(
  result: OccurrenceResult,
  subject: PrecedenceSubject,
  winnerRule: RuleLines,
  input: OccurrenceInput,
): Pick<
  PrecedenceResult,
  'commemorations' | 'retainedCommemoration' | 'temporalCommemoration' | 'commemorationsRemovedBy'
> {
  const listed = computeCommemorationEntries(result, input);
  const removal = findCommemorationRemoval(subject, winnerRule, input);
  const ruleId = removal.ruleId ?? findRemovalByRetained(listed.retained, winnerRule, input);
  if (ruleId === null) {
    return {
      commemorations: listed.entries,
      retainedCommemoration: listed.retained,
      temporalCommemoration: listed.temporal,
      commemorationsRemovedBy: null,
    };
  }
  const parameters = { file: describeSide(result.winning) };
  recordStep(input.decisions.recorder, ruleId, parameters, removal.decision);
  return {
    commemorations: [],
    retainedCommemoration: null,
    temporalCommemoration: null,
    commemorationsRemovedBy: ruleId,
  };
}

/**
 * Office du samedi (commun `C10`) : rang et règle que pose `precedence` (l. 1866-1870). Règles : CR n. 78
 * (à vérifier).
 * @param rule Règle de l'office.
 * @param input Contexte de l'occurrence.
 */
export function applySaturdayCommune(
  rule: RuleLines,
  input: OccurrenceInput,
): { rankLine: RankLine; rule: RuleLines } {
  const commune = describeSaturdayCommune(input.week, readCivilDate(input));
  // La section lue par DO finit par un saut de ligne : « ex C10… » fait une ligne à part (oracle, lot P12).
  const separator = rule.text === '' || rule.text.endsWith('\n') ? '' : '\n';
  const text = `${rule.text}${separator}ex ${commune}`.replace(/Oratio Dominica/gi, '');
  return {
    rankLine: parseRankLine(`${SATURDAY_OFFICE_TITLE};;Simplex;;1.3;;ex ${commune}`),
    rule: parseRuleLines(text),
  };
}

/**
 * Préséance d'un jour, dans un domaine, après l'occurrence. Règles : celles des retraits de mémoires et
 * de l'office du samedi.
 * @param result Occurrence.
 * @param input Contexte de l'occurrence.
 */
export function computePrecedence(result: OccurrenceResult, input: OccurrenceInput): PrecedenceResult {
  const { winning } = result;
  const hasMemory = result.state.commemorations.length > 0 || result.losing.value > 0;
  const subject: PrecedenceSubject = { origin: result.winner.origin, winning, hasMemory };
  const commune = readCommuneReference(winning.rank?.commune ?? null);
  const winnerRule = readWinnerRule(subject, input);
  const memories = applyCommemorationRemovals(result, subject, winnerRule, input);
  const saturday =
    commune !== null && /C10/.test(commune.name) ? applySaturdayCommune(winnerRule, input) : null;
  return {
    winnerFile: winning.file,
    rank: winning.value,
    rankLine: saturday?.rankLine ?? winning.rank,
    rule: saturday?.rule ?? winnerRule,
    commune,
    isSaturdayOffice: isSaturdayOfficeWinner(subject),
    ...memories,
  };
}
