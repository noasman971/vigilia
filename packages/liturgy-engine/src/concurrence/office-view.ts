// Office d'un jour, vu à un moment, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 21-910 : une
// passe) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Une passe d'`occurrence` (phase 5, lot L6 ; `docs/office.md`, section 3.2). De Matines à None, une heure n'en
 * demande qu'une. À Vêpres et à Complies, DO en fait deux : le lendemain vu de la veille, puis le jour à ses
 * secondes Vêpres ; `resolveConcurrence` choisit entre les deux.
 *
 * Tout vient du calendrier et de l'occurrence de la phase 2, avec leur moment (`OfficeMoment`).
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import {
  computeCalendarCandidates,
  type CalendarCandidates,
  type HourReading,
} from '../calendar/calendar-candidates.ts';
import { readCivilDate } from '../calendar/office-string.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import type { LiturgicalWeek } from '../dates/liturgical-week.ts';
import { isEveningMoment } from '../precedence/commemoration-limit.ts';
import { computeOccurrence, type OccurrenceResult } from '../precedence/occurrence.ts';
import {
  createOccurrenceInput,
  readSideTitle,
  type OccurrenceInput,
  type OccurrenceSide,
} from '../precedence/occurrence-state.ts';
import { isSaturdayOfficeWinner } from '../precedence/precedence.ts';
import {
  computeCommemorationEntries,
  type CommemorationEntries,
} from '../precedence/temporal-commemoration.ts';
import type { WinnerOrigin } from '../precedence/winner.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import { describeMemoryTitle } from './memory-title.ts';

/** Office d'un jour, vu à un moment. */
export type OfficeView = {
  /** Jour de cet office. */
  readonly date: CivilDate;
  readonly input: OccurrenceInput;
  readonly candidates: CalendarCandidates;
  readonly occurrence: OccurrenceResult;
  readonly origin: WinnerOrigin;
  /** Gagnant de l'occurrence (`$winner`, `$rank`, `@wrank`). */
  readonly winning: OccurrenceSide;
  /** Semaine du nom du jour (`$dayname[0]` à la fin de la passe). */
  readonly week: LiturgicalWeek;
  /** Mémoires après l'occurrence, avant les retraits de la préséance. */
  readonly memory: CommemorationEntries;
  /** Texte de la mémoire (`$dayname[2]`), ou chaîne vide. */
  readonly memoryTitle: string;
  /** Écriture courante (`$scriptura`), ou `null`. */
  readonly scriptureFile: FileId | null;
};

/**
 * Semaine du nom du jour (l. 906) : avant le 14 janvier, un nom qui n'est pas `Epi…` devient `Nat<jour>`, d'après
 * le jour où l'on est. Le 5 janvier au soir, l'Épiphanie est donc dite `Nat5`.
 */
function nameWeek(week: LiturgicalWeek, today: CivilDate): LiturgicalWeek {
  return today.month === 1 && today.day < 14 && !/Epi/i.test(week) ? `Nat${today.day}` : week;
}

/** Fichier du temporal avant l'office du samedi, s'il existe (`$tname`). */
function readTemporalFile(candidates: CalendarCandidates): FileId | null {
  return candidates.temporal.office === null ? null : candidates.temporal.file;
}

/**
 * Écriture courante (`$scriptura`). Samedi de la Vierge : la férie qu'il remplace, à toute heure (l. 431), mais
 * jamais pour l'office du lendemain. Fête de rang inférieur à 7 : le temporal, à Matines, ou à une heure du jour
 * sans mémoire annoncée (l. 622-628).
 */
function findScripture(view: Omit<OfficeView, 'scriptureFile'>, isMatins: boolean): FileId | null {
  const { candidates, input, occurrence, origin, winning, memoryTitle } = view;
  if (isSaturdayOfficeWinner(view)) {
    return input.moment?.kind === 'eve' ? null : readTemporalFile(candidates);
  }
  const isRead = isMatins || (memoryTitle === '' && !isEveningMoment(input));
  if (origin !== 'sanctoral' || !isRead || winning.value >= 7) return null;
  const { temporal } = occurrence.state;
  return readSideTitle(temporal) === '' ? null : temporal.file;
}

/** Ce qu'il faut pour voir un office. Moment absent : Laudes. */
export type OfficeViewInput = HourReading & {
  readonly data: CalendarData;
  readonly decisions: DecisionContext;
  /** Vrai à Matines, où l'Écriture courante se lit toujours. */
  readonly isMatins?: boolean;
};

/**
 * Office d'un jour, vu à un moment. Règles : celles du calendrier et de l'occurrence (`docs/calendrier.md`), notées
 * au carnet ; pour le soir, `precedence/evening-restrictions.ts`.
 * @param date Jour de l'office (le lendemain, au moment `eve`).
 * @param context Instantané, réglages et carnet, moment.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function viewOffice(date: CivilDate, context: OfficeViewInput): OfficeView {
  const { data, decisions, moment, monthWeekReading, isMatins = false } = context;
  const candidates = computeCalendarCandidates(date, 'horas', data, decisions, { moment, monthWeekReading });
  const input = createOccurrenceInput(candidates, data, decisions);
  const occurrence = computeOccurrence(candidates, input);
  const memory = computeCommemorationEntries(occurrence, input);
  const view = {
    date,
    input,
    candidates,
    occurrence,
    origin: occurrence.winner.origin,
    winning: occurrence.winning,
    week: nameWeek(candidates.temporal.week, readCivilDate(input)),
    memory,
    memoryTitle: describeMemoryTitle(candidates, occurrence, input),
  };
  return { ...view, scriptureFile: findScripture(view, isMatins) };
}
