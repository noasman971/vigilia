// Capitule et hymne de Laudes et de Vêpres, d'après horas/specials/capitulis.pl (`capitulum_major` l. 5-37) et
// horas/specials/hymni.pl (`gethymn` l. 5-65, `hymnusmajor` l. 67-123) de Divinum Officium (licence MIT, Copyright (c)
// 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Capitule, hymne et verset de Laudes et de Vêpres (`docs/office.md`, section 6.2). Chaque fonction rend le texte de la
 * base, ou une absence. Si la partie se dit ce jour-là (« Omit », « Capitulum Versum 2 ») : l'affaire de l'assembleur
 * (lot L8).
 *
 * - **Capitule** : `[Capitulum Laudes]` de l'office ou de son commun, « vide » compris, aux deux heures ; aux premières
 *   Vêpres de Noël, `[Capitulum Vespera 1]` ; aux Vêpres du Petit Office, `[Capitulum Vespera]`. Sinon celui du temps.
 * - **Hymne** : de l'office ou de son commun ; aux secondes Vêpres, `[Hymnus Vespera 3]` d'abord. Sinon celle du temps ;
 *   le dimanche à Laudes, elle a une forme d'hiver.
 * - **Verset** : `findAntiphonOrVersicle` (lot L4).
 *
 * Pas portés, sans effet en 1960 : les hymnes déplacées (`hymnshift`, `hymnshiftmerge`), qui ne valent que pour
 * d'anciens calendriers et des diocèses.
 */
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import { completeChapter, markHymnStanzas } from '../minor-hours/line-initials.ts';
import type { HourAbsence } from '../office-types.ts';
import { findAntiphonOrVersicle, MAJOR_SPECIAL_FILE } from '../texts/antiphon-and-versicle.ts';
import { DIVINUM_OFFICIUM_HOURS, isLittleOffice } from '../texts/office-day.ts';
import { readFileText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import {
  describeProperPlace,
  findProperText,
  type ProperPlace,
  type ProperText,
} from '../texts/proper-text.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import {
  isOfficeOfTime,
  noteMajorHourRule,
  noteSharedRule,
  selectTextSide,
  type MajorHour,
  type MajorHourContext,
} from './major-hour-context.ts';

/** Section des grandes heures au psautier (`Major Special`), telle que la base la donne, ou son absence. */
export function readMajorSpecialText(
  { texts }: Pick<MajorHourContext, 'texts'>,
  section: string,
): OfficeText | HourAbsence {
  const read = readFileText(texts, MAJOR_SPECIAL_FILE, section);
  return read ?? { kind: 'absence', file: MAJOR_SPECIAL_FILE, section };
}

/**
 * Note d'où vient une partie que l'office ou son commun peut donner : de là, ou du psautier.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 * @param part Partie, dans le nom de sa règle.
 * @param place Où le texte a été trouvé, ou `null` : au psautier.
 */
export function noteTextSource(
  context: MajorHourContext,
  hour: MajorHour,
  part: 'versicle' | 'canticle-antiphon',
  place: ProperPlace | null,
): void {
  if (place === null) noteSharedRule(context, hour, `psalter-${part}`);
  else noteSharedRule(context, hour, `proper-${part}`, { source: describeProperPlace(place) });
}

/** Section du capitule. Vêpres disent celui de Laudes ; Noël a le sien aux premières, le Petit Office à toutes les siennes. */
function nameChapter({ office, texts }: MajorHourContext, hour: MajorHour): string {
  if (hour === 'vespers' && isLittleOffice(texts.day)) {
    noteRuleOnce(texts.reader.decisions.recorder, 'littleoffice.vespers-chapter');
    return 'Capitulum Vespera';
  }
  return office.file.includes('12-25') && office.side === 1 ? 'Capitulum Vespera 1' : 'Capitulum Laudes';
}

/**
 * Capitule de Laudes ou de Vêpres.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMajorHourChapter(context: MajorHourContext, hour: MajorHour): OfficeText | HourAbsence {
  const { texts } = context;
  const own = findProperText(texts, nameChapter(context, hour), { followsVide: true });
  if (own === null) noteSharedRule(context, hour, 'season-chapter');
  else noteSharedRule(context, hour, 'proper-chapter', { source: describeProperPlace(own) });
  const season = `${selectSeasonName('major-chapter', texts.day)} ${DIVINUM_OFFICIUM_HOURS[hour]}`;
  const chapter = own ?? readMajorSpecialText(context, season);
  return 'kind' in chapter ? chapter : { text: completeChapter(chapter.text), sources: chapter.sources };
}

/** Vrai si l'office lui-même a la section, vide ou non. */
const hasOwnSection = ({ texts }: MajorHourContext, section: string): boolean =>
  readOfficeText(texts, texts.winner, section) !== null;

/** Autre forme de l'hymne des confesseurs, « Méruit suprémos », dite toute l'année depuis 1955 (VAR n. 59). */
const CONFESSOR_HYMN = 'Hymnus1';

/**
 * Nom de l'hymne : celui des confesseurs, à Vêpres (`checkmtv`), sauf si l'office a la sienne sous le nom ordinaire
 * (`hy` l. 71-78).
 */
function nameHymn(context: MajorHourContext, hour: MajorHour): string {
  const { rules, office } = context;
  if (hour !== 'vespers' || !rules.office.usesConfessorHymn) return 'Hymnus';
  const isSecondVespers = office.side === 3;
  const hasNoConfessorHymn =
    isSecondVespers &&
    !hasOwnSection(context, `${CONFESSOR_HYMN} Vespera`) &&
    !hasOwnSection(context, `${CONFESSOR_HYMN} Vespera 3`);
  const hasOrdinaryHymn =
    (isSecondVespers && hasOwnSection(context, 'Hymnus Vespera 3')) ||
    hasOwnSection(context, 'Hymnus Vespera');
  return hasNoConfessorHymn && hasOrdinaryHymn ? 'Hymnus' : CONFESSOR_HYMN;
}

/** Hymne de l'office ou de son commun, « vide » compris, ou `null`. */
function findOwnHymn(context: MajorHourContext, hour: MajorHour): ProperText | null {
  const section = `${nameHymn(context, hour)} ${DIVINUM_OFFICIUM_HOURS[hour]}`;
  const find = (name: string) => findProperText(context.texts, name, { followsVide: true });
  const isSecondVespers = hour === 'vespers' && context.office.side === 3;
  return (isSecondVespers ? find(`${section} 3`) : null) ?? find(section);
}

/** Semaines du mois d'octobre et de novembre (« 101-0 » : le premier dimanche d'octobre). */
const WINTER_MONTH_WEEK = /^1[01]/;

/**
 * Vrai si le dimanche dit à Laudes l'hymne d'hiver (`hy` l. 108-119) : du deuxième dimanche après l'Épiphanie à la
 * Quinquagésime, et du premier dimanche d'octobre à l'Avent. DO le lit au titre de l'office, où `officestring` a mis le
 * mois (« I. Octobris ») ; ce mois vient de la semaine du mois, que l'office du temps seul a.
 */
function isWinterSunday(context: MajorHourContext): boolean {
  if (/Epi[2-6]|Quadp/i.test(context.office.week)) return true;
  return isOfficeOfTime(context) && WINTER_MONTH_WEEK.test(context.texts.day.monthWeek ?? '');
}

/** Hymne du temps, ou de la férie, au psautier. */
function readSeasonHymn(context: MajorHourContext, hour: MajorHour): OfficeText | HourAbsence {
  const section = `Hymnus ${selectSeasonName('major-hymn', context.texts.day)} ${DIVINUM_OFFICIUM_HOURS[hour]}`;
  if (hour === 'lauds' && section.includes('Day0') && isWinterSunday(context)) {
    noteMajorHourRule(context, 'lauds.winter-hymn');
    return readMajorSpecialText(context, `${section} hiemalis`);
  }
  noteSharedRule(context, hour, 'season-hymn');
  return readMajorSpecialText(context, section);
}

/**
 * Hymne de Laudes ou de Vêpres.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMajorHourHymn(context: MajorHourContext, hour: MajorHour): OfficeText | HourAbsence {
  const own = findOwnHymn(context, hour);
  if (own !== null) noteSharedRule(context, hour, 'proper-hymn', { source: describeProperPlace(own) });
  const hymn = own ?? readSeasonHymn(context, hour);
  return 'kind' in hymn ? hymn : { text: markHymnStanzas(hymn.text), sources: hymn.sources };
}

/** Dimanche après l'Ascension : seul office du temps dont DO échange les versets de Laudes et de Vêpres. */
const SUNDAY_AFTER_ASCENSION = 'Tempora/Pasc6-0';

/**
 * Note d'où vient le verset. Le dimanche après l'Ascension, c'est un usage de DO, que VAR n. 30a contredit : question au
 * propriétaire (ADR 0010, section 10, point 32).
 */
function noteVersicleSource(context: MajorHourContext, hour: MajorHour, place: ProperPlace | null): void {
  if (place?.origin === 'proper' && context.office.file === SUNDAY_AFTER_ASCENSION) {
    noteSharedRule(context, hour, 'sunday-after-ascension-versicle');
  } else noteTextSource(context, hour, 'versicle', place);
}

/**
 * Verset qui suit l'hymne.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMajorHourVersicle(context: MajorHourContext, hour: MajorHour): OfficeText | HourAbsence {
  const versicle = findAntiphonOrVersicle(context.texts, 'Versum', selectTextSide(context, hour));
  noteVersicleSource(context, hour, 'kind' in versicle ? null : versicle.place);
  return 'kind' in versicle ? versicle : { text: versicle.text, sources: versicle.sources };
}
