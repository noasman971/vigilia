/** Mots d'un livre : les comparer sans leur mise en page, et recoller ceux que la page imprimée coupe. Pur. */
import { CUT } from './wikisource-html.ts';

/** Les mots seuls : ni majuscules, ni accents, que l'imprimeur omet sur une majuscule, ni ponctuation. */
export const foldWords = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/gu, 'oe')
    .replace(/æ/gu, 'ae')
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim();

const CUT_WORD = new RegExp(`(\\p{L}+)${CUT}(\\p{L}+)`, 'gu');

/**
 * Recolle les mots coupés.
 * @param cutWords Ces mots, entiers : seul le livre sait si le trait est du mot ou de la coupure.
 * @throws La liste n'en nomme pas un.
 */
export const joinCutWords = (id: string, text: string, cutWords: readonly string[]): string =>
  text.replace(CUT_WORD, (_, start: string, end: string) => {
    const word = [start + end, `${start}-${end}`].find((whole) => cutWords.includes(whole));
    if (word !== undefined) return word;
    throw new Error(`Chapitre ${id} : mot coupé par la page, « ${start}- ${end} », absent du plan.`);
  });
