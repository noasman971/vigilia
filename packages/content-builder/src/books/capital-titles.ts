/**
 * Un titre que le livre imprime tout en capitales, écrit comme une phrase : une capitale au début et aux noms propres. L'imprimeur ôte souvent l'accent
 * d'une capitale (« GRACE », « A », « OU ») : la recette dit où le remettre, car « a » et « ou » sont aussi des mots. Pur.
 */

export type TitleWords = {
  /** Noms propres, un mot chacun : « Dieu », « Écriture ». */
  readonly names: readonly string[];
  /** Ce que la règle écrit mal, et ce qu'il faut écrire : `['va a Rome', 'va à Rome']`. */
  readonly fixes: readonly (readonly [written: string, right: string])[];
  /** Un titre peut avoir plusieurs phrases : chacune s'ouvre par une capitale. */
  readonly hasSentences?: boolean;
};

/** Première lettre d'un titre, ou d'une parole citée. */
const FIRST_LETTER = /^(?:«\s*)?\p{L}/u;
const SENTENCE_LETTERS = /(?:^(?:«\s*)?|[.?!]\s(?:—\s)?)\p{L}/gu;

export function writeTitle(title: string, { names, fixes, hasSentences = false }: TitleWords): string {
  const byWord = new Map(names.map((name) => [name.toLowerCase(), name]));
  const written = title
    .toLowerCase()
    .replace(/\p{L}+/gu, (word) => byWord.get(word) ?? word)
    .replace(hasSentences ? SENTENCE_LETTERS : FIRST_LETTER, (start) => start.toUpperCase());
  return fixes.reduce((text, [wrong, right]) => text.replaceAll(wrong, right), written);
}
