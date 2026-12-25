// État de l'occurrence, d'après horascommon.pl de Divinum Officium (`occurrence` : `$tname`, `$trank`,
// `@trank`, `%tempora` ; `$sname`, `$srank`, `@srank`, `%saint` ; `@commemoentries`) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * État de l'occurrence d'un jour (lot P10 ; ADR 0008, section 3.4 ; `docs/calendrier.md`,
 * « Occurrence »). Chaque étape (retraits, samedi, Noël, abaissements, gagnant) prend un état et en rend
 * un autre, sans rien modifier.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import type { CalendarCandidates } from '../calendar/calendar-candidates.ts';
import type { OfficeHeaders, OfficeStringInput } from '../calendar/office-string.ts';
import { computeDayOfWeek, type DayOfWeek } from '../dates/civil-date.ts';
import { computeLiturgicalWeek, type LiturgicalWeek } from '../dates/liturgical-week.ts';
import { createHeaderConditionContext } from '../data/office-header.ts';
import type { RankLine } from '../data/rank-line.ts';
import { parseRuleLines, type RuleLines } from '../data/rule-lines.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';

/** Un candidat de l'occurrence : temporal (`$tname`…) ou sanctoral (`$sname`…). */
export type OccurrenceSide = {
  /** Fichier, ou `null` (`$tname` ou `$sname` vide). */
  readonly file: FileId | null;
  /** Ligne de [Rank] (`$trank`, `$srank`) ; `null` si vide. */
  readonly rank: RankLine | null;
  /**
   * Nombre comparé (`$trank[2]`, `$srank[2]`) : celui de la ligne, sauf abaissement (6.01, 2.9), où DO
   * change le nombre et garde la ligne. 0 si la ligne est vide.
   */
  readonly value: number;
  /** [Rule] (`%tempora{Rule}`, `%saint{Rule}`). */
  readonly rule: RuleLines;
};

/** État de l'occurrence. */
export type OccurrenceState = {
  readonly temporal: OccurrenceSide;
  readonly sanctoral: OccurrenceSide;
  /** Commémoraisons du sanctoral (`@commemoentries`). */
  readonly commemorations: readonly FileId[];
};

/** Ce que lit l'occurrence d'un jour, dans un domaine. */
export type OccurrenceInput = OfficeStringInput & {
  /**
   * Nom de la semaine pendant l'occurrence (`$dayname[0]`, `getweek` avec `$missa`) : celle du jour où l'on
   * est, donc de la veille quand l'office est celui du lendemain (moment `eve`).
   */
  readonly week: LiturgicalWeek;
  /** Férie du jour de l'office (`$dayofweek` d'`occurrence`) : du lendemain au moment `eve`. */
  readonly dayOfWeek: DayOfWeek;
};

/**
 * Contexte de l'occurrence d'un jour, dans le domaine de ses candidats.
 * @param candidates Candidats du calendrier (`computeCalendarCandidates`).
 * @param data Instantané du calendrier.
 * @param decisions Réglages et carnet.
 */
export function createOccurrenceInput(
  candidates: CalendarCandidates,
  data: CalendarData,
  decisions: DecisionContext,
): OccurrenceInput {
  const { date, domain, moment, monthWeekReading } = candidates;
  return {
    data,
    domain,
    date,
    conditions: createHeaderConditionContext(date, domain),
    decisions,
    moment,
    monthWeekReading,
    week: moment?.kind === 'eve' ? computeLiturgicalWeek(moment.civilDate, domain) : candidates.temporal.week,
    dayOfWeek: computeDayOfWeek(date),
  };
}

/** Candidat vide. */
export const EMPTY_SIDE: OccurrenceSide = Object.freeze({
  file: null,
  rank: null,
  value: 0,
  rule: parseRuleLines(null),
});

/**
 * Candidat lu : fichier et en-têtes (`setupstring`, ou `officestring` pour le temporal).
 * @param file Fichier, ou `null`.
 * @param office En-têtes, ou `null` (fichier absent : rang vide).
 */
export function createOccurrenceSide(file: FileId | null, office: OfficeHeaders | null): OccurrenceSide {
  if (office === null) return { ...EMPTY_SIDE, file };
  return { file, rank: office.rank, value: office.rank?.rank ?? 0, rule: office.rule };
}

/**
 * Champ 0 de la ligne de rang (`$trank[0]`, `$srank[0]`), ou chaîne vide.
 * @param side Candidat.
 */
export function readSideTitle(side: OccurrenceSide): string {
  return side.rank?.title ?? '';
}

/**
 * Ligne de rang entière (`$trank`, `$srank`), ou chaîne vide.
 * @param side Candidat.
 */
export function readSideLine(side: OccurrenceSide): string {
  return side.rank?.line ?? '';
}

/**
 * Description courte d'un candidat pour l'explication.
 * @param side Candidat.
 */
export function describeSide(side: OccurrenceSide): string {
  return side.file ?? '—';
}
