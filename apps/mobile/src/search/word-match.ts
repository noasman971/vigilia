/**
 * Mots cherchés et mots d'un texte, sans accents ni capitales : une seule règle pour la Bible et pour les livres. Un début de mot
 * suffit, et tous les mots doivent y être. Pur.
 */
import type { Bible } from '../library/library-types.ts';

type Language = Bible['language'];

/** Une seule lettre répondrait par presque toute la Bible. */
const MINIMUM_LETTERS = 2;
/** Un paragraphe collé par mégarde ne fait pas une recherche sans fin. */
const MAXIMUM_WORDS = 12;

/** Accents du français et du latin, détachés de leur lettre. Les ôter un à un va plus vite que par un motif. */
const COMMON_ACCENTS = ['\u0301', '\u0300', '\u0302', '\u0327', '\u0308'] as const;
/** Ceux du grec, et les plus rares. */
const OTHER_ACCENTS = /[\u0300-\u036f]/g;
/** Autres alphabets : eux seuls peuvent avoir d'autres signes combinants. */
const OTHER_SCRIPTS = /[\u0483-\u1dff\u20d0-\u20ff\u2c00-\uffff]/;
/** Guillemets, tirets, points de suspension, espaces insécables. L'apostrophe courbe, la plus fréquente, se prend à part. */
const SIGNS = /[\u00a0\u00ab\u00bb\u2010-\u203a]/g;

/**
 * Texte sans accents ni capitales, « j » en « i ». « œ » y vaut « oe » : le repli de la messe (`search/fold.ts`), qui en
 * fait « e », prendrait « Noé » pour « ne ». En latin, la Vulgate écrit « cæli » et la messe « cœli » : « ae » et « oe » n'y
 * font qu'un signe.
 *
 * Un signe de ponctuation courbe devient une espace : il sépare les mots comme elle, et le texte n'a plus que des lettres simples.
 * Il tient alors dans deux fois moins de mémoire, et un motif qui cherche un signe rare s'arrête aussitôt.
 */
export function foldText(text: string, language: Language): string {
  let folded = text.normalize('NFD').toLowerCase();
  for (const accent of COMMON_ACCENTS) folded = folded.replaceAll(accent, '');
  folded = folded.replaceAll('æ', 'ae').replaceAll('œ', 'oe').replaceAll('j', 'i').replaceAll('’', ' ');
  folded = folded.replace(SIGNS, ' ').replace(OTHER_ACCENTS, '');
  // Chercher tous les signes combinants d'Unicode prendrait dix fois plus de temps que tout le reste.
  if (OTHER_SCRIPTS.test(folded)) folded = folded.replace(/\p{M}/gu, '');
  return language === 'la' ? folded.replace(/[ao]e/g, 'æ') : folded;
}

export const listWords = (text: string, language: Language): readonly string[] =>
  foldText(text, language)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');

/** Mots cherchés, repliés ; aucun s'il n'y a pas assez de lettres. */
export function readSearchedWords(typed: string, language: Language): readonly string[] {
  const words = listWords(typed, language).slice(0, MAXIMUM_WORDS);
  // « ae » s'est tapé en deux lettres, même si le latin n'en fait qu'un signe.
  return words.join('').replaceAll('æ', 'ae').length < MINIMUM_LETTERS ? [] : words;
}

/**
 * Débuts d'un mot du texte auxquels un mot cherché répond. En latin, « mensa » commence aussi « mensæ » : taper la lettre
 * suivante ne doit jamais faire paraître un verset nouveau.
 */
export const listBeginnings = (word: string, language: Language): readonly string[] =>
  language === 'la' && /[ao]$/.test(word) ? [word, `${word.slice(0, -1)}æ`] : [word];

/** Vrai si chaque mot cherché commence un mot du texte. */
export function answers(text: string, words: readonly string[], language: Language): boolean {
  const folded = ` ${listWords(text, language).join(' ')}`;
  return words.every((word) =>
    listBeginnings(word, language).some((beginning) => folded.includes(` ${beginning}`)),
  );
}

/** Morceau d'un texte trouvé. */
export type MarkedWords = { readonly text: string; readonly isMatch: boolean };

/** Texte coupé aux mots qui répondent à la recherche. */
export function markWords(
  text: string,
  words: readonly string[],
  language: Language,
): readonly MarkedWords[] {
  const marked: { text: string; isMatch: boolean }[] = [];
  const beginnings = words.flatMap((word) => listBeginnings(word, language));
  for (const part of text.split(/([\p{L}\p{M}\p{N}]+)/u)) {
    if (part === '') continue;
    const folded = foldText(part, language);
    const isMatch = beginnings.some((beginning) => folded.startsWith(beginning));
    const last = marked.at(-1);
    if (last?.isMatch === isMatch) last.text += part;
    else marked.push({ text: part, isMatch });
  }
  return marked;
}
