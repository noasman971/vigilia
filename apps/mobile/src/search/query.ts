/** De ce que la personne tape à la requête de l'index. Pur : rien n'est gardé, rien n'est noté. */
import { normalizeForMatch } from './fold.ts';

/** Requête prête. Le dernier mot est peut-être incomplet. */
export type SearchQuery = {
  /** Mots repliés. */
  readonly words: readonly string[];
  /** Expression FTS5 : les mots à la suite, comme dans un début de prière. */
  readonly phrase: string;
  /** Expression FTS5 : les mots dans n'importe quel ordre. */
  readonly allWords: string;
};

/** Une seule lettre répondrait par presque toute la base. */
const MINIMUM_LETTERS = 2;
/** Un paragraphe collé par mégarde ne fait pas une requête sans fin. */
const MAXIMUM_WORDS = 12;

/** Référence biblique repliée : livre, chapitre, puis verset au plus (« luc 1 26 », « 1 cor 13 4 »). */
const SCRIPTURE_REFERENCE_PATTERN = /^((?:\d )?\p{L}{2,} \d+(?: \d+)?)(?: \d+)*$/u;

/** Mots d'un texte, repliés, dans l'ordre. L'index coupe aux mêmes endroits. */
export const listWords = (text: string): readonly string[] =>
  normalizeForMatch(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');

/** Mots entre guillemets, donc sans syntaxe ; « * » : le dernier peut être un début de mot. */
const quote = (parts: readonly string[]) => `${parts.map((part) => `"${part}"`).join(' ')} *`;

/**
 * Requête pour l'index, ou `null` s'il n'y a pas assez de lettres. Tous les mots doivent être dans le même
 * texte. Une référence biblique se cherche d'un seul tenant, sans son verset de fin : la base écrit
 * « Luc 1:26-38 ».
 * @param typed Texte tapé. Seuls les lettres et les chiffres passent : aucune syntaxe de FTS5.
 */
export function parseSearchQuery(typed: string): SearchQuery | null {
  const words = listWords(typed).slice(0, MAXIMUM_WORDS);
  if (words.join('').length < MINIMUM_LETTERS) return null;
  const reference = SCRIPTURE_REFERENCE_PATTERN.exec(words.join(' '))?.[1];
  if (reference === undefined) return { words, phrase: quote([words.join(' ')]), allWords: quote(words) };
  const phrase = quote([reference]);
  return { words: reference.split(' '), phrase, allWords: phrase };
}

/**
 * Mots de la requête auxquels répond un mot de la base : ceux qui lui sont égaux, et le dernier s'il le
 * commence. Un seul mot peut en satisfaire deux : « Sanctus » pendant qu'on tape « sanctus san ».
 * @param word Mot tel que dans la base.
 */
export function findMatchedWords(word: string, { words }: SearchQuery): readonly string[] {
  const normalized = normalizeForMatch(word);
  return words.filter((typed, index) =>
    index === words.length - 1 ? normalized.startsWith(typed) : normalized === typed,
  );
}
