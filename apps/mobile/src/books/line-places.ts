/**
 * Où en est la lecture d'un chapitre : la ligne en haut de l'écran, et la part déjà passée. Sert à rouvrir le chapitre au même
 * endroit, et à y rester quand la taille du texte change. Pur : la page dit ses mesures.
 */
import type { BookPlace } from '../preferences/book-place.ts';

export type LineInChapter = Pick<BookPlace, 'line' | 'part'>;

type Measure = { readonly y: number; readonly height: number };

/** Page qui défile. */
type ScrollingPage = { scrollTo(options: { readonly y: number; readonly animated: boolean }): void };

export type LinePlaces = {
  /** La page, ou `null` quand elle s'en va. */
  attach(page: ScrollingPage | null): void;
  /** Haut du texte, dans la page. */
  placeList(top: number): void;
  /** Une ligne, dans le texte. */
  placeLine(line: number, measure: Measure): void;
  noteScroll(offset: number): void;
  /** Place lue ; `null` tant que la page n'a pas rejoint la place demandée. */
  readTop(): LineInChapter | null;
};

const START: LineInChapter = { line: 0, part: 0 };
/** Un défilement plus court ne se voit pas. */
const LEAST_MOVE = 1;

/** @param target Place où ouvrir le chapitre ; `null` : au début, sous son titre. */
export function createLinePlaces(target: LineInChapter | null): LinePlaces {
  const measures: Measure[] = [];
  let page: ScrollingPage | null = null;
  let listTop: number | null = null;
  let offset = 0;
  let held = target ?? START;
  let isThere = false;

  /** Défilement qui met la place tenue en haut ; `null` : pas encore mesurée. */
  const findOffset = (): number | null => {
    if (listTop === null) return null;
    // Au début, le titre du chapitre reste à l'écran.
    if (held.line === 0 && held.part === 0) return 0;
    const measure = measures[held.line];
    return measure === undefined ? null : listTop + measure.y + held.part * measure.height;
  };
  const goBack = () => {
    const y = findOffset();
    if (y === null) return;
    if (Math.abs(y - offset) >= LEAST_MOVE) {
      if (page === null) return;
      page.scrollTo({ y, animated: false });
      offset = y;
    }
    isThere = true;
  };
  const readLine = (): LineInChapter => {
    const inside = offset - (listTop ?? 0);
    if (inside <= 0) return START;
    const line = measures.findIndex((measure) => measure.y + measure.height > inside);
    const measure = measures[line];
    if (measure === undefined) return { line: Math.max(0, measures.length - 1), part: 1 };
    return { line, part: Math.max(0, (inside - measure.y) / measure.height) };
  };
  return {
    attach(next) {
      page = next;
      goBack();
    },
    placeList(top) {
      listTop = top;
      goBack();
    },
    placeLine(line, measure) {
      measures[line] = measure;
      goBack();
    },
    noteScroll(next) {
      if (!isThere) return;
      offset = next;
      held = readLine();
    },
    readTop: () => (isThere ? held : null),
  };
}
