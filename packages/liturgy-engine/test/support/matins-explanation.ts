// Contrôle de l'explication des leçons de Matines (lot L13) : une phrase vaut pour chaque leçon où sa règle est notée. Pour
// une leçon, l'explication dit une source et une seule, et c'est là que la leçon et son répons se lisent. Sert aux tests sans
// base (`showLessons`) et à ceux de l'oracle, sur les vrais textes (`tools/reference/test-oracle/office-matins.test.ts`).
import {
  createExplanationRecorder,
  listRecordedSteps,
  type ExplanationStep,
} from '../../src/explanation/explanation-step.ts';
import { getRuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import { computeMatinsLesson, type MatinsLesson } from '../../src/office/matins/lessons.ts';
import type { MatinsContext } from '../../src/office/matins/matins-context.ts';
import { hasThreeNocturns } from '../../src/office/matins/matins-type.ts';
import { isResponsoryGloriaOmitted } from '../../src/office/prayers/prayer-context.ts';

/** Livre d'où un texte se lit. */
type BookName = 'office' | 'common' | 'scripture' | 'christmas' | 'monday' | 'sunday-after-epiphany';

/** Source que dit la phrase d'une règle ; une seule vaut par leçon. */
const LESSON_BOOKS: Readonly<Record<string, BookName>> = {
  'matins.lessons-of-office': 'office',
  'matins.third-lesson-of-office': 'office',
  'matins.abridged-lesson': 'office',
  'matins.lesson-of-saint-paul': 'office',
  'matins.lessons-of-common': 'common',
  'matins.third-lesson-of-common': 'common',
  'matins.lesson-of-month': 'common',
  'matins.lessons-of-scripture': 'scripture',
  'matins.scripture-of-apostle': 'scripture',
  'matins.lessons-of-christmas': 'christmas',
};

/** Décisions dont l'option de DO prend la leçon ailleurs : leur règle dit seule la source. */
const DECISION_BOOKS: Readonly<Record<string, BookName>> = {
  'matins.epistle-beginning': 'monday',
  'matins.scripture-before-january-13': 'sunday-after-epiphany',
};

const RESPONSORY_BOOKS: Readonly<Record<string, readonly BookName[]>> = {
  'matins.responsories-of-office': ['office', 'common'],
  'matins.responsories-of-weekday': ['scripture'],
};
const WITH_LESSONS = 'matins.responsories-with-lessons';

/**
 * Phrase d'une étape, chaque paramètre à sa place ; celui qui manque reste entre accolades.
 * @param step Étape notée.
 */
export const renderPhrase = ({ ruleId, parameters }: ExplanationStep): string =>
  getRuleCatalogueEntry(ruleId).summary.replace(/\{(\w+)\}/gu, (placeholder, name: string) =>
    String(parameters[name] ?? placeholder),
  );

/** Livres qui contiennent un fichier : l'office d'une férie est aussi l'Écriture du jour. */
function listBooks({ office, texts }: MatinsContext, file: string): readonly BookName[] {
  const { winner, scripture, day } = texts;
  const isOpenedAs = (opened: typeof scripture) => file === opened?.file || file === opened?.overlay;
  const isOfTimeFollowed = day.commune?.file === file && file.startsWith('Tempora/');
  // Le 25 janvier, l'autre option lit l'office d'avant 1960 : `Sancti/01-25` pour `Sancti/01-25r`.
  const isFormer = file.startsWith('Sancti/') && `${file}r` === winner.file;
  const books: readonly (readonly [BookName, boolean])[] = [
    ['office', isOpenedAs(winner) || isOfTimeFollowed || isFormer],
    ['common', file.startsWith('Commune/') || file === day.commune?.file],
    ['scripture', isOpenedAs(scripture)],
    ['christmas', file === 'Sancti/12-25' || /^Tempora\/Nat\d\d$/u.test(file)],
    ['monday', file === `Tempora/${office.week}-1`],
    ['sunday-after-epiphany', file === 'Tempora/Epi1-0a'],
  ];
  return books.filter(([, isIn]) => isIn).map(([name]) => name);
}

/** Le même contexte, avec un carnet vide. */
function startAgain(context: MatinsContext): MatinsContext {
  const { texts } = context;
  const decisions = { ...texts.reader.decisions, recorder: createExplanationRecorder() };
  return { ...context, texts: { ...texts, reader: { ...texts.reader, decisions } } };
}

/** Livres que l'explication dit pour la leçon. */
const listStatedBooks = (steps: readonly ExplanationStep[]): readonly BookName[] =>
  steps.flatMap(
    ({ ruleId, decision }) =>
      LESSON_BOOKS[ruleId] ?? (decision?.option === 'do' ? DECISION_BOOKS[ruleId] : undefined) ?? [],
  );

/** Fichier où un texte se lit d'abord, ou `null` s'il manque. */
const findFile = (found: MatinsLesson['responsory']): string | null =>
  found === null || 'kind' in found ? null : found.sources[0]!.file;

function listLessonProblems(
  context: MatinsContext,
  { lesson }: MatinsLesson,
  steps: readonly ExplanationStep[],
): readonly string[] {
  const stated = listStatedBooks(steps);
  const file = findFile(lesson);
  if (file === null) return stated.length === 0 ? [] : [`leçon absente, dite de : ${stated.join(', ')}`];
  const isTrue = stated.length === 1 && listBooks(context, file).includes(stated[0]!);
  return isTrue ? [] : [`leçon lue dans ${file}, dite de : ${stated.join(', ') || 'rien'}`];
}

function listResponsoryProblems(
  context: MatinsContext,
  { lesson, responsory }: MatinsLesson,
  steps: readonly ExplanationStep[],
): readonly string[] {
  const rules = steps
    .map(({ ruleId }) => ruleId)
    .filter((id) => id === WITH_LESSONS || id in RESPONSORY_BOOKS);
  const file = findFile(responsory);
  if (file === null) return rules.length === 0 ? [] : [`répons absent, dit par : ${rules.join(', ')}`];
  const lessonFile = findFile(lesson);
  const expected = RESPONSORY_BOOKS[rules[0]!] ?? (lessonFile === null ? [] : listBooks(context, lessonFile));
  const isTrue = rules.length === 1 && listBooks(context, file).some((book) => expected.includes(book));
  return isTrue ? [] : [`répons lu dans ${file}, dit par : ${rules.join(', ') || 'rien'}`];
}

/**
 * Phrases d'une leçon qui ne disent pas ce que la leçon est ; vide si tout est juste.
 * @param context Contexte de l'heure ; son carnet n'est pas lu, et rien n'y est noté.
 * @param lesson Rang de la leçon : de 1 à 3, ou de 1 à 9.
 */
export function listExplanationProblems(context: MatinsContext, lesson: number): readonly string[] {
  const own = startAgain(context);
  const found = computeMatinsLesson(own, lesson);
  const steps = listRecordedSteps(own.texts.reader.decisions.recorder);
  const phrases = steps.map(renderPhrase);
  const isGloriaStated = steps.some(({ ruleId }) => ruleId === 'matins.responsory-gloria');
  const problems = [
    ...phrases.filter((phrase) => /\{\w+\}/u.test(phrase)).map((phrase) => `paramètre absent : ${phrase}`),
    ...(hasThreeNocturns(context) ? [] : phrases.filter((phrase) => /du nocturne II/u.test(phrase))),
    ...(isGloriaStated && isResponsoryGloriaOmitted(context.office) ? ['« Glória Patri » dit et omis'] : []),
    ...listLessonProblems(context, found, steps),
    ...listResponsoryProblems(context, found, steps),
  ];
  return problems.map((problem) => `leçon ${lesson} : ${problem}`);
}
