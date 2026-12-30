/**
 * Un titre que le livre imprime tout en capitales, écrit comme une phrase : une capitale au début et aux noms propres. L'imprimeur ôte souvent l'accent
 * d'une capitale (« GRACE », « A », « OU ») : la recette dit où le remettre, car « a » et « ou » sont aussi des mots. Pur.
 */

export type TitleWords = {
  /** Noms propres, un mot chacun : « Dieu », « Écriture ». */
  readonly names: readonly string[];
  /** Ce que la règle écrit mal, et ce qu'il faut écrire : `['va a Rome', 'va à Rome']`. */
  readonly fixes: readonly (readonly [written: string, right: string])[];
};

/** Première lettre d'un titre, ou d'une parole citée. */
const FIRST_LETTER = /^(?:«\s*)?\p{L}/u;

export function writeTitle(title: string, { names, fixes }: TitleWords): string {
  const byWord = new Map(names.map((name) => [name.toLowerCase(), name]));
  const written = title
    .toLowerCase()
    .replace(/\p{L}+/gu, (word) => byWord.get(word) ?? word)
    .replace(FIRST_LETTER, (start) => start.toUpperCase());
  return fixes.reduce((text, [wrong, right]) => text.replaceAll(wrong, right), written);
}
