/**
 * Une heure de bout en bout (phase 5) : d'une date et d'une heure à l'heure composée. Le moteur choisit l'office
 * (`computeHourOffice`, lot L6), ouvre ses textes (lot L4), lit ses règles (lot L3) et compose (`composeHour`, lot L8).
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import { computeHourOffice } from '../concurrence/hour-office.ts';
import type { CivilDate } from '../dates/civil-date.ts';
import { createExplanationRecorder } from '../explanation/explanation-step.ts';
import type { EngineSettings } from '../settings.ts';
import { composeHour } from './compose-hour.ts';
import { createHourContext } from './hour-context.ts';
import type { ComposedHour, HourContext, HourOffice, OfficeHour } from './office-types.ts';
import { describeOfficeTextDay } from './texts/office-day.ts';
import { createOfficeTexts } from './texts/office-texts.ts';

/** Ce que demande le calcul d'une heure, en plus du jour : la base, et les choix de celui qui prie. */
export type HourInput = {
  /** Instantané du calendrier. */
  readonly data: CalendarData;
  /** Textes de la base. */
  readonly texts: TextLookup;
  /** Politique et options imposées. */
  readonly settings: EngineSettings;
  /** Récitant prêtre ou diacre ; faux par défaut. */
  readonly isPriest?: boolean;
};

/**
 * Contexte d'un office calculé : ses textes ouverts, ses règles lues, un carnet neuf. Il sert à **une** composition ;
 * pour composer deux fois le même office, l'ouvrir deux fois.
 * @param office Office de l'heure (`computeHourOffice`).
 * @param input Base et réglages. Les réglages sont ceux dont l'office a été calculé.
 */
export function openHourContext(office: HourOffice, input: HourInput): HourContext {
  const { data, texts, settings, isPriest } = input;
  const day = describeOfficeTextDay(office, office, texts);
  const decisions = { settings, recorder: createExplanationRecorder() };
  return createHourContext({ office, texts: createOfficeTexts(day, { data, texts, decisions }), isPriest });
}

/**
 * Heure d'un jour, composée. Une partie que le moteur n'a pas encore se voit (`isAssembled`) ; au 25 décembre 2026, il
 * n'y en a plus : les huit heures de l'office du jour sont entières.
 *
 * L'explication de l'office est dans `office.explanation` ; celle des textes, dans `explanation`.
 * @param date Jour civil où l'heure se dit, accepté (1583 à 4099).
 * @param hour Heure.
 * @param input Base et réglages.
 * @throws RangeError si la date n'est pas acceptée, ou le soir du 31 décembre 4099 (pas de lendemain).
 * @throws Error si le gabarit de l'heure manque à la base.
 */
export function computeHour(date: CivilDate, hour: OfficeHour, input: HourInput): ComposedHour {
  return composeHour(openHourContext(computeHourOffice(date, hour, input.data, input.settings), input));
}
