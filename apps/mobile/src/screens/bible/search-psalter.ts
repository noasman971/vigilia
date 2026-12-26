/** Recherche dans les psaumes : un numéro, ou des mots latins, sans accents. Module pur ; rien n'est gardé. */
import type { TextLookup } from '@vigilia/content-reader';
import { normalizeForMatch } from '../../search/fold.ts';
import { listWords } from '../../search/query.ts';
import { PSALM_COUNT, readPsalmLines } from './psalter.ts';

/** Verset trouvé. */
export type VerseHit = { readonly psalm: number; readonly line: number };

/** Mots repliés de chaque verset, entre deux espaces : un mot cherché y commence toujours après une espace. */
export type PsalterIndex = readonly (VerseHit & { readonly words: string })[];

/** Une seule lettre répondrait par presque tout le psautier. */
const MINIMUM_LETTERS = 2;

const indexes = new WeakMap<TextLookup, PsalterIndex>();

/** Lit les 150 psaumes une fois par base ouverte. */
export function indexPsalter(texts: TextLookup): PsalterIndex {
  const kept = indexes.get(texts);
  if (kept !== undefined) return kept;
  const index = Array.from({ length: PSALM_COUNT }, (_, rank) => rank + 1).flatMap((psalm) =>
    readPsalmLines(texts, psalm).flatMap((source, line) =>
      // Les numéros, « 109:1a » et « (8) », ne se cherchent pas comme des mots.
      /^\d+:\d/.test(source)
        ? [{ psalm, line, words: ` ${listWords(source.replace(/\d+[a-z]?/g, ' ')).join(' ')}` }]
        : [],
    ),
  );
  indexes.set(texts, index);
  return index;
}

const REQUEST_PATTERN = /^(?:(?:psaumes?|psalmus|psalm|ps)\.?\s*)?(\d{1,3})(?:[\s,.:]+(\d{1,3}))?$/;

/** « 50 », « psaume 50, 3 », « Ps. 50:3 » ; `null` si ce n'est pas un numéro de psaume. */
export function parsePsalmRequest(
  typed: string,
): { readonly psalm: number; readonly verse: number | null } | null {
  const match = REQUEST_PATTERN.exec(typed.trim().toLowerCase());
  if (match === null) return null;
  const psalm = Number(match[1]);
  const verse = match[2] === undefined ? null : Number(match[2]);
  return psalm >= 1 && psalm <= PSALM_COUNT ? { psalm, verse } : null;
}

/** Mots cherchés, repliés ; aucun s'il n'y a pas assez de lettres. */
export function readSearchedWords(typed: string): readonly string[] {
  const words = listWords(typed);
  return words.join('').length < MINIMUM_LETTERS ? [] : words;
}

/** Versets où chaque mot cherché commence un mot, dans l'ordre du psautier. */
export const searchPsalter = (index: PsalterIndex, words: readonly string[]): readonly VerseHit[] =>
  words.length === 0 ? [] : index.filter((verse) => words.every((word) => verse.words.includes(` ${word}`)));

/** Texte coupé en mots, chacun marqué s'il répond à la recherche. */
export function markWords(text: string, words: readonly string[]) {
  return text.split(/(?<=\s)/u).map((word) => {
    const folded = normalizeForMatch(word).replace(/^[^\p{L}]+/u, '');
    return { text: word, isMatch: words.some((searched) => folded.startsWith(searched)) };
  });
}
