// Source des leçons de Matines, d'après horas/specmatins.pl (`lectio` l. 928-1076) de Divinum Officium (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Où chaque leçon se lit (`docs/office.md`, section 5.5 ; CR n. 211-225, à vérifier). Une leçon se cherche dans l'ordre :
 *
 * 1. dans l'office, avec l'Écriture que sa règle demande (`first-nocturn.ts`) ;
 * 2. dans l'office du temps dont il dépend ;
 * 3. dans le commun que sa ligne de rang ou sa règle nomme ;
 * 4. au Ier nocturne, dans l'Écriture du jour ;
 * 5. enfin, dans son commun, quel qu'il soit.
 *
 * Non porté : `[Lectio4]` de l'office commémoré (l. 1044-1049). Une mémoire n'a pas de leçon (CR n. 214), et aucune fête
 * de IIIe classe du calendrier n'est sans sa leçon (relevé dans la base).
 */
import type { FileId } from '@vigilia/content-schema';
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import { readOfficeText } from '../texts/office-texts.ts';
import { describeProperPlace } from '../texts/proper-text.ts';
import { isFirstNocturnSetAside, openFirstNocturnBook } from './first-nocturn.ts';
import {
  isSaid,
  openCommuneBook,
  openFileBook,
  openOfficeBook,
  openScriptureBook,
  type LessonBook,
} from './lesson-book.ts';
import {
  noteMatinsRule,
  type MatinsContext,
  type MatinsRuleId,
  type NocturnNumber,
} from './matins-context.ts';
import { hasThreeNocturns } from './matins-type.ts';

/** Leçons d'un nocturne, à trois nocturnes comme à un seul. */
export const LESSONS_PER_NOCTURN = 3;

/** D'où vient une leçon. */
export type LessonSource = {
  /** Livre de la leçon. */
  readonly lessons: LessonBook;
  /**
   * Livre d'où la suite se lit (`%w`) : la fin de la vie du saint, et les répons. C'est celui de la leçon, sauf si la
   * leçon vient du commun : l'office garde alors ses répons.
   */
  readonly rest: LessonBook;
  /** Règle qui dit d'où vient la leçon ; `null` : elle ne s'y lit pas, ou la règle d'une décision le dit déjà. */
  readonly ruleId: MatinsRuleId | null;
  /** Office cité d'où vient la leçon (« commun » chez DO, une fête comprise) ; `null` : elle n'en vient pas. */
  readonly commonFile: FileId | null;
};

/** Rang de DO d'une fête qui prend ses leçons à son commun « ex » : au-dessus d'une IIIe classe, ou 1,5. */
const COMMON_LESSONS_RANK = 3.1;
const SIMPLE_WITH_COMMON_LESSONS_RANK = 1.5;

/** Homélie sur l'Évangile : sa référence. */
const GOSPEL_REFERENCE = /!(?:Matt|Mark|Marc|Luke|Luc|Joannes|John)\s+\d+:\d+-\d+/i;

/** Nocturne d'une leçon de l'ancien ordre à neuf leçons. */
export const getLessonNocturn = (lesson: number): NocturnNumber =>
  (Math.floor((lesson - 1) / LESSONS_PER_NOCTURN) + 1) as NocturnNumber;

/** Vrai si l'office commémoré est une férie à homélie, vigile exceptée : elle n'a pas d'Écriture à donner. */
function commemoratesHomily({ texts }: MatinsContext): boolean {
  const lesson = readOfficeText(texts, texts.retained, 'Lectio1')?.text ?? '';
  const rank = readOfficeText(texts, texts.retained, 'Rank')?.text ?? '';
  return GOSPEL_REFERENCE.test(lesson) && !/vigilia/i.test(rank);
}

/** Ligne « in 1 Nocturno Lectiones ex … » de ce nocturne, si elle vaut ce jour-là. */
function findNamedSource(context: MatinsContext, nocturn: NocturnNumber) {
  if (nocturn === 1 && isFirstNocturnSetAside(context)) return undefined;
  return context.rules.office.matins.lessonsFromCommune.find((source) => source.nocturn === nocturn);
}

/** Vrai si le commun remplace l'homélie d'une férie commémorée, au Ier nocturne d'une fête. */
function isHomilyReplaced(context: MatinsContext, lesson: number, nocturn: NocturnNumber): boolean {
  if (nocturn !== 1 || findNamedSource(context, 1) !== undefined) return false;
  return commemoratesHomily(context) && openCommuneBook(context)(`Lectio${lesson}`) !== null;
}

/** Livre d'un office cité, et son fichier. */
type CommonBook = { readonly lessons: LessonBook; readonly commonFile: FileId | null };

/** Livre du commun de l'office. */
const openCommonBook = (context: MatinsContext): CommonBook => ({
  lessons: openCommuneBook(context),
  commonFile: context.texts.day.commune?.file ?? null,
});

/** Commun que la règle nomme, ou celui de l'office ; `null` : ni sa règle ni son rang ne l'y envoient. */
function findCommonLessons(context: MatinsContext, nocturn: NocturnNumber): CommonBook | null {
  const { office, texts } = context;
  const { commune } = texts.day;
  if (!office.file.startsWith('Sancti/') || !commune?.file.startsWith('Commune/')) return null;
  const named = findNamedSource(context, nocturn);
  if (named !== undefined) {
    const namedFile = named.commune === null ? null : `Commune/${named.commune}`;
    const { lessons, commonFile } =
      namedFile === null
        ? openCommonBook(context)
        : { lessons: openFileBook(context, namedFile), commonFile: namedFile };
    const place = named.place === null ? '' : ` in ${named.place} loco`;
    return { lessons: (section) => lessons(`${section}${place}`), commonFile };
  }
  const isRanked = office.rank >= COMMON_LESSONS_RANK || office.rank === SIMPLE_WITH_COMMON_LESSONS_RANK;
  return commune.type === 'ex' && isRanked ? openCommonBook(context) : null;
}

/** Vrai pour un office qui dépend d'un office du temps (« ex Tempora/… »), au-dessus d'une IIIe classe. */
function followsOfficeOfTime({ office, texts }: MatinsContext): boolean {
  const { commune } = texts.day;
  return commune?.type === 'ex' && commune.file.startsWith('Tempora/') && office.rank >= COMMON_LESSONS_RANK;
}

/** Même livre pour les leçons et pour la suite. */
const takeBook = (book: LessonBook, ruleId: MatinsRuleId | null): LessonSource => ({
  lessons: book,
  rest: book,
  ruleId,
  commonFile: null,
});

/** Même livre, celui du commun ou de l'office du temps que l'office cite. */
const takeCommonBook = ({ lessons, commonFile }: CommonBook): LessonSource => ({
  lessons,
  rest: lessons,
  ruleId: 'matins.lessons-of-common',
  commonFile,
});

/** Livre d'une leçon que l'office n'a pas, premier cas qui convient ; il peut manquer de cette leçon. */
function findOtherSource(context: MatinsContext, lesson: number, own: LessonBook): LessonSource {
  const nocturn = getLessonNocturn(lesson);
  const common = openCommonBook(context);
  if (followsOfficeOfTime(context) || isHomilyReplaced(context, lesson, nocturn))
    return takeCommonBook(common);
  const ranked = findCommonLessons(context, nocturn);
  if (ranked !== null) return { ...takeCommonBook(ranked), rest: own };
  const scripture = openScriptureBook(context);
  if (nocturn === 1 && scripture(`Lectio${lesson}`) !== null) {
    return takeBook(scripture, 'matins.lessons-of-scripture');
  }
  return { ...takeCommonBook(common), rest: own };
}

/** Livre de l'office, avec sa règle ; au Ier nocturne, avec l'Écriture que la sienne demande. */
function openOwnBook(context: MatinsContext, lesson: number): LessonSource {
  if (getLessonNocturn(lesson) !== 1) return takeBook(openOfficeBook(context), 'matins.lessons-of-office');
  const { lessons, ruleId } = openFirstNocturnBook(context, lesson);
  return takeBook(lessons, ruleId);
}

/**
 * D'où vient une leçon. Aucune règle de source n'est notée ici : la leçon dite peut être une autre, celle du mois ou la
 * leçon abrégée du saint (`noteLessonSource`).
 * @param context Contexte de l'heure.
 * @param lesson Rang dans l'ancien ordre à neuf leçons (`selectLessonPlace`).
 */
export function findLessonSource(context: MatinsContext, lesson: number): LessonSource {
  const section = `Lectio${lesson}`;
  const own = openOwnBook(context, lesson);
  if (isSaid(own.lessons(section))) return own;
  const other = findOtherSource(context, lesson, own.lessons);
  if (isSaid(other.lessons(section))) return other;
  const common = openCommonBook(context);
  const isFound = isSaid(common.lessons(section));
  return { ...takeCommonBook(common), rest: other.rest, ...(isFound ? {} : { ruleId: null }) };
}

/**
 * Note d'où vient la leçon lue. À un seul nocturne, les anciens IIe et IIIe n'existent pas : la phrase nomme la 3e leçon.
 * @param context Contexte de l'heure.
 * @param lesson Rang dans l'ancien ordre à neuf leçons.
 * @param source Source de cette leçon.
 */
export function noteLessonSource(
  context: MatinsContext,
  lesson: number,
  { ruleId, commonFile: file }: LessonSource,
): void {
  if (ruleId === null) return;
  const nocturn = getLessonNocturn(lesson);
  const source: ExplanationParameters =
    file === null ? {} : { source: describeProperPlace({ origin: 'common', file }) };
  if (nocturn === 1 || hasThreeNocturns(context)) {
    noteMatinsRule(context, ruleId, { nocturn: 'I'.repeat(nocturn), ...source });
    return;
  }
  const isOfCommon = ruleId === 'matins.lessons-of-common';
  const thirdLesson = isOfCommon ? 'matins.third-lesson-of-common' : 'matins.third-lesson-of-office';
  noteMatinsRule(context, thirdLesson, source);
}
