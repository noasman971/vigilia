// Marques dans les livres : leur vie, leur lecture, et celles de la Bible qui ne bougent pas. Tout est inventé.
import { describe, expect, it, vi } from 'vitest';
import { createStoredSession } from '../../../src/preferences/stored-session.ts';
import { BIBLE_NOTES_KEY, MAX_MARKS } from '../../../src/screens/bible/bible-notes.ts';
import { createBibleNotesSession } from '../../../src/screens/bible/bible-notes-session.ts';
import {
  BOOK_NOTES_KEY,
  digestChapter,
  EMPTY_BOOK_NOTES,
  findBookNote,
  findCoveringBookNote,
  findSharedBookColor,
  hasBookBookmark,
  listBookHighlights,
  listBookNotes,
  outgrowsBookNotes,
  parseBookNotes,
  removeBookMark,
  toggleBookBookmark,
  toggleBookHighlight,
  writeBookNote,
  type BookNotes,
} from '../../../src/screens/books/book-notes.ts';
import { CONTENT } from '../../backup/backup-content.ts';
import { createMemoryStore } from '../../preferences/memory-store.ts';

const HERE = { book: 'bateau', chapter: '1.1', edition: digestChapter(['Il part. Il rame.']) };
const CORRECTED = { ...HERE, edition: digestChapter(['Il part. Il ramé.']) };
const LEAVES = { line: 0, start: 0, end: 8 };
const ROWS = { line: 0, start: 9, end: 17 };
const paint = (notes: BookNotes, spans = [LEAVES], color: 'gold' | 'rose' = 'gold', at = 1) =>
  toggleBookHighlight(notes, HERE, spans, color, at);
const listColors = (notes: BookNotes, place = HERE) =>
  listBookHighlights(notes, place).map(({ start, color }) => [start, color]);

describe('surlignages', () => {
  it('se posent, changent de couleur, et s’ôtent par la même', () => {
    const gold = paint(EMPTY_BOOK_NOTES, [LEAVES, ROWS]);
    expect(listColors(gold)).toEqual([
      [0, 'gold'],
      [9, 'gold'],
    ]);
    expect(findSharedBookColor(listBookHighlights(gold, HERE), [LEAVES, ROWS])).toBe('gold');
    const mixed = paint(gold, [ROWS], 'rose', 2);
    expect(listColors(mixed)).toEqual([
      [9, 'rose'],
      [0, 'gold'],
    ]);
    expect(findSharedBookColor(listBookHighlights(mixed, HERE), [LEAVES, ROWS])).toBeNull();
    expect(listColors(paint(mixed, [ROWS], 'rose'))).toEqual([[0, 'gold']]);
  });

  it('une phrase dont les bornes ont changé n’a toujours qu’une couleur', () => {
    const former = paint(EMPTY_BOOK_NOTES, [{ line: 0, start: 0, end: 17 }]);
    expect(listColors(paint(former, [ROWS], 'rose'))).toEqual([[9, 'rose']]);
  });

  it('un chapitre corrigé ne les montre plus à une autre place ; elles restent gardées', () => {
    const notes = paint(EMPTY_BOOK_NOTES);
    expect(listColors(notes, CORRECTED)).toEqual([]);
    expect(notes.marks).toHaveLength(1);
    // Et la même phrase s'y surligne à neuf, sans ôter l'ancienne marque.
    expect(toggleBookHighlight(notes, CORRECTED, [LEAVES], 'gold', 2).marks).toHaveLength(2);
  });
});

it('un signet se pose et s’ôte ; un chapitre corrigé le garde', () => {
  const notes = toggleBookBookmark(EMPTY_BOOK_NOTES, HERE, 1);
  expect(hasBookBookmark(notes, HERE)).toBe(true);
  expect(hasBookBookmark(notes, CORRECTED)).toBe(true);
  expect(hasBookBookmark(notes, { ...HERE, chapter: '1.2' })).toBe(false);
  expect(toggleBookBookmark(notes, CORRECTED, 2)).toEqual(EMPTY_BOOK_NOTES);
});

describe('notes', () => {
  const written = writeBookNote(EMPTY_BOOK_NOTES, HERE, [LEAVES, ROWS], '  Une note. ', 1);

  it('s’écrit, se change à sa place, et s’efface vide', () => {
    expect(listBookNotes(written, HERE)).toMatchObject([{ text: 'Une note.', spans: [LEAVES, ROWS] }]);
    const changed = writeBookNote(written, HERE, [LEAVES, ROWS], 'Autre.', 2);
    expect(changed.marks).toMatchObject([{ id: written.marks[0]!.id, text: 'Autre.', at: 2 }]);
    expect(writeBookNote(changed, HERE, [LEAVES, ROWS], ' ', 3)).toEqual(EMPTY_BOOK_NOTES);
    expect(writeBookNote(written, HERE, [LEAVES], ' ', 3)).toBe(written);
  });

  it('une seule de ses phrases la retrouve', () => {
    expect(findBookNote(written, HERE, [ROWS])).toBeNull();
    expect(findCoveringBookNote(written, HERE, [ROWS])?.text).toBe('Une note.');
    expect(findCoveringBookNote(written, HERE, [{ line: 1, start: 0, end: 4 }])).toBeNull();
  });
});

it('aucune marque ne garde un mot du livre', () => {
  const notes = writeBookNote(
    paint(toggleBookBookmark(EMPTY_BOOK_NOTES, HERE, 1)),
    HERE,
    [ROWS],
    'Ma note.',
    2,
  );
  expect(JSON.stringify(notes)).not.toMatch(/part|rame/);
});

it('une marque introuvable s’ôte par sa clé', () => {
  const notes = paint(EMPTY_BOOK_NOTES);
  expect(removeBookMark(notes, notes.marks[0]!.id)).toEqual(EMPTY_BOOK_NOTES);
  expect(removeBookMark(notes, 'autre')).toBe(notes);
});

describe('lecture d’un enregistrement', () => {
  const stored = CONTENT.bookNotes!;

  it('aller et retour identiques', () => {
    expect(parseBookNotes(JSON.parse(JSON.stringify(stored)))).toEqual(stored);
  });

  it.each([null, 3, 'x', [], { marks: 'x' }])('%j : rien', (value) => {
    expect(parseBookNotes(value)).toEqual(EMPTY_BOOK_NOTES);
  });

  it('une marque abîmée ne fait pas perdre les autres', () => {
    const [note, highlight, bookmark] = stored.marks;
    const broken = [
      { ...note, id: 'a', spans: [] },
      { ...note, id: 'b', spans: [{ line: 0, start: 4, end: 2 }] },
      { ...note, id: 'c', text: '' },
      { ...highlight, id: 'd', color: 'bleu' },
      { ...highlight, id: 'e', line: -1 },
      { ...bookmark, id: 'f', chapter: '../x' },
      { ...bookmark, id: 'g', edition: undefined },
      { ...bookmark, id: 'h', kind: 'autre' },
    ];
    expect(parseBookNotes({ marks: [...broken, ...stored.marks] })).toEqual(stored);
  });
});

describe('réserve et stockage', () => {
  const full: BookNotes = {
    marks: Array.from({ length: MAX_MARKS }, (_, index) => ({
      ...{ ...HERE, chapter: `9.${index}`, id: `b-${index}`, kind: 'bookmark' as const, at: 1 },
    })),
  };

  it('pleine, elle refuse une marque de plus sans ôter une ancienne, et le dit', () => {
    const { store } = createMemoryStore({ [BOOK_NOTES_KEY]: JSON.stringify(full) });
    const onRefused = vi.fn();
    const session = createStoredSession(store, {
      ...{ key: BOOK_NOTES_KEY, parse: parseBookNotes, refuses: outgrowsBookNotes, onRefused },
    });
    expect(session.change((notes) => paint(notes))).toBe(false);
    expect(onRefused).toHaveBeenCalledOnce();
    expect(session.get().marks).toHaveLength(MAX_MARKS);
    expect(session.change((notes) => removeBookMark(notes, 'b-0'))).toBe(true);
    expect(session.change((notes) => paint(notes))).toBe(true);
  });

  it('les marques de la Bible restent au signe près, quoi qu’on fasse dans les livres', () => {
    const before = JSON.stringify(CONTENT.bibleNotes);
    const { store } = createMemoryStore({ [BIBLE_NOTES_KEY]: before });
    const session = createStoredSession(store, {
      ...{ key: BOOK_NOTES_KEY, parse: parseBookNotes },
      ...{ refuses: outgrowsBookNotes, onRefused: () => {} },
    });
    session.change((notes) => paint(notes));
    session.change((notes) => toggleBookBookmark(notes, HERE, 2));
    session.change((notes) => writeBookNote(notes, HERE, [ROWS], 'Ma note.', 3));
    session.change(() => EMPTY_BOOK_NOTES);
    expect(store.get(BIBLE_NOTES_KEY)).toBe(before);
    expect(createBibleNotesSession(store).get()).toEqual(CONTENT.bibleNotes);
  });
});
