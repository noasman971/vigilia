/**
 * Premier enregistrement de la Bible (`bible-notes.v1`), quand l'app n'avait que le psautier latin : une marque y donnait
 * le rang d'une ligne de la base, pas un numéro de verset. Pur.
 */
import { isRecord, isStoredId } from '../../preferences/stored-json.ts';
import {
  isHighlightColor,
  isWholeNumber,
  makeBookmarkId,
  makeHighlightId,
  makeNoteId,
  type BibleMark,
  type BibleNotes,
  type VerseNote,
} from './bible-notes.ts';
import type { ChapterPlace } from './chapter-match.ts';
import { PSALM_COUNT } from './psalter.ts';
import { PSALMS, PSALTER_ID } from './shelf.ts';

export const FORMER_NOTES_KEY = 'bible-notes.v1';

/** Numéro de verset de chaque ligne d'un psaume (`listLineNumbers`). */
export type LineNumbers = (psalm: number) => readonly (number | null)[];

const isPsalm = (value: unknown): value is number =>
  isWholeNumber(value) && value >= 1 && value <= PSALM_COUNT;
const placePsalm = (chapter: number): ChapterPlace => ({ bible: PSALTER_ID, book: PSALMS, chapter });

/** Versets de quelques lignes, chacun une fois, dans l'ordre. */
function readVerses(lines: unknown, numbers: readonly (number | null)[]): readonly number[] {
  if (!Array.isArray(lines)) return [];
  const verses = lines.map((line) => (isWholeNumber(line) ? (numbers[line] ?? null) : null));
  return [...new Set(verses.filter((verse) => verse !== null))].sort((one, other) => one - other);
}

function readFormerMark(stored: unknown, listNumbers: LineNumbers): BibleMark | null {
  if (!isRecord(stored)) return null;
  const { id, psalm, at, kind, line, color, lines, text } = stored;
  if (!isStoredId(id) || !isPsalm(psalm) || !isWholeNumber(at)) return null;
  const place = placePsalm(psalm);
  if (kind === 'bookmark') return { ...place, id: makeBookmarkId(place), kind, at };
  if (kind === 'highlight') {
    const verse = readVerses([line], listNumbers(psalm))[0];
    if (verse === undefined || !isHighlightColor(color)) return null;
    return { ...place, id: makeHighlightId(place, verse), kind, verse, color, at };
  }
  if (kind !== 'note' || typeof text !== 'string' || text === '') return null;
  const verses = readVerses(lines, listNumbers(psalm));
  return verses.length === 0 ? null : { ...place, id: makeNoteId(place, at), kind, verses, text, at };
}

const describeTarget = (mark: BibleMark): string =>
  mark.kind === 'note' ? `n-${mark.bible}-${mark.book}-${mark.chapter}-${mark.verses.join()}` : mark.id;

/** Deux lignes d'un même verset : deux notes n'en font qu'une, l'une après l'autre, sans rien perdre. */
const joinNotes = (one: VerseNote, other: VerseNote): VerseNote => ({
  ...one,
  text: `${one.text}\n${other.text}`,
});

function joinMarks(marks: readonly BibleMark[]): readonly BibleMark[] {
  const kept = new Map<string, BibleMark>();
  for (const mark of marks) {
    const target = describeTarget(mark);
    const former = kept.get(target);
    if (former === undefined) kept.set(target, mark);
    else if (former.kind === 'note' && mark.kind === 'note') kept.set(target, joinNotes(former, mark));
  }
  return [...kept.values()];
}

/** Ajoute les marques du premier enregistrement à celles d'aujourd'hui, et reprend son dernier psaume. */
export function addFormerNotes(notes: BibleNotes, stored: unknown, listNumbers: LineNumbers): BibleNotes {
  if (!isRecord(stored)) return notes;
  const { lastPsalm, marks } = stored;
  const read = (Array.isArray(marks) ? marks : []).flatMap((mark) => readFormerMark(mark, listNumbers) ?? []);
  const known = new Set(notes.marks.map(describeTarget));
  const added = joinMarks(read).filter((mark) => !known.has(describeTarget(mark)));
  return {
    ...notes,
    place: notes.place ?? (isPsalm(lastPsalm) && lastPsalm > 1 ? placePsalm(lastPsalm) : null),
    marks: [...notes.marks, ...added].sort((one, other) => other.at - one.at),
  };
}
