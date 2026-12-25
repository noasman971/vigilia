// Hymne de Matines, d'après horas/specmatins.pl (`hymnusmatutinum` l. 152-203) de Divinum Officium (licence MIT, Copyright
// (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Hymne de Matines (`docs/office.md`, section 5.2 ; CR n. 185-189, à vérifier) : celle de l'office ou de son commun, sinon
 * celle du temps, sinon celle du jour de la semaine. Épiphanie, triduum, octave de Pâques : omise par la [Rule].
 *
 * Les reports d'une hymne empêchée (`hymnshift`, `hymnmerge`) ne sont **pas** portés : aucune ligne des tables de 1960 n'en
 * a, et une hymne ne se reporte jamais (CR n. 187).
 */
import { markHymnStanzas } from '../minor-hours/line-initials.ts';
import type { HourAbsence } from '../office-types.ts';
import { readFileText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { describeProperPlace, findProperText } from '../texts/proper-text.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import { isWinterSunday, MATINS_SPECIAL_FILE } from './invitatory.ts';
import { noteMatinsRule, type MatinsContext } from './matins-context.ts';

/** Section de l'hymne propre ; l'autre a « méruit suprémos », le vers de tout confesseur en 1960. */
const PROPER_SECTION = 'Hymnus Matutinum';
const CONFESSOR_SECTION = 'Hymnus1 Matutinum';

/** Hymne de l'office ou de son commun. */
function findProperHymn(context: MatinsContext): OfficeText | null {
  const { texts, rules } = context;
  const usesConfessorHymn =
    rules.office.usesConfessorHymn && readOfficeText(texts, texts.winner, PROPER_SECTION) === null;
  const section = usesConfessorHymn ? CONFESSOR_SECTION : PROPER_SECTION;
  const found = findProperText(texts, section, { followsVide: true });
  if (found === null) return null;
  if (usesConfessorHymn) noteMatinsRule(context, 'matins.confessor-hymn');
  else noteMatinsRule(context, 'matins.hymn-of-office', { source: describeProperPlace(found) });
  return found;
}

/** Section du psautier : le temps, ou le jour de la semaine. */
function selectPsalterSection(context: MatinsContext): string {
  const { day } = context.texts;
  const season = selectSeasonName('matins-hymn', day);
  noteMatinsRule(context, season === '' ? 'matins.hymn-of-weekday' : 'matins.hymn-of-season');
  if (season !== '') return `Hymnus ${season}`;
  return `Day${day.dayOfWeek} Hymnus${isWinterSunday(context) ? '1' : ''}`;
}

/**
 * Hymne de Matines, ses strophes marquées.
 * @param context Contexte de l'heure.
 */
export function selectMatinsHymn(context: MatinsContext): OfficeText | HourAbsence {
  const mark = (found: OfficeText): OfficeText => ({ ...found, text: markHymnStanzas(found.text) });
  const proper = findProperHymn(context);
  if (proper !== null) return mark(proper);
  const section = selectPsalterSection(context);
  const found = readFileText(context.texts, MATINS_SPECIAL_FILE, section);
  return found === null ? { kind: 'absence', file: MATINS_SPECIAL_FILE, section } : mark(found);
}
