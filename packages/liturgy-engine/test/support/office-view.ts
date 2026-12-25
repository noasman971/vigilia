// Offices du soir fabriqués, pour les tests de la concurrence sans base (lot L6). Fichiers et rangs choisis pour
// qu'une seule condition change d'un cas à l'autre ; titres de remplissage, aucun texte liturgique.
import type { FileId } from '@vigilia/content-schema';
import { computeCalendarCandidates } from '../../src/calendar/calendar-candidates.ts';
import type { OfficeMoment } from '../../src/calendar/office-string.ts';
import type { OfficeView } from '../../src/concurrence/office-view.ts';
import { parseRankLine } from '../../src/data/rank-line.ts';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import {
  createOccurrenceInput,
  EMPTY_SIDE,
  type OccurrenceSide,
} from '../../src/precedence/occurrence-state.ts';
import type { WinnerOrigin } from '../../src/precedence/winner.ts';
import type { DecisionContext } from '../../src/rubric-decisions/apply-decision.ts';
import { createTestCalendarData, type TestHeader } from './calendar-data.ts';

/** Office fabriqué. Sans `temporal` ni `sanctoral`, le côté du gagnant prend le gagnant, l'autre est vide. */
export type TestOffice = {
  readonly date: string;
  readonly file: FileId;
  readonly rank: string;
  readonly rule?: string;
  readonly origin?: WinnerOrigin;
  readonly week?: string;
  readonly temporal?: { readonly file: FileId; readonly rank: string; readonly rule?: string };
  readonly memories?: readonly FileId[];
  readonly retained?: { readonly file: FileId; readonly rank: number } | null;
  /** Faux : l'occurrence n'a pas posé la mémoire (« à Laudes seulement »). */
  readonly isRetainedSet?: boolean;
  readonly memoryTitle?: string;
};

/** Côté de l'occurrence, d'après une ligne de [Rank]. */
export function createTestSide(file: FileId, rank: string, rule = ''): OccurrenceSide {
  const line = parseRankLine(rank);
  return { file, rank: line, value: line.rank, rule: parseRuleLines(rule) };
}

/** Mémoires d'un office fabriqué. */
function createMemory({ memories = [], retained = null, isRetainedSet = true }: TestOffice) {
  return {
    entries: memories,
    retained: retained?.file ?? null,
    retainedRank: retained?.rank ?? 0,
    temporal: null,
    isRetainedSet,
  };
}

/**
 * Office vu à un moment, sans calcul : la concurrence n'y lit que ces champs.
 * @param office Office fabriqué.
 * @param moment Moment d'où il est vu.
 * @param decisions Réglages et carnet.
 * @param headers En-têtes lus pour le rang d'une mémoire.
 */
export function createTestView(
  office: TestOffice,
  moment: OfficeMoment,
  decisions: DecisionContext,
  headers: readonly TestHeader[] = [],
): OfficeView {
  const data = createTestCalendarData({ headers });
  const date = parseCivilDate(office.date);
  const candidates = computeCalendarCandidates(date, 'horas', data, decisions, { moment });
  const input = createOccurrenceInput(candidates, data, decisions);
  const origin = office.origin ?? (/^(?:Tempora|Commune)/.test(office.file) ? 'temporal' : 'sanctoral');
  const winning = createTestSide(office.file, office.rank, office.rule);
  const { temporal: given } = office;
  const other = given === undefined ? EMPTY_SIDE : createTestSide(given.file, given.rank, given.rule);
  const isTemporal = origin === 'temporal';
  const state = {
    temporal: isTemporal && given === undefined ? winning : other,
    sanctoral: isTemporal ? EMPTY_SIDE : winning,
    commemorations: office.memories ?? [],
  };
  return {
    date,
    input,
    candidates,
    occurrence: {
      state,
      winner: { origin, ruleId: 'concurrence.next-day', decision: null },
      winning,
      losing: EMPTY_SIDE,
    },
    origin,
    winning,
    week: office.week ?? candidates.temporal.week,
    memory: createMemory(office),
    memoryTitle: office.memoryTitle ?? '',
    scriptureFile: null,
  };
}
