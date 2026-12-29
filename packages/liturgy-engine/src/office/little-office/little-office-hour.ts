/**
 * Une heure du Petit Office de bout en bout (phase 5, lot L16) : d'une date et d'une heure à l'heure composée. Sœur de
 * `computeHour` : même assemblage (`composeHour`), mêmes fournisseurs, un autre livre.
 */
import type { CivilDate } from '../../dates/civil-date.ts';
import { computeHourOffice } from '../../concurrence/hour-office.ts';
import { createExplanationRecorder } from '../../explanation/explanation-step.ts';
import { composeHour } from '../compose-hour.ts';
import type { HourInput } from '../compute-hour.ts';
import { createHourContext } from '../hour-context.ts';
import type { ComposedHour, HourContext, LittleOffice, OfficeHour } from '../office-types.ts';
import { describeOfficeTextDay } from '../texts/office-day.ts';
import { createOfficeTexts } from '../texts/office-texts.ts';
import { computeLittleOffice, readFormularyHeaders } from './little-office.ts';

/**
 * Contexte d'un Petit Office calculé : ses textes ouverts, ses règles lues, un carnet neuf. Comme `openHourContext`, il
 * sert à **une** composition.
 * @param office Petit Office de l'heure (`computeLittleOffice`).
 * @param input Base et réglages : ceux dont l'office a été calculé.
 */
export function openLittleOfficeContext(office: LittleOffice, input: HourInput): HourContext {
  const { data, texts, settings, isPriest } = input;
  const { title } = readFormularyHeaders(office, office.file, data).rank;
  const day = describeOfficeTextDay(office, { title, commemorated: null, commemorationTitle: '' }, texts);
  const decisions = { settings, recorder: createExplanationRecorder() };
  return createHourContext({ office, texts: createOfficeTexts(day, { data, texts, decisions }), isPriest });
}

/**
 * Heure du Petit Office, composée. L'office du jour ne change pas : `computeHour` rend le sien, celle-ci un autre livre.
 *
 * L'explication du formulaire est dans `office.explanation` ; celle des textes, dans `explanation`. Les parties se cherchent
 * comme celles de l'office du jour, sous les mêmes règles : les numéros du Code qu'elles citent valent pour lui, aucun ne
 * parle du Petit Office (`littleoffice.apart-from-the-day`).
 * @param date Jour civil où l'heure se dit, accepté (1583 à 4099).
 * @param hour Heure.
 * @param input Base et réglages.
 * @throws RangeError si la date n'est pas acceptée, ou le soir du 31 décembre 4099 (pas de lendemain).
 * @throws Error si un formulaire du Petit Office ou le gabarit de l'heure manque à la base.
 */
export function computeLittleOfficeHour(date: CivilDate, hour: OfficeHour, input: HourInput): ComposedHour {
  const day = computeHourOffice(date, hour, input.data, input.settings);
  const office = computeLittleOffice(day, input.data, input.settings);
  return composeHour(openLittleOfficeContext(office, input));
}
