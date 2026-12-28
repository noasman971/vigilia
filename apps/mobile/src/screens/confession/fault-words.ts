/** Mots de l'examen : la question cochée devient un aveu. Pur. */
import type { Fault, FaultMark } from '../../companion/diary.ts';
import type { Examination, Matter } from '../../companion/texts.ts';

export const MATTER_NAMES: Readonly<Record<Matter, string>> = {
  grave: 'Grave',
  light: 'Légère',
  depends: 'Selon le cas',
};

export type CheckedFault = FaultMark & {
  /** Place de sa question dans l'examen d'aujourd'hui, ou `null` : il ne l'a plus. */
  readonly place: string | null;
  readonly isGrave: boolean;
  /** « J'ai manqué la messe un dimanche ». */
  readonly text: string;
  readonly count: number;
};

/** « Ai-je menti ? » devient « J'ai menti ». */
export const confessQuestion = (question: string): string =>
  question
    .replace(/\s?\?$/u, '')
    .replace(/^Ai-je /, 'J’ai ')
    .replace(/^Suis-je /, 'Je suis ')
    .replace(/^Me suis-je /, 'Je me suis ');

export const writeQuestionId = (section: string, index: number): string => `${section}.${index}`;

/**
 * Coché sans que sa question soit gardée, et l'examen a changé depuis, ou manque. La faute reste : la liste la montre, pour
 * pouvoir la retirer.
 */
const UNKNOWN_QUESTION = 'Un point coché que l’examen n’a plus';

type AskedQuestion = { readonly place: string; readonly matter: Matter; readonly text: string };

const listQuestions = (examination: Examination | null): readonly AskedQuestion[] =>
  (examination?.parts ?? []).flatMap(({ sections }) =>
    sections.flatMap(({ id, questions }) =>
      questions.map((question, index) => ({ ...question, place: writeQuestionId(id, index) })),
    ),
  );

/**
 * Question d'une faute : à sa place si c'est encore elle, sinon où l'examen l'a mise. Jamais celle qui a pris sa place : la
 * personne lirait un péché qu'elle n'a pas coché. Sans texte gardé, la place seule répond.
 */
function findQuestion(
  questions: readonly AskedQuestion[],
  { id, question }: FaultMark,
): AskedQuestion | null {
  const there = questions.find(({ place }) => place === id) ?? null;
  if (question === undefined || there?.text === question) return there;
  return questions.find(({ text }) => text === question) ?? null;
}

/** Fautes cochées, dans l'ordre où elles l'ont été. Aucune ne se cache : l'app les compte, et les garde. */
export function listFaults(
  examination: Examination | null,
  faults: Readonly<Record<string, Fault>>,
): readonly CheckedFault[] {
  const questions = listQuestions(examination);
  return Object.entries(faults).map(([id, { count, text, question }]) => {
    if (text !== undefined) return { id, place: null, isGrave: false, text, count };
    const asked = findQuestion(questions, { id, question });
    const words = asked?.text ?? question;
    return {
      ...{ id, question, place: asked?.place ?? null, isGrave: asked?.matter === 'grave', count },
      text: words === undefined ? UNKNOWN_QUESTION : confessQuestion(words),
    };
  });
}

const LONGEST_LABEL = 80;

/** Début d'une faute ou d'une note, pour nommer le bouton qui la change : une note entière se lirait à chaque bouton. */
export const shortenWords = (text: string): string =>
  text.length <= LONGEST_LABEL ? text : `${text.slice(0, LONGEST_LABEL).replace(/\s\S*$/u, '')}…`;

const DAY_LENGTH = 86_400_000;
const MONTH_LENGTH = 30.4;

/** « hier », « il y a 12 jours », « il y a 3 mois ». */
export function describeSince(date: string, today: string): string {
  const days = Math.round((Date.parse(`${today}T00:00Z`) - Date.parse(`${date}T00:00Z`)) / DAY_LENGTH);
  if (days <= 0) return 'aujourd’hui';
  if (days === 1) return 'hier';
  return days < 60 ? `il y a ${days} jours` : `il y a ${Math.round(days / MONTH_LENGTH)} mois`;
}

export const countWords = (count: number, word: string): string => `${count} ${word}${count > 1 ? 's' : ''}`;
