/**
 * Le verset qu'une homélie explique, imprimé en capitales au-dessus d'elle : « … DE LA MYRRHE, » ETC. (CHAP. II, 11, JUSQU’AU VERSET 16.) ». La parole se
 * met en tête de l'homélie, sa place dans l'Évangile sert de titre : le livre n'en donne pas d'autre. Pur.
 */
import { writeTitle, type TitleWords } from './capital-titles.ts';

export type GospelVerse = {
  readonly verse: string;
  /** « Ch. II, 11, jusqu’au verset 16 ». */
  readonly place: string;
};

/** Ce que quelqu'un dit, après deux points. */
const SPEECH = /(?<=: (?:« )?)\p{Ll}/gu;
/** « V. 1 » : l'abrégé de « verset », et non cinq. */
const VERSE_SIGN = /\bV(?=\. ?\d)/gu;

/** « I,17 », « XI. 25 », « 27. JUSQU’AU », « 18 ; JUSQU’AU » : une virgule et une espace. */
const PLACE_BREAK = /(?<=[\dIVXL])\s*[.,;]\s*(?=\d|JUSQU)/gu;

const writePlace = (printed: string): string =>
  printed
    .replace(/[()]|[\s.]+(?=\)?$)/gu, '')
    .replace(VERSE_SIGN, 'v')
    .replace(PLACE_BREAK, ', ')
    .replace(/\p{L}+/gu, (word) => (/^[IVXL]+$/u.test(word) ? word : word.toLowerCase()))
    .replaceAll('chap.', 'ch.')
    .replace(/jusqu’a(?= )/u, 'jusqu’à')
    .replace(/chap$/u, 'chapitre')
    .replace(/^c/u, 'C');

/** @throws La tête ne dit pas sa place : « (CHAP. … ) ». */
export function readGospelVerse(printed: string, words: TitleWords): GospelVerse {
  const at = printed.search(/\(CHAP\./u);
  if (at === -1) throw new Error(`« ${printed.slice(0, 40)} » : un verset sans sa place.`);
  const verse = writeTitle(printed.slice(0, at).trim(), { ...words, fixes: [], hasSentences: true });
  const spoken = verse.replace(SPEECH, (letter) => letter.toUpperCase());
  return {
    verse: words.fixes.reduce((text, [wrong, right]) => text.replaceAll(wrong, right), spoken),
    place: writePlace(printed.slice(at)),
  };
}
