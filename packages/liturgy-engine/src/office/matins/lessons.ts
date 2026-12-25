// Leçons de Matines, d'après horas/specmatins.pl (`lectio` l. 1310-1398 ; `format_lectio` l. 1405-1465) de Divinum
// Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Leçons de Matines, leurs répons et le *Te Deum* (lot L13 ; `docs/office.md`, sections 5.5 et 5.6). Le script de l'heure
 * garde l'appel de chaque leçon, comme DO (« &lectio(1) ») ; l'heure composée dit à sa place les paragraphes rendus ici.
 *
 * DO met une majuscule au premier mot de chaque verset numéroté d'une leçon : c'est de l'affichage, le texte rendu reste
 * celui de la base.
 */
import type { HourScriptBlock, HourScriptCall, HourScriptItem } from '../hour-provider.ts';
import { readLabel } from '../hour-script-section.ts';
import type { HourAbsence } from '../office-types.ts';
import { insertOfficeName } from '../texts/office-name.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { readResponsory } from './lesson-responsory.ts';
import { readLesson } from './lesson-text.ts';
import { noteMatinsRule, type MatinsContext } from './matins-context.ts';
import { getLastLesson, isTeDeumSaid } from './te-deum.ts';

/** « Tu autem, Dómine, miserére nobis », à la fin de chaque leçon. */
const LESSON_ENDING = '$Tu autem';

/** Une leçon, et ce qui la suit. */
export type MatinsLesson = {
  /** Rang : de 1 à 3, ou de 1 à 9. */
  readonly number: number;
  /** Texte de la base et l'appel de « Tu autem » ; « N. » n'est pas encore remplacé. */
  readonly lesson: OfficeText | HourAbsence;
  /** Suite d'une leçon réunie que la base n'a pas : « Tu autem » vient alors après elle, et non dans `lesson`. */
  readonly missing: HourAbsence | null;
  /** `null` : le *Te Deum* le remplace. */
  readonly responsory: OfficeText | HourAbsence | null;
  /** *Te Deum* après cette leçon : la dernière seule en a un. */
  readonly hasTeDeum: boolean;
};

/** Vrai si une leçon finit par « Tu autem » : partout, sauf au triduum et aux défunts (CR n. 216, à vérifier). */
const hasEnding = ({ rules }: MatinsContext): boolean => !rules.office.matins.hasNoBlessings;

/** Leçon finie par « Tu autem ». */
function addEnding(context: MatinsContext, lesson: OfficeText | HourAbsence): OfficeText | HourAbsence {
  if ('kind' in lesson || !hasEnding(context)) return lesson;
  return { ...lesson, text: lesson.text.replace(/~?\s*$/, () => `\n${LESSON_ENDING}`) };
}

/**
 * Une leçon de Matines, avec son répons ou le *Te Deum*.
 * @param context Contexte de l'heure.
 * @param lesson Rang de la leçon : de 1 à 3, ou de 1 à 9.
 */
export function computeMatinsLesson(context: MatinsContext, lesson: number): MatinsLesson {
  const { lesson: found, missing, source } = readLesson(context, lesson);
  const isLast = lesson === getLastLesson(context);
  const hasTeDeum = isLast && isTeDeumSaid(context);
  if (isLast) noteMatinsRule(context, hasTeDeum ? 'matins.te-deum' : 'matins.te-deum-omitted');
  return {
    number: lesson,
    lesson: missing === null ? addEnding(context, found) : found,
    missing,
    responsory: hasTeDeum ? null : readResponsory(context, lesson, source),
    hasTeDeum,
  };
}

/** Texte à dire, le nom du saint mis à la place de « N. ». */
function createItem({ texts }: MatinsContext, found: OfficeText | HourAbsence): HourScriptItem {
  if ('kind' in found) return found;
  const { text, sources } = insertOfficeName(texts, found);
  return { kind: 'script', text, parentheses: 'said', sources };
}

/** Leçon à dire ; après elle, la suite qui manque et « Tu autem ». */
function listLessonItems(
  context: MatinsContext,
  { lesson, missing }: MatinsLesson,
): readonly HourScriptItem[] {
  const item = createItem(context, lesson);
  if (missing === null) return [item];
  const ending: HourScriptItem = { kind: 'script', text: LESSON_ENDING, sources: [] };
  return hasEnding(context) ? [item, missing, ending] : [item, missing];
}

/**
 * Leçon d'un nocturne, avec son répons ou le *Te Deum* : un paragraphe chacun.
 * @param context Contexte de l'heure.
 * @param lesson Rang de la leçon : de 1 à 3, ou de 1 à 9.
 */
export function buildLessonCall(context: MatinsContext, lesson: number): HourScriptCall {
  const found = computeMatinsLesson(context, lesson);
  const blocks: HourScriptBlock[] = [
    { title: `${readLabel(context.texts, 'Lectio')} ${lesson}`, items: listLessonItems(context, found) },
  ];
  if (found.responsory !== null) {
    blocks.push({ title: null, items: [createItem(context, found.responsory)] });
  }
  if (found.hasTeDeum) {
    const hymn: HourScriptItem = { kind: 'script', text: '&teDeum', sources: [] };
    blocks.push({ title: readLabel(context.texts, 'Te Deum'), items: [hymn] });
  }
  return { kind: 'call', token: `&lectio(${lesson})`, blocks };
}
