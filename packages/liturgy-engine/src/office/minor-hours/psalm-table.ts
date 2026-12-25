/**
 * Tableau des petites heures, `Psalterium/Psalmi/Psalmi minor` (`docs/office.md`, section 4.1). Une section par heure
 * (`[Tertia]`) : deux lignes par férie, du dimanche au samedi, l'antienne précédée de son jour (« Feria II = … »),
 * puis les psaumes. Une section par temps (`[Quad]`, `[Adv42]`) : une ligne par antienne de Laudes.
 */
import type { FileId } from '@vigilia/content-schema';
import type { DayOfWeek } from '../../dates/civil-date.ts';
import type { HourAbsence } from '../office-types.ts';
import { DIVINUM_OFFICIUM_HOURS } from '../texts/office-day.ts';
import { readFileText, type OfficeText, type OfficeTexts } from '../texts/office-texts.ts';
import type { PsalterHour } from './minor-hour-context.ts';

/** Tableau du psautier. */
const TABLE_FILE: FileId = 'Psalterium/Psalmi/Psalmi minor';

/** Ce qui précède l'antienne sur sa ligne : « Dominica = », « 4 = ». */
const LINE_LABEL = /^.*?=\s*/;

/**
 * Ligne d'une section, sans son étiquette.
 * @param texts Textes de l'heure.
 * @param section Section du tableau.
 * @param index Rang de la ligne, depuis 0.
 */
export function readTableLine(texts: OfficeTexts, section: string, index: number): OfficeText | HourAbsence {
  const table = readFileText(texts, TABLE_FILE, section);
  const line = table?.text.split('\n')[index]?.replace(LINE_LABEL, '').trimEnd() ?? '';
  if (table === null || line === '') return { kind: 'absence', file: TABLE_FILE, section };
  return {
    text: line,
    sources: table.sources.map((source) => ({ ...source, lines: [index + 1, index + 1] })),
  };
}

/**
 * Antienne du psautier.
 * @param texts Textes de l'heure.
 * @param hour Heure.
 * @param day Jour dont l'heure dit l'office du psautier.
 */
export const readPsalterAntiphon = (texts: OfficeTexts, hour: PsalterHour, day: DayOfWeek) =>
  readTableLine(texts, DIVINUM_OFFICIUM_HOURS[hour], 2 * day);

/**
 * Liste des psaumes, telle que la base l'écrit (« 23,18(2-'7b'),18(8-'15b'),[46] »).
 * @param texts Textes de l'heure.
 * @param hour Heure.
 * @param day Jour dont l'heure dit les psaumes.
 */
export const readPsalmLine = (texts: OfficeTexts, hour: PsalterHour, day: DayOfWeek) =>
  readTableLine(texts, DIVINUM_OFFICIUM_HOURS[hour], 2 * day + 1);
