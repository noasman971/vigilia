// Document « lectio » de fantaisie : 260 jours qu'aucun plan publié n'a, le dépôt est public. Il va à rebours, sans les
// psaumes : un chapitre de l'Ancien Testament, à partir du dernier, puis un du Nouveau, de l'Apocalypse à saint Matthieu.
import type { LectioPlan, Passage } from '../../src/companion/texts.ts';
import { WHOLE_BOOKS } from './whole-library.ts';

const NEW_SECTIONS: readonly string[] = ['gospels', 'acts-and-letters', 'revelation'];

const listBackwards = (wantsNew: boolean): readonly Passage[] =>
  WHOLE_BOOKS.filter(({ id, section }) => id !== 'ps' && NEW_SECTIONS.includes(section) === wantsNew)
    .flatMap(({ id, chapterCount }) =>
      Array.from({ length: chapterCount }, (_, index) => ({ book: id, first: index + 1, last: index + 1 })),
    )
    .reverse();

const oldChapters = listBackwards(false);
const DAYS: LectioPlan['days'] = listBackwards(true).map((newChapter, index) => ({
  passages: [oldChapters[index]!, newChapter],
  gravure: 'd7',
  minutes: 9,
}));

/** @param changes Jours à remplacer, par numéro, de 1 à 260. */
export function createLectioDocument(changes: Readonly<Record<number, unknown>> = {}) {
  const days: readonly unknown[] = DAYS.map((day, index) => changes[index + 1] ?? day);
  return { days, scenes: { 'ap|22': { gravure: 'd8', title: 'Scène inventée' } } };
}
