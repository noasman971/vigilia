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
const UNFOLDED: Readonly<Record<string, string>> = { æ: 'ae', œ: 'oe', j: 'i' };

/**
 * Texte sans accents ni capitales, « j » en « i ». « œ » y vaut « oe » : le repli de la messe (`search/fold.ts`), qui en
 * fait « e », prendrait « Noé » pour « ne ». En latin, la Vulgate écrit « cæli » et la messe « cœli » : « ae » et « oe » n'y
 * font qu'un signe.
 */
export function foldText(text: string, language: Language): string {
  const folded = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[æœj]/g, (letter) => UNFOLDED[letter] ?? letter);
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
