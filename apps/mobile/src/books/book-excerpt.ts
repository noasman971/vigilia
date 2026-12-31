/** Extrait d'un alinéa autour des mots cherchés : un alinéa des Pères peut remplir une page. Pur ; aucun mot ne change. */
import { foldText, markWords, type MarkedWords } from '../search/word-match.ts';

const LANGUAGE = 'fr';
/** Extrait, en caractères : trois ou quatre lignes d'un téléphone. */
const EXCERPT = { length: 190, before: 60 } as const;
const ELLIPSIS = '…';

type Place = { readonly start: number; readonly word: number };

/** Chaque endroit où un mot cherché commence un mot du texte. */
function listPlaces(text: string, words: readonly string[]): readonly Place[] {
  return [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].flatMap(({ 0: found, index }) => {
    const folded = foldText(found, LANGUAGE);
    return words.flatMap((word, rank) => (folded.startsWith(word) ? [{ start: index, word: rank }] : []));
  });
}

/** Où montrer le texte : le premier endroit d'où l'on voit le plus de mots cherchés ; 0 si aucun n'y est. */
export function findMatchPlace(text: string, words: readonly string[]): number {
  const places = listPlaces(text, words);
  const reach = EXCERPT.length - EXCERPT.before;
  let best = { start: 0, count: 0 };
  places.forEach(({ start }, index) => {
    const seen = new Set<number>();
    for (let next = index; next < places.length; next += 1) {
      const place = places[next];
      if (place === undefined || place.start > start + reach) break;
      seen.add(place.word);
    }
    if (seen.size > best.count) best = { start, count: seen.size };
  });
  return best.start;
}

/** Début d'un mot au plus près après cette place ; la place même si le texte n'a plus d'espace. */
function snapToWord(text: string, place: number): number {
  const space = text.indexOf(' ', place);
  return space === -1 ? place : space + 1;
}

/** Texte autour de cette place, coupé entre deux mots, les mots cherchés à part. « … » dit qu'il y a autre chose. */
export function cutExcerpt(text: string, start: number, words: readonly string[]): readonly MarkedWords[] {
  const from = start <= EXCERPT.before ? 0 : Math.min(snapToWord(text, start - EXCERPT.before), start);
  const wanted = from + EXCERPT.length;
  const cut = wanted >= text.length ? text.length : text.lastIndexOf(' ', wanted);
  const to = cut > start ? cut : text.length;
  const shown = markWords(text.slice(from, to), words, LANGUAGE);
  return [
    ...(from === 0 ? [] : [{ text: ELLIPSIS, isMatch: false }]),
    ...shown,
    ...(to === text.length ? [] : [{ text: ELLIPSIS, isMatch: false }]),
  ];
}
