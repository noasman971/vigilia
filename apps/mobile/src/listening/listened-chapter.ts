/** Chapitre d'un livre, à faire lire. Pur. */
import type { BookLine } from '@vigilia/content-schema';
import type { ListenedText } from './player.ts';
import { findFirstUnit, hasBookUnits, listBookUnits } from './spoken-text.ts';

type ListenedChapter = {
  readonly book: string;
  readonly chapter: string;
  readonly lines: readonly BookLine[];
  /** Chapitre d'après ; `null` : le livre est fini. */
  readonly next: string | null;
  readonly open: (next: string) => void;
};

const nameChapter = (book: string, chapter: string): string => `livre/${book}/${chapter}`;

/** Ses phrases ne se cherchent qu'à la première écoute : dans un long chapitre, cela prend plus de temps que d'ouvrir la page. */
export function describeListenedChapter({ book, chapter, lines, next, open }: ListenedChapter): ListenedText {
  let units: ListenedText['units'] | null = null;
  return {
    id: nameChapter(book, chapter),
    language: 'fr',
    hasUnits: hasBookUnits(lines),
    get units() {
      return (units ??= listBookUnits(lines));
    },
    next: next === null ? null : { id: nameChapter(book, next), open: () => open(next) },
  };
}

/**
 * Première phrase à l'écran ; `null` : le début. Un écran appelle cette fonction sans lire `units` lui-même : le compilateur de
 * React le ferait à chaque rendu, et toutes les phrases se chercheraient dès l'ouverture.
 */
export const findListeningStart = (
  { units }: ListenedText,
  top: Parameters<typeof findFirstUnit>[1],
): string | null => findFirstUnit(units, top);
