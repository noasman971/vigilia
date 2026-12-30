/**
 * Contrôle de la lectio du jour, sur la base finie : chaque parole d'un Père est dans la Chaîne d'or, mot pour mot, à sa place et
 * sous son nom ; chaque verset est dans la Bible Fillion. Une méditation se relit par un prêtre, mais une citation fausse
 * n'arrive pas jusqu'à lui.
 */
import type { DatabaseSync } from 'node:sqlite';
import {
  DAY_MEDITATIONS_DOCUMENT,
  type DayMeditation,
  type DayMeditations,
  type Reflection,
  type VerseExcerpt,
} from '@vigilia/content-schema';

/** Où relire les textes cités. */
export type MeditationSources = {
  /** Verset de la Bible Fillion, ou `null` s'il manque. */
  readonly readVerse: (book: string, chapter: number, verse: number) => string | null;
  /** Ce que la Chaîne d'or range sous un verset : auteur, vide s'il n'est pas nommé, lieu, texte. */
  readonly readFathers: (
    book: string,
    chapter: number,
    verse: number,
  ) => readonly (readonly [author: string, place: string, text: string])[];
};

/** Marque d'une coupe dans une citation. */
const CUT = '[…]';
const END_MARKS = /[.,;:]$/u;

const escapePattern = (text: string) => text.replace(/[\\^$.*+?()[\]{}|]/gu, String.raw`\$&`);

/** Rangs où `words` commence dans `text`, en mots entiers. */
function findWords(text: string, words: string): readonly number[] {
  const pattern = new RegExp(String.raw`(?<![\p{L}\p{N}])${escapePattern(words)}(?![\p{L}\p{N}])`, 'gu');
  return [...text.matchAll(pattern)].map(({ index }) => index);
}

/**
 * Vrai si le texte a cette citation, mot pour mot, ses morceaux dans l'ordre. Prise au milieu d'une phrase, elle peut commencer par une
 * majuscule et finir par un point que le livre n'a pas ; rien d'autre ne change.
 */
function holdsQuote(text: string, quote: string): boolean {
  let start = 0;
  return quote.split(CUT).every((piece, rank) => {
    const words = piece.trim().replace(END_MARKS, '');
    if (words === '') return false;
    const spellings = rank === 0 ? [words, words[0]!.toLowerCase() + words.slice(1)] : [words];
    const found = spellings
      .flatMap((spelling) => findWords(text, spelling))
      .filter((index) => index >= start);
    if (found.length === 0) return false;
    start = Math.min(...found) + words.length;
    return true;
  });
}

function findFatherProblem(
  { name, quote, passage: { book, chapter, verse } }: Reflection['father'],
  { readFathers }: MeditationSources,
): string | null {
  const passages = readFathers(book, chapter, verse).filter(([author]) => author === (name ?? ''));
  if (passages.some(([, , text]) => holdsQuote(text, quote))) return null;
  return `parole absente de la Chaîne d’or, ${book} ${chapter}, ${verse}, ${name === null ? 'sans nom' : `sous le nom de ${name}`}`;
}

function findExcerptProblem(
  { book, ranges }: DayMeditation['gospel'],
  { chapter, verse, from, to }: VerseExcerpt,
  { readVerse }: MeditationSources,
): string | null {
  const place = `${book} ${chapter}, ${verse}`;
  const isInGospel = ranges.some(
    (range) => range.chapter === chapter && verse >= range.first && verse <= range.last,
  );
  if (!isInGospel) return `verset hors de l’évangile, ${place}`;
  const text = readVerse(book, chapter, verse) ?? '';
  const [starts, ends] = [from, to].map((words) => (words === undefined ? [] : findWords(text, words)));
  if (from !== undefined && starts?.length !== 1) return `début introuvable, ou deux fois, dans ${place}`;
  if (to !== undefined && ends?.length !== 1) return `fin introuvable, ou deux fois, dans ${place}`;
  const isBackwards =
    from !== undefined && to !== undefined && ends![0]! + to.length < starts![0]! + from.length;
  return isBackwards ? `fin avant le début, dans ${place}` : null;
}

function listProblems(id: string, meditation: DayMeditation, sources: MeditationSources): readonly string[] {
  const { gospel, reflections } = meditation;
  const missing = gospel.ranges.flatMap(({ chapter, first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index)
      .filter((verse) => sources.readVerse(gospel.book, chapter, verse) === null)
      .map((verse) => `${id} : ${gospel.book} ${chapter}, ${verse} n’est pas dans la Bible Fillion.`),
  );
  const wrong = reflections.flatMap(({ verse, father }, rank) =>
    [findExcerptProblem(gospel, verse, sources), findFatherProblem(father, sources)]
      .filter((problem) => problem !== null)
      .map((problem) => `${id}, réflexion ${rank + 1} : ${problem}.`),
  );
  return [...missing, ...wrong];
}

/** @throws Une citation ou un verset que les livres n'ont pas ainsi ; le message dit où, sans citer le texte. */
export function checkMeditations(meditations: DayMeditations, sources: MeditationSources): void {
  const problems = Object.entries(meditations).flatMap(([id, meditation]) =>
    listProblems(id, meditation, sources),
  );
  if (problems.length > 0) throw new Error(`Lectio du jour. ${problems.join(' ')}`);
}

/** Relit la lectio du jour d'une bibliothèque finie. Sans ce document, rien à relire. */
export function checkStoredMeditations(database: DatabaseSync): void {
  const readDocument = (name: string): unknown => {
    const row = database.prepare('SELECT content FROM documents WHERE name = ?').get(name);
    return row === undefined ? null : JSON.parse(String(row.content));
  };
  const meditations = readDocument(DAY_MEDITATIONS_DOCUMENT) as DayMeditations | null;
  if (meditations === null) return;
  const selectVerse = database.prepare(
    "SELECT text FROM verses WHERE bible = 'fillion' AND book = ? AND chapter = ? AND verse = ?",
  );
  type Chapter = Readonly<Record<string, ReturnType<MeditationSources['readFathers']>>>;
  checkMeditations(meditations, {
    readVerse: (book, chapter, verse) => {
      const row = selectVerse.get(book, chapter, verse);
      return row === undefined ? null : String(row.text);
    },
    readFathers: (book, chapter, verse) =>
      (readDocument(`commentary/peres/${book}/${chapter}`) as Chapter | null)?.[verse] ?? [],
  });
}
