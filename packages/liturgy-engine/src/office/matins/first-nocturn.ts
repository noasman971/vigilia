// Leçons du Ier nocturne, d'après horas/specmatins.pl (`lectio` l. 817-926 ; `resolveTempNat` l. 1700-1741 ; `initiarule`,
// `resolveitable`, `tferifile` l. 1745-1888 ; `StJamesRule`, `prevdayl1` l. 1892-1942) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Écriture que la [Rule] demande au Ier nocturne, à la place des leçons de l'office (`docs/office.md`, section 5.5) :
 * celle de Noël, celle du temps, celle du jour. La suite de la recherche (commun, Écriture du jour à défaut) est dans
 * `lesson-source.ts`.
 *
 * Une Écriture empêchée est omise, jamais reportée (CR n. 213, 225, à vérifier). DO sait la reporter par une table
 * (`Tabulae/Stransfer`), que trois fonctions générales appliquent ; une seule de ses lignes vaut en 1960, le 12 janvier.
 * Seul l'effet de cette ligne est porté, comme option `do` de `january12Scripture`. De même, un dimanche dont la veille a
 * déjà lu le début du livre d'un apôtre prend chez DO les 1re et 2e leçons du lundi, la 2e suivie de la 3e du dimanche :
 * option `do` de `saintJamesEpistleBeginning`.
 */
import type { FileId } from '@vigilia/content-schema';
import {
  computeDayOfYear,
  convertDayOfYearToDate,
  createCivilDate,
  type CivilDate,
} from '../../dates/civil-date.ts';
import { findLastAppliedDecision } from '../../explanation/explanation-step.ts';
import { applyDecision } from '../../rubric-decisions/apply-decision.ts';
import { isSundayOffice } from '../minor-hours/minor-hour-context.ts';
import { isLittleOffice } from '../texts/office-day.ts';
import { readFileText, readOfficeText } from '../texts/office-texts.ts';
import {
  openFileBook,
  openOfficeBook,
  openScriptureBook,
  takeSections,
  type LessonBook,
} from './lesson-book.ts';
import { noteMatinsRule, type MatinsContext, type MatinsRuleId } from './matins-context.ts';
import { isLessonOfMonth } from './matins-type.ts';

/** Leçons du nocturne. */
const LESSONS = ['Lectio1', 'Lectio2', 'Lectio3'];

/** Noël : ses leçons servent au dimanche dans l'octave, jusqu'au 28 décembre. */
const CHRISTMAS_FILE: FileId = 'Sancti/12-25';
const FIRST_DAY_WITH_OWN_LESSONS = 29;

/** Ier dimanche après l'Épiphanie avec son Écriture : elle se lit la veille s'il tombe le 13 janvier. */
const FIRST_SUNDAY_AFTER_EPIPHANY: FileId = 'Tempora/Epi1-0a';

/** Livre du Ier nocturne, et la règle qui dit d'où vient sa leçon : elle ne se note que si la leçon s'y lit. */
export type FirstNocturnBook = {
  readonly lessons: LessonBook;
  /** `null` : la règle d'une décision, déjà notée, le dit. */
  readonly ruleId: MatinsRuleId | null;
};

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** Fichier de l'Écriture de Noël (`resolveTempNat`) : Noël même, ou le jour du temps de Noël. */
function selectChristmasFile({ month, day }: CivilDate): FileId {
  if (month === 12 && day < FIRST_DAY_WITH_OWN_LESSONS) return CHRISTMAS_FILE;
  return `Tempora/Nat${twoDigits(day)}`;
}

/**
 * Livre de l'office, avec l'Écriture que sa règle demande : Noël passe avant le temps, le temps avant le jour. De ses
 * répons, DO ne prend que celui de même rang que la leçon : la 2e leçon réunie garde le 3e répons de l'office, s'il en a un
 * (dimanche dans l'octave de Noël).
 */
function applyFirstLessonRule(context: MatinsContext, own: LessonBook, lesson: number): FirstNocturnBook {
  const withResponsory = [...LESSONS, `Responsory${lesson}`];
  const { firstLesson, usesOccurringScripture } = context.rules.office.matins;
  if (firstLesson === 'christmas-octave' || firstLesson === 'christmas-season') {
    const christmas = openFileBook(context, selectChristmasFile(context.office.date));
    return { lessons: takeSections(own, withResponsory, christmas), ruleId: 'matins.lessons-of-christmas' };
  }
  const scripture = openScriptureBook(context);
  const isScriptureAsked = firstLesson === 'tempora' || usesOccurringScripture;
  if (!isScriptureAsked || scripture('Lectio1') === null) {
    return { lessons: own, ruleId: 'matins.lessons-of-office' };
  }
  const taken = firstLesson === 'tempora' ? withResponsory : LESSONS;
  return { lessons: takeSections(own, taken, scripture), ruleId: 'matins.lessons-of-scripture' };
}

/** Référence d'une leçon (« !1 Cor 1:1-3 »), pour dire laquelle c'est. */
const describeLesson = (book: LessonBook, lesson: number): string =>
  /^!.*$/m.exec(book(`Lectio${lesson}`)?.text ?? '')?.[0] ?? 'absente';

/**
 * 12 janvier, veille d'un dimanche 13 : question `january12Scripture`. Le fichier du jour a déjà le début de l'épître ; la
 * table de DO le remet à la 3e leçon, dont les versets sont perdus.
 */
function decideJanuary12(context: MatinsContext, book: FirstNocturnBook): FirstNocturnBook {
  const sunday = openFileBook(context, FIRST_SUNDAY_AFTER_EPIPHANY);
  const beginning: LessonBook = (section) => sunday(section.replace('3', '1'));
  const { decisions } = context.texts.reader;
  const chosen = applyDecision<'january12Scripture', FirstNocturnBook>(
    'january12Scripture',
    {
      do: () => ({
        lessons: takeSections(book.lessons, ['Lectio3', 'Responsory3'], beginning),
        ruleId: null,
      }),
      'each-verse-once': () => book,
    },
    decisions,
    ({ lessons }) => describeLesson(lessons, 3),
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'january12Scripture');
  noteMatinsRule(context, 'matins.scripture-before-january-13', {}, decision);
  return chosen;
}

/** Veille civile. */
function getPreviousDate(date: CivilDate): CivilDate {
  if (date.month === 1 && date.day === 1) return createCivilDate(date.year - 1, 12, 31);
  return convertDayOfYearToDate(date.year, computeDayOfYear(date) - 1);
}

/**
 * Vrai si le sanctoral de la veille ouvre un livre (`prevdayl1`). DO lit le fichier de la date, sans demander quel office
 * s'est dit : le 1er mai y est encore aux Ss. Philippe et Jacques.
 */
function wasBookOpenedTheDayBefore(context: MatinsContext, book: string): boolean {
  const { month, day } = getPreviousDate(context.office.date);
  const file = `Sancti/${twoDigits(month)}-${twoDigits(day)}`;
  const lesson = readFileText(context.texts, file, 'Lectio1')?.text ?? '';
  return new RegExp(`!.*?${book} 1:`, 'i').test(lesson);
}

/**
 * Dimanche dont la veille ouvrait déjà le livre : question `saintJamesEpistleBeginning`. DO ne change que la leçon demandée :
 * la 3e du dimanche, réunie à la 2e, y reste.
 */
function decideEpistleBeginning(
  context: MatinsContext,
  book: FirstNocturnBook,
  lesson: number,
): FirstNocturnBook {
  const monday = openFileBook(context, `Tempora/${context.office.week}-1`);
  const { decisions } = context.texts.reader;
  const chosen = applyDecision<'saintJamesEpistleBeginning', FirstNocturnBook>(
    'saintJamesEpistleBeginning',
    {
      do: () => ({ lessons: takeSections(book.lessons, [`Lectio${lesson}`], monday), ruleId: null }),
      'epistle-beginning': () => book,
    },
    decisions,
    ({ lessons }) => describeLesson(lessons, lesson),
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'saintJamesEpistleBeginning');
  noteMatinsRule(context, 'matins.epistle-beginning', {}, decision);
  return chosen;
}

/**
 * « StJamesRule= » : le livre d'un apôtre. Un dimanche, son début ne se lit pas deux jours de suite ; à la fête de l'apôtre
 * (11 mai, Ss. Philippe et Jacques), l'Écriture du jour passe avant les leçons de la fête si elle est de lui.
 */
function applyApostleBooks(context: MatinsContext, book: FirstNocturnBook, lesson: number): FirstNocturnBook {
  const { apostleBooks } = context.rules.office.matins;
  const [first] = apostleBooks;
  if (first === undefined) return book;
  if (isSundayOffice(context)) {
    return wasBookOpenedTheDayBefore(context, first) ? decideEpistleBeginning(context, book, lesson) : book;
  }
  const scripture = openScriptureBook(context);
  const isOfApostle = new RegExp(`!.*?(?:${apostleBooks.join('|')}) `, 'i');
  if (!/Jacobi|Joannis/.test(context.texts.day.title)) return book;
  if (!isOfApostle.test(scripture('Lectio1')?.text ?? '')) return book;
  return { lessons: takeSections(book.lessons, LESSONS, scripture), ruleId: 'matins.scripture-of-apostle' };
}

/**
 * Vrai si la règle retire à l'office ses leçons du Ier nocturne : « Lectio1 Quad » hors du Carême, « Lectio1 QT » sans
 * mémoire des Quatre-Temps. DO ôte aussi la ligne « in 1 Nocturno … loco ».
 * @param context Contexte de l'heure.
 */
export function isFirstNocturnSetAside({ office, rules, texts }: MatinsContext): boolean {
  const { firstNocturnOnlyIn } = rules.office.matins;
  if (firstNocturnOnlyIn === 'lent') return !/Quad\d/i.test(office.week);
  if (firstNocturnOnlyIn !== 'ember-days') return false;
  return !/Quattuor/i.test(readOfficeText(texts, texts.retained, 'Rank')?.text ?? '');
}

/**
 * Vrai pour la 3e leçon du 12 janvier, veille d'un dimanche 13. Le samedi de la Vierge, cette leçon est celle du mois ; le
 * Petit Office a les siennes (l. 1025) : la question ne se pose pas.
 */
function isLessonBeforeJanuary13(context: MatinsContext, lesson: number): boolean {
  const { date, dayOfWeek } = context.office;
  if (lesson !== 3 || isLessonOfMonth(context, lesson) || isLittleOffice(context.texts.day)) return false;
  return date.month === 1 && date.day === 12 && dayOfWeek === 6;
}

/**
 * Livre du Ier nocturne : celui de l'office, et l'Écriture que sa règle prend ailleurs.
 * @param context Contexte de l'heure.
 * @param lesson Leçon demandée, de 1 à 3 : une décision n'est consultée qu'à la leçon qu'elle change.
 */
export function openFirstNocturnBook(context: MatinsContext, lesson: number): FirstNocturnBook {
  const asked = applyFirstLessonRule(context, openOfficeBook(context), lesson);
  const decided = isLessonBeforeJanuary13(context, lesson) ? decideJanuary12(context, asked) : asked;
  const book = applyApostleBooks(context, decided, lesson);
  if (!isFirstNocturnSetAside(context)) return book;
  return { ...book, lessons: takeSections(book.lessons, LESSONS, () => null) };
}
