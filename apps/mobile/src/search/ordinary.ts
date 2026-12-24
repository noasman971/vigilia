/**
 * Recherche dans l'ordinaire de la messe (« Unde et mémores », « Munda cor meum »).
 *
 * La base le garde en une seule section, pleine de conditions : l'index la saute. Ici, il est lu composé, tel
 * que quelques messes le disent (`listWitnessMasses`), et cherché en mémoire : 30 Ko par messe. Mêmes lettres
 * repliées, même lecture de la requête, mêmes extraits que l'index. Pur.
 */
import type { MassPartKey } from '@vigilia/liturgy-engine';
import { createLineExcerpt } from './excerpt.ts';
import { listWords, type SearchQuery } from './query.ts';
import type { ExcerptPiece, MassOccurrence, OrdinaryResult } from './types.ts';

/** Ligne telle que la page la montre, sans ses rubriques. `rank` : son rang dans la partie. */
export type OrdinaryLine = { readonly text: string; readonly rank: number };

/** Lignes qui se suivent dans une messe. Un propre ou une ligne vide de l'Ordo les sépare d'une autre prière. */
export type OrdinaryPrayer = {
  readonly part: MassPartKey;
  readonly occurrence: MassOccurrence;
  readonly lines: readonly OrdinaryLine[];
};

type IndexedWord = {
  readonly word: string;
  readonly lineIndex: number;
  /** Vrai si le mot ouvre sa ligne. */
  readonly isOpening: boolean;
};

/** Prière dont les mots sont lus. */
export type IndexedPrayer = OrdinaryPrayer & {
  readonly words: readonly IndexedWord[];
  /** Lettres seules : une virgule ou une fin de ligne ne fait pas un autre texte. */
  readonly letters: string;
};

/** Prières prêtes à chercher, chacune une seule fois, dans l'ordre des messes données. */
export type OrdinaryIndex = readonly IndexedPrayer[];

/** Prières trouvées. */
export type OrdinaryAnswers = {
  /** Les mots à la suite. D'abord les prières qui commencent par eux : on les nomme ainsi. */
  readonly inOrder: readonly OrdinaryResult[];
  /** Les mots dans le désordre, dans une même prière. */
  readonly scattered: readonly OrdinaryResult[];
  /** Vrai si l'une de ces prières dit déjà cet extrait d'un texte de l'index. */
  says(excerpt: readonly ExcerptPiece[]): boolean;
};

const readLetters = (text: string) => listWords(text).join('');
const readExcerptLetters = (excerpt: readonly ExcerptPiece[]) =>
  readLetters(excerpt.map(({ text }) => text).join(''));

/** Lit les mots d'une prière : le plus long de la préparation, à faire prière par prière. */
export function indexPrayer(prayer: OrdinaryPrayer): IndexedPrayer {
  const words = prayer.lines.flatMap(({ text }, lineIndex) =>
    listWords(text).map((word, place) => ({ word, lineIndex, isOpening: place === 0 })),
  );
  return { ...prayer, words, letters: words.map(({ word }) => word).join('') };
}

/**
 * Réunit les prières. La même, à la même partie d'une autre messe, ne compte qu'une fois.
 * @param prayers Prières de la première messe à montrer, puis des suivantes.
 */
export function createOrdinaryIndex(prayers: readonly IndexedPrayer[]): OrdinaryIndex {
  const kept = new Map<string, IndexedPrayer>();
  for (const prayer of prayers) {
    const key = `${prayer.part}|${prayer.letters}`;
    if (prayer.letters !== '' && !kept.has(key)) kept.set(key, prayer);
  }
  return [...kept.values()];
}

/** Place où les mots se suivent, même d'une ligne à l'autre ; celle qui ouvre une ligne d'abord. */
function findPhrase({ words }: IndexedPrayer, query: SearchQuery): IndexedWord | null {
  const lastPlace = query.words.length - 1;
  const phrases = words.filter((_first, index) =>
    query.words.every((typed, place) => {
      const word = words[index + place]?.word ?? '';
      return place === lastPlace ? word.startsWith(typed) : word === typed;
    }),
  );
  return phrases.find(({ isOpening }) => isOpening) ?? phrases[0] ?? null;
}

type Answer = {
  readonly result: OrdinaryResult;
  readonly excerptLetters: string;
  readonly prayer: IndexedPrayer;
  /** 0 : la prière commence par ces mots. 1 : ils s'y suivent. 2 : ils y sont. */
  readonly order: 0 | 1 | 2;
};

function answer(prayer: IndexedPrayer, id: number, query: SearchQuery): Answer | null {
  // Presque toutes les prières s'arrêtent ici.
  if (!query.words.every((typed) => prayer.letters.includes(typed))) return null;
  const phrase = findPhrase(prayer, query);
  const firstLine = phrase?.lineIndex ?? 0;
  const lines = prayer.lines.slice(firstLine);
  const found = createLineExcerpt(
    lines.map(({ text }) => text),
    query,
  );
  const line = found === null ? undefined : lines[found.lineIndex];
  if (found === null || line === undefined) return null;
  const { part, occurrence } = prayer;
  return {
    result: { id, kind: 'ordinary', part, rank: line.rank, excerpt: found.pieces, occurrence },
    excerptLetters: readExcerptLetters(found.pieces),
    prayer,
    order: phrase === null ? 2 : phrase.isOpening ? 0 : 1,
  };
}

/**
 * Vrai si deux réponses montrent le même texte : le même extrait (« Dóminus vobíscum » revient huit fois), ou
 * la même prière à deux messes, coupée à l'une par un propre (Communicantes de Noël).
 */
function isSameText(first: Answer, second: Answer): boolean {
  const [one, other] = [first.excerptLetters, second.excerptLetters];
  if (one === other) return true;
  const isSamePlace =
    first.result.part === second.result.part &&
    first.result.occurrence.date !== second.result.occurrence.date;
  return isSamePlace && (first.prayer.letters.includes(other) || second.prayer.letters.includes(one));
}

/** Cherche dans l'ordinaire. */
export function searchOrdinary(query: SearchQuery, index: OrdinaryIndex): OrdinaryAnswers {
  const answers = index
    .map((prayer, place) => answer(prayer, -1 - place, query))
    .filter((found) => found !== null)
    // Le tri est stable : à égalité, l'ordre des messes, puis celui de la messe.
    .sort((first, second) => first.order - second.order);
  const kept: Answer[] = [];
  for (const found of answers) if (!kept.some((other) => isSameText(other, found))) kept.push(found);
  const list = (isInOrder: boolean) =>
    kept.filter(({ order }) => order < 2 === isInOrder).map(({ result }) => result);
  return {
    inOrder: list(true),
    scattered: list(false),
    says(excerpt) {
      const letters = readExcerptLetters(excerpt);
      return kept.some(({ prayer }) => prayer.letters.includes(letters));
    },
  };
}
