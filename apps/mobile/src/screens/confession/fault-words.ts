/** Mots de l'examen : la question cochée devient un aveu. Pur. */
import type { Fault } from '../../companion/diary.ts';
import type { Examination, Matter } from '../../companion/texts.ts';

export const MATTER_NAMES: Readonly<Record<Matter, string>> = {
  grave: 'Grave',
  light: 'Légère',
  depends: 'Selon le cas',
};

export type CheckedFault = {
  readonly id: string;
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

/** Fautes cochées, dans l'ordre où elles l'ont été. Une question que l'examen n'a plus disparaît de la liste. */
export function listFaults(
  examination: Examination | null,
  faults: Readonly<Record<string, Fault>>,
): readonly CheckedFault[] {
  const questions = new Map(
    (examination?.parts ?? []).flatMap(({ sections }) =>
      sections.flatMap(({ id, questions: asked }) =>
        asked.map((question, index) => [writeQuestionId(id, index), question] as const),
      ),
    ),
  );
  return Object.entries(faults).flatMap(([id, { count, text }]) => {
    if (text !== undefined) return [{ id, isGrave: false, text, count }];
    const question = questions.get(id);
    return question === undefined
      ? []
      : [{ id, isGrave: question.matter === 'grave', text: confessQuestion(question.text), count }];
  });
}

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
