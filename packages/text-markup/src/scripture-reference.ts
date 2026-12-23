/** Reconnaît une référence biblique : « Isa 9:6 », « 1 Cor 3:19; 3:20 », « Malach 3:1; 1 Par 29:12 ». */

const BOOK = /^\p{Lu}\p{L}+[.,:]?$/u;
const NUMBERS = /^\d[\d:;,.\-–]*$/;
/** « Ps:79:2-3 » : livre et numéros sans espace. */
const BOOK_WITH_NUMBERS = /^\p{Lu}\p{L}+:\d[\d:;,.\-–]*$/u;
const LINK = /^(?:et|ac|&|;)$/;
/** « 1 Cor » : le chiffre fait partie du nom du livre. */
const BOOK_ORDINAL = /^\d\.?$/;

/**
 * Vrai si le texte est une référence biblique, et rien d'autre.
 *
 * Mot par mot, pas en une seule expression régulière : la première version, à répétitions imbriquées,
 * bloquait plusieurs minutes sur une longue suite de références.
 */
export function isScriptureReference(source: string): boolean {
  const words = source.replace(/^Antiphona /, '').split(/\s+/);
  let expected: 'book' | 'numbers' | 'anything' = 'book';
  for (const [index, word] of words.entries()) {
    if (BOOK_WITH_NUMBERS.test(word)) expected = 'anything';
    else if (BOOK.test(word) && expected !== 'numbers') expected = 'numbers';
    else if (NUMBERS.test(word) && expected !== 'book') expected = 'anything';
    else if (index === 0 && BOOK_ORDINAL.test(word)) continue;
    else if (LINK.test(word) && expected === 'anything') continue;
    else return false;
  }
  // « anything » ne vient qu'après des numéros : un livre seul n'est pas une référence.
  return expected === 'anything';
}
