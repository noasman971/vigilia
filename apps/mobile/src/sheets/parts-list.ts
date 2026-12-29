/** Lignes de la feuille « Parties » : ce qu'on y voit, ce que le lecteur d'écran en dit. Pur. */
import type { TextSource } from '@vigilia/liturgy-engine';
import type { PartNature } from '../prayer-text/display-blocks.ts';
import type { ReadingMark } from '../reading/reading-types.ts';

/** Partie à lister. Une partie omise n'a pas de repère : on n'y va pas. */
export type ListedPart = {
  readonly id: string;
  readonly title: string;
  readonly nature: PartNature;
  readonly isOmitted: boolean;
};

/** Partie d'une page de prière : ce que la feuille des parties et celle de la source en montrent. */
export type ReadingPart = ListedPart & {
  /** Ce que la feuille des parties dit d'une partie omise (« pas aujourd'hui ») ; `null` si elle est dite. */
  readonly omittedWords: string | null;
  /** Textes lus, sans doublon, dans l'ordre ; vide si la partie est omise. */
  readonly sources: readonly TextSource[];
};

export type PartsRow = {
  /** Repère où mène la ligne, ou partie omise. */
  readonly id: string;
  readonly title: string;
  readonly titleLanguage: 'fr' | 'la';
  /** Vrai : un lieu nommé dans une partie longue (« Consécration »). */
  readonly isInsidePart: boolean;
  readonly isCurrent: boolean;
  readonly isOmitted: boolean;
  /** Mots à droite : « propre · ici » ; vide s'il n'y a rien à dire. */
  readonly words: string;
};

const WORD_SEPARATOR = ' · ';

const joinWords = (words: readonly (string | null)[]): string =>
  words.filter((word) => word !== null).join(WORD_SEPARATOR);

const CANON = 'canon';

/**
 * Mot d'une partie dite. À l'offertoire ou à la préface, le texte propre est celui qu'on cherche ; le Canon,
 * lui, reste celui de l'ordinaire, même avec un Communicantes propre.
 */
function describeNature({ id, nature }: ListedPart): string | null {
  if (nature === 'ordinary') return null;
  return nature === 'mixed' && id === CANON ? 'propre en partie' : 'propre';
}

/**
 * Lignes de la feuille, dans l'ordre de la page.
 * @param currentMarkId Repère de la ligne lue. Dans une partie longue, seul le lieu est marqué.
 * @param omittedWords Ce qui se dit d'une partie omise : « pas aujourd'hui ».
 */
export function listPartsRows(
  parts: readonly ListedPart[],
  marks: readonly ReadingMark[],
  currentMarkId: string | null,
  omittedWords: string,
): readonly PartsRow[] {
  return parts.flatMap((listed) => {
    const { id, title, isOmitted } = listed;
    const isCurrent = id === currentMarkId;
    const natureWord = isOmitted ? omittedWords : describeNature(listed);
    const words = joinWords([natureWord, isCurrent ? 'ici' : null]);
    const part: PartsRow = {
      ...{ id, title, titleLanguage: 'fr', isInsidePart: false, isCurrent, isOmitted, words },
    };
    const places = marks.filter(({ parentId }) => parentId === id);
    return [part, ...places.map((mark) => createPlaceRow(mark, mark.id === currentMarkId))];
  });
}

const createPlaceRow = ({ id, title, titleLanguage }: ReadingMark, isCurrent: boolean): PartsRow => ({
  ...{ id, title, titleLanguage, isInsidePart: true, isCurrent, isOmitted: false },
  words: isCurrent ? 'ici' : '',
});
