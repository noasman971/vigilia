/** Icônes de commentaire d'un chapitre : le verset que chacune suit, les versets qu'elle ouvre, ses mots. Pur. */
import type { Commentator } from '../../companion/diary.ts';
import type { CommentaryChapter, CommentaryNote } from '../../companion/texts.ts';
import { capitalize } from '../../ui/liturgical-words.ts';
import { COMMENTATOR_WORDS, isContinuous, listCommentedVerses } from './commentators.ts';
import type { ReadVerse } from './shelf.ts';

export type CommentMark = {
  /** Versets expliqués ensemble. */
  readonly first: number;
  readonly last: number;
  /** Citations des Pères ; 0 : l'icône reste sans nombre. */
  readonly count: number;
};

/** Citations d'un Père nommé : une carte chacune. Les autres alinéas sont les mots de l'Évangile, ou la suite d'un texte. */
export const countCitations = (notes: readonly CommentaryNote[]): number =>
  notes.filter(([author]) => author !== '').length;

/**
 * Icônes d'un chapitre, par le verset qu'elles suivent : le dernier du passage expliqué. L'icône la plus proche après un
 * verset est donc toujours la sienne.
 */
export function listMarks(
  chapter: CommentaryChapter | null,
  commentator: Commentator,
  verses: readonly ReadVerse[],
): ReadonlyMap<number, CommentMark> {
  const marks = new Map<number, CommentMark>();
  const numbers = listCommentedVerses(chapter);
  numbers.forEach((first, index) => {
    const following = numbers[index + 1] ?? (verses.at(-1)?.number ?? first) + 1;
    const last = isContinuous(commentator) ? Math.max(first, following - 1) : first;
    // Un verset que cette Bible n'a pas : le dernier avant lui, s'il est du passage.
    const at = verses.findLast(({ number }) => number >= first && number <= last);
    const count = commentator === 'peres' ? countCitations(chapter?.[first] ?? []) : 0;
    if (at !== undefined) marks.set(at.number, { first, last, count });
  });
  return marks;
}

type Range = Pick<CommentMark, 'first' | 'last'>;

/** « verset 4 », « versets 1 à 3 ». */
const nameRange = ({ first, last }: Range): string =>
  first === last ? `verset ${first}` : `versets ${first} à ${last}`;

const nameCount = (count: number): string => (count === 1 ? 'une citation' : `${count} citations`);

/** Icône, pour le lecteur d'écran : « Versets 1 à 3 : 28 citations des Pères ». */
export const describeMark = (mark: CommentMark): string =>
  mark.count === 0
    ? `Commentaire ${mark.first === mark.last ? 'du' : 'des'} ${nameRange(mark)}`
    : `${capitalize(nameRange(mark))} : ${nameCount(mark.count)} des Pères`;

/** En tête de la feuille : « La Chaîne d'or commente ensemble les versets 1 à 3 : 28 citations. » */
export function describePassage(commentator: Commentator, range: Range, count: number): string {
  const { subject, isPlural = false } = COMMENTATOR_WORDS[commentator];
  const verb = isPlural ? 'commentent' : 'commente';
  const passage = range.first === range.last ? `le ${nameRange(range)}` : `ensemble les ${nameRange(range)}`;
  return `${subject} ${verb} ${passage}${count === 0 ? '' : ` : ${nameCount(count)}`}.`;
}

/** « L'abbé Fillion suit d'autres numéros de versets dans ce chapitre. » */
export function describeOtherNumbers(commentator: Commentator): string {
  const { subject, isPlural = false } = COMMENTATOR_WORDS[commentator];
  return `${subject} ${isPlural ? 'suivent' : 'suit'} d’autres numéros de versets dans ce chapitre.`;
}

/** « Bourassé et Janvier ne disent rien sur ce verset. » */
export function describeSilence(commentator: Commentator): string {
  const { subject, isPlural = false } = COMMENTATOR_WORDS[commentator];
  return `${subject} ne ${isPlural ? 'disent' : 'dit'} rien sur ce verset.`;
}
