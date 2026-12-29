// Preces fériales de Laudes et de Vêpres, d'après horas/specials/preces.pl (`preces` l. 7-37, `getpreces` l. 73-103)
// et horas/horascommon.pl (`emberday` l. 1636-1651, `$duplex` l. 1738-1746) de Divinum Officium (licence MIT, Copyright
// (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Quand se disent les preces (`docs/office.md`, section 7.2 ; CR n. 260, à vérifier), à l'office du temps seulement :
 *
 * - les mercredis et vendredis de l'Avent, du Carême et de la Passion, et ceux que la règle de l'office nomme ;
 * - les Quatre-Temps, samedi compris, mais à Laudes seulement ; jamais dans l'octave de la Pentecôte.
 *
 * Le jour est le jour civil ; l'office, celui de l'heure : un vendredi soir, les premières Vêpres d'un saint n'en ont pas.
 * Le Petit Office n'en a jamais (l. 16).
 */
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { HourAbsence } from '../office-types.ts';
import { DIVINUM_OFFICIUM_HOURS, isLittleOffice } from '../texts/office-day.ts';
import { readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { noteSharedRule, type MajorHour, type MajorHourContext } from './major-hour-context.ts';
import { readMajorSpecialText } from './major-hour-texts.ts';

const WEDNESDAY = 3;
const FRIDAY = 5;
const SATURDAY = 6;

/**
 * Office au rang ancien de double (`$duplex > 2`), d'après son titre : sans titre, DO le compte double (`hc`
 * l. 1738-1746).
 */
function isDoubleOffice({ texts }: MajorHourContext): boolean {
  const { title } = texts.day;
  return title === '' || (/duplex/i.test(title) && !/semiduplex/i.test(title));
}

/** Quatre-Temps de septembre : l'office, sa mémoire ou l'Écriture courante les nomme. */
function isSeptemberEmberDay({ texts, office }: MajorHourContext): boolean {
  if (office.date.month !== 9) return false;
  return [texts.winner, texts.retained, texts.scripture].some((file) =>
    /Quat+uor/i.test(readOfficeText(texts, file, 'Rank')?.text ?? ''),
  );
}

/** Mercredi, vendredi ou samedi des Quatre-Temps (`emberday`), hors de l'octave de la Pentecôte, déjà écartée. */
function isEmberDay(context: MajorHourContext): boolean {
  const { dayOfWeek, week } = context.office;
  if (dayOfWeek !== WEDNESDAY && dayOfWeek !== FRIDAY && dayOfWeek !== SATURDAY) return false;
  return /Adv3|Quad1/i.test(week) || isSeptemberEmberDay(context);
}

/**
 * Vrai si l'heure dit les preces. « Omit … Preces » (triduum, défunts) : l'affaire de l'assembleur (lot L8), qui n'appelle
 * alors pas cette partie.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function hasFerialPreces(context: MajorHourContext, hour: MajorHour): boolean {
  const { office, rules } = context;
  const { dayOfWeek, week, file } = office;
  if (isLittleOffice(context.texts.day)) return false;
  if (file.startsWith('Sancti/') || isDoubleOffice(context) || /Pasc[67]/i.test(week)) return false;
  if (dayOfWeek === 0 || (dayOfWeek === SATURDAY && hour === 'vespers')) return false;
  if (isEmberDay(context)) return true;
  const isPenitential = rules.office.allowsFerialPreces || /Adv|Quad(?!p)/i.test(week);
  return isPenitential && (dayOfWeek === WEDNESDAY || dayOfWeek === FRIDAY);
}

/**
 * Preces de Laudes ou de Vêpres, ou `null` si elles ne se disent pas.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readFerialPreces(
  context: MajorHourContext,
  hour: MajorHour,
): OfficeText | HourAbsence | null {
  if (!hasFerialPreces(context, hour)) {
    if (isLittleOffice(context.texts.day)) {
      noteRuleOnce(context.texts.reader.decisions.recorder, 'littleoffice.without-preces');
    } else noteSharedRule(context, hour, 'without-preces');
    return null;
  }
  noteSharedRule(context, hour, 'ferial-preces');
  return readMajorSpecialText(context, `Preces feriales ${DIVINUM_OFFICIUM_HOURS[hour]}`);
}
