// Texte des leçons de Matines, d'après horas/specmatins.pl (`lectio` l. 756-779, 1051-1056, 1072-1083, 1285-1316 ;
// `contract_scripture` l. 1946-1960 ; `getC10readingname` l. 722-727) de Divinum Officium (licence MIT, Copyright (c)
// 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Texte de chaque leçon (`docs/office.md`, section 5.5). À un seul nocturne, l'ancien ordre à neuf leçons se réduit (CR
 * n. 220, 221, à vérifier) : la 2e réunit les anciennes 2e et 3e ; la 3e est l'ancienne 7e, début de l'homélie, le
 * dimanche ; à la fête d'un saint, sa vie, abrégée (`[Lectio94]`) ou faite de l'ancien IIe nocturne. Une férie et une
 * vigile gardent leurs trois leçons (n. 222).
 *
 * Trois lignes de DO ne sont pas portées, faute d'effet en 1960 : la leçon d'une mémoire à la place de la dernière
 * (l. 1121-1283), écrasée par celle du saint et contraire au n. 214 ; la 2e leçon coupée à « _ » (l. 1053, et 878), qu'aucune
 * ne porte dans la base ; `[In Finem Lectio]` (l. 1312), qu'aucun office n'a.
 *
 * Une leçon réunie peut manquer d'une de ses parties. DO la tait. Ici, elle est dite absente à sa place, sauf dans les
 * offices qui ne l'ont pas en 1960, nommés un à un (`WITHOUT_FORMER_THIRD_LESSON`, `WITH_SINGLE_LEGEND_LESSON`).
 */
import type { FileId } from '@vigilia/content-schema';
import { findLastAppliedDecision } from '../../explanation/explanation-step.ts';
import { applyDecision } from '../../rubric-decisions/apply-decision.ts';
import type { HourAbsence } from '../office-types.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { isSaid, joinTexts, openFileBook, openOfficeBook } from './lesson-book.ts';
import { findLessonSource, noteLessonSource, type LessonSource } from './lesson-source.ts';
import { noteMatinsRule, type MatinsContext } from './matins-context.ts';
import { isLessonOfMonth, selectMatinsType } from './matins-type.ts';

/** Commun de la Vierge, le samedi : une leçon par mois. */
const OUR_LADY_FILE: FileId = 'Commune/C10';

/** Conversion de S. Paul : l'office de 1960, et celui d'avant, avec son IIe nocturne. */
const CONVERSION_OF_PAUL_FILE: FileId = 'Sancti/01-25r';
const FORMER_CONVERSION_OF_PAUL_FILE: FileId = 'Sancti/01-25';

/** Offices de 1960 sans `[Lectio3]` : la 2e leçon s'y dit seule. S. Raphaël dit l'ancienne 3e à la fin (`[Lectio94]`). */
const WITHOUT_FORMER_THIRD_LESSON: ReadonlySet<FileId> = new Set([CONVERSION_OF_PAUL_FILE, 'Sancti/10-24']);

/** Offices de 1960 qui n'ont que `[Lectio4]` pour 3e leçon : la Conversion de S. Paul, et la dédicace du 18 novembre. */
const WITH_SINGLE_LEGEND_LESSON: ReadonlySet<FileId> = new Set([CONVERSION_OF_PAUL_FILE, 'Sancti/11-18r']);

/** Rang d'une leçon dans l'ancien ordre : la 7e ouvre l'homélie, la 4e la vie du saint. */
const HOMILY_LESSON = 7;
const SAINT_LESSON = 4;

/** Texte d'une leçon, une fois réuni. */
type JoinedLesson = {
  readonly text: OfficeText | null;
  /** Première partie que la base devrait donner, et n'a pas ; `null` : tout y est. */
  readonly missing: HourAbsence | null;
};

/** Leçon : son texte, et d'où ses répons se lisent. */
export type FoundLesson = {
  /** Texte de la base, une fois réuni ; sans « Tu autem ». */
  readonly lesson: OfficeText | HourAbsence;
  /** Partie d'une leçon réunie que la base n'a pas : elle se dirait après `lesson`. */
  readonly missing: HourAbsence | null;
  readonly source: LessonSource;
};

/** Rang de la leçon dans l'ancien ordre à neuf leçons : à un nocturne, la 3e se prend plus loin. */
function selectLessonPlace(context: MatinsContext, lesson: number): number {
  if (lesson !== 3) return lesson;
  const type = selectMatinsType(context);
  if (type === 'sunday') return HOMILY_LESSON;
  return type === 'saint' ? SAINT_LESSON : lesson;
}

/**
 * Vrai si les anciennes 2e et 3e leçons n'en font qu'une : à un seul nocturne, un dimanche, à la fête d'un saint, le samedi
 * de la Vierge (`contract_scripture`).
 * @param context Contexte de l'heure.
 */
export function joinsSecondLesson(context: MatinsContext): boolean {
  const type = selectMatinsType(context);
  return type === 'sunday' || type === 'saint' || /C10/.test(context.texts.day.commune?.file ?? '');
}

/** Leçons de l'ancien IIe nocturne qui font la vie du saint : celle qui s'ouvre par une référence n'en est pas la suite. */
function listSecondNocturn(texts: readonly (OfficeText | null)[]): readonly (OfficeText | null)[] {
  const [first = null, ...others] = texts;
  const end = others.findIndex((text) => !isSaid(text) || text.text.startsWith('!'));
  return [first, ...(end === -1 ? others : others.slice(0, end))];
}

/** Absence d'une section, dans le fichier où se lit la leçon qu'elle continue. */
const createAbsence = ({ sources }: OfficeText, section: string): HourAbsence => ({
  kind: 'absence',
  file: sources[0]!.file,
  section,
});

/** L'ancien IIe nocturne en une leçon. Une 4e leçon venue du commun est seule : la suite est à l'office, s'il en a une. */
function joinSecondNocturn({ lessons, rest }: Pick<LessonSource, 'lessons' | 'rest'>) {
  const first = lessons('Lectio4');
  if (!isSaid(first)) return { text: null, missing: null, count: 0 };
  const parts = listSecondNocturn([first, rest('Lectio5'), rest('Lectio6')]);
  const next = ['Lectio5', 'Lectio6'][parts.length - 1];
  const isExpected = lessons === rest && !WITH_SINGLE_LEGEND_LESSON.has(first.sources[0]!.file);
  const isMissing = next !== undefined && isExpected && rest(next) === null;
  return {
    text: joinTexts(parts),
    missing: isMissing ? createAbsence(first, next) : null,
    count: parts.length,
  };
}

/** 25 janvier : question `conversionOfSaintPaulLesson`. DO garde la suite du récit des Actes. */
function decideConversionOfPaul(context: MatinsContext, found: JoinedLesson): JoinedLesson {
  const former = openFileBook(context, FORMER_CONVERSION_OF_PAUL_FILE);
  const { decisions } = context.texts.reader;
  const lesson = applyDecision<'conversionOfSaintPaulLesson', JoinedLesson>(
    'conversionOfSaintPaulLesson',
    {
      do: () => found,
      'former-second-nocturn': () => joinSecondNocturn({ lessons: former, rest: former }),
    },
    decisions,
    ({ text }) => text?.text.split('\n')[0] ?? 'absente',
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'conversionOfSaintPaulLesson');
  noteMatinsRule(context, 'matins.lesson-of-saint-paul', {}, decision);
  return lesson;
}

/**
 * Troisième leçon d'un saint : la leçon abrégée, sinon l'ancien IIe nocturne réuni. La première est toujours celle de
 * l'office, d'où que vienne l'ancienne 4e : sa source ne se note pas.
 */
function readSaintLesson(context: MatinsContext, source: LessonSource): JoinedLesson {
  const abridged = openOfficeBook(context)('Lectio94');
  if (abridged !== null) {
    noteMatinsRule(context, 'matins.abridged-lesson');
    return { text: abridged, missing: null };
  }
  const joined = joinSecondNocturn(source);
  if (context.office.file === CONVERSION_OF_PAUL_FILE) return decideConversionOfPaul(context, joined);
  noteLessonSource(context, SAINT_LESSON, source);
  if (joined.count > 1) noteMatinsRule(context, 'matins.second-nocturn-joined');
  return joined;
}

/** Deuxième leçon à un seul nocturne : l'ancienne 2e, et l'ancienne 3e si l'office en a une. */
function readSecondLesson(context: MatinsContext, { lessons }: LessonSource): JoinedLesson {
  const [second, third] = [lessons('Lectio2'), lessons('Lectio3')];
  if (!isSaid(second)) return { text: null, missing: null };
  if (isSaid(third)) {
    noteMatinsRule(context, 'matins.second-lesson-joined');
    return { text: joinTexts([second, third]), missing: null };
  }
  if (third === null && !WITHOUT_FORMER_THIRD_LESSON.has(second.sources[0]!.file)) {
    return { text: second, missing: createAbsence(second, 'Lectio3') };
  }
  noteMatinsRule(context, 'matins.second-lesson-alone');
  return { text: second, missing: null };
}

/** Leçon d'un rang, telle que son livre la donne. */
function readLessonText(context: MatinsContext, place: number, source: LessonSource): JoinedLesson {
  if (place === SAINT_LESSON && selectMatinsType(context) === 'saint')
    return readSaintLesson(context, source);
  noteLessonSource(context, place, source);
  if (place === 2 && joinsSecondLesson(context)) return readSecondLesson(context, source);
  if (place === HOMILY_LESSON && selectMatinsType(context) === 'sunday') {
    noteMatinsRule(context, 'matins.sunday-homily');
  }
  return { text: source.lessons(`Lectio${place}`), missing: null };
}

/** Leçon du mois, le samedi de la Vierge (« Special Lectio 3 », dans la règle du commun). */
function readLessonOfMonth(context: MatinsContext): JoinedLesson {
  noteMatinsRule(context, 'matins.lesson-of-month');
  const month = String(context.office.date.month).padStart(2, '0');
  return { text: openFileBook(context, OUR_LADY_FILE)(`Lectio M${month}`), missing: null };
}

/** Marques de DO qui ne se disent pas : « ¶ », et l'appel du *Te Deum*, que `te-deum.ts` décide. */
const removeMarks = (text: string): string => text.replace('¶', '').replace(/&teDeum\n*/g, '');

/**
 * Texte d'une leçon.
 * @param context Contexte de l'heure.
 * @param lesson Rang de la leçon : de 1 à 3, ou de 1 à 9.
 */
export function readLesson(context: MatinsContext, lesson: number): FoundLesson {
  const place = selectLessonPlace(context, lesson);
  const source = findLessonSource(context, place);
  const { text: found, missing } = isLessonOfMonth(context, place)
    ? readLessonOfMonth(context)
    : readLessonText(context, place, source);
  if (!isSaid(found)) {
    const file = context.texts.day.commune?.file ?? context.office.file;
    return { lesson: { kind: 'absence', file, section: `Lectio${place}` }, missing: null, source };
  }
  return { lesson: { ...found, text: removeMarks(found.text) }, missing, source };
}
