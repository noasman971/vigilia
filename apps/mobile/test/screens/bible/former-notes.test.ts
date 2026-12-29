// Marques posées quand l'app n'avait que le psautier latin (`bible-notes.v1`) : elles comptaient les lignes de la base.
// Aucune ne se perd, et chacune reste sur son verset.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BIBLE_NOTES_KEY,
  EMPTY_NOTES,
  listHighlights,
  MAX_MARKS,
  writeNote,
  type BibleNotes,
} from '../../../src/screens/bible/bible-notes.ts';
import { createBibleNotesSession } from '../../../src/screens/bible/bible-notes-session.ts';
import { addFormerNotes, FORMER_NOTES_KEY } from '../../../src/screens/bible/former-notes.ts';
import { listLineNumbers } from '../../../src/screens/bible/psalter.ts';
import { createMemoryStore } from '../../preferences/memory-store.ts';
import { createFantasyPsalter } from './fantasy-bibles.ts';

const psalter = createFantasyPsalter();
const listNumbers = (psalm: number) => listLineNumbers(psalter, psalm);

/** Rang des lignes : 109:1a, 109:1b, 109:2, … ; au psaume 94, « $ant » entre les versets en est une aussi. */
const LINE = { '109:1a': 0, '109:1b': 1, '109:2': 2, '109:7': 7, '94:1': 0, '94:2': 2, '94:4': 4 } as const;

/** Tel que l'app d'avant l'écrivait. */
const FORMER = {
  lastPsalm: 94,
  marks: [
    {
      id: 'n-109-a',
      kind: 'note',
      psalm: 109,
      lines: [LINE['109:2'], LINE['109:7']],
      text: 'deux versets',
      at: 90,
    },
    { id: 'h-94-4', kind: 'highlight', psalm: 94, line: LINE['94:4'], color: 'azure', at: 80 },
    { id: 'h-94-2', kind: 'highlight', psalm: 94, line: LINE['94:2'], color: 'rose', at: 70 },
    { id: 'b-109', kind: 'bookmark', psalm: 109, at: 60 },
    { id: 'h-109-2', kind: 'highlight', psalm: 109, line: LINE['109:2'], color: 'green', at: 50 },
  ],
};
const describeMarks = ({ marks }: BibleNotes) =>
  marks.map((mark) => {
    const place = `${mark.bible} ${mark.book} ${mark.chapter}`;
    if (mark.kind === 'highlight') return `${place}:${mark.verse} ${mark.color}`;
    return mark.kind === 'note' ? `${place}:${mark.verses} « ${mark.text} »` : `${place} signet`;
  });

describe('reprise', () => {
  it('chaque marque garde son psaume, son verset, sa couleur et son texte', () => {
    const notes = addFormerNotes(EMPTY_NOTES, FORMER, listNumbers);
    expect(describeMarks(notes)).toEqual([
      'psalter ps 109:2,7 « deux versets »',
      // Deux lignes « $ant » avant lui : le rang n'est pas le verset.
      'psalter ps 94:4 azure',
      'psalter ps 94:2 rose',
      'psalter ps 109 signet',
      'psalter ps 109:2 green',
    ]);
    expect(notes.marks.map(({ at }) => at)).toEqual([90, 80, 70, 60, 50]);
    expect(new Set(notes.marks.map(({ id }) => id)).size).toBe(5);
  });

  it('un verset sur deux lignes : deux notes n’en font qu’une, avec les deux textes', () => {
    const marks = [
      { id: 'n-109-c', kind: 'note', psalm: 109, lines: [LINE['109:1b']], text: 'seconde moitié', at: 20 },
      { id: 'n-109-b', kind: 'note', psalm: 109, lines: [LINE['109:1a']], text: 'première moitié', at: 10 },
    ];
    const notes = addFormerNotes(EMPTY_NOTES, { marks }, listNumbers);
    expect(describeMarks(notes)).toEqual(['psalter ps 109:1 « seconde moitié\npremière moitié »']);
  });

  it('un verset sur deux lignes : la couleur la plus récente', () => {
    const marks = [
      { id: 'h-109-1', kind: 'highlight', psalm: 109, line: LINE['109:1b'], color: 'gold', at: 20 },
      { id: 'h-109-0', kind: 'highlight', psalm: 109, line: LINE['109:1a'], color: 'rose', at: 10 },
    ];
    const notes = addFormerNotes(EMPTY_NOTES, { marks }, listNumbers);
    expect([...listHighlights(notes, [{ bible: 'psalter', book: 'ps', chapter: 109 }])]).toEqual([
      [1, 'gold'],
    ]);
    expect(notes.marks).toHaveLength(1);
  });

  it('rouvre le dernier psaume lu, sauf si un autre chapitre l’a été depuis', () => {
    expect(addFormerNotes(EMPTY_NOTES, FORMER, listNumbers).place).toEqual({
      ...{ bible: 'psalter', book: 'ps', chapter: 94 },
    });
    const place = { bible: 'fillion', book: 'jn', chapter: 3 };
    expect(addFormerNotes({ ...EMPTY_NOTES, place }, FORMER, listNumbers).place).toEqual(place);
  });

  it('se mêle aux marques d’aujourd’hui, de la plus récente à la plus ancienne, sans en ôter une', () => {
    const today = writeNote(EMPTY_NOTES, [{ bible: 'fillion', book: 'jn', chapter: 3 }], [16], 'neuve', 75);
    const notes = addFormerNotes(today, FORMER, listNumbers);
    expect(notes.marks.map(({ at }) => at)).toEqual([90, 80, 75, 70, 60, 50]);
  });

  it('une note d’un autre livre, au même chapitre et au même verset, n’en fait pas perdre une', () => {
    const today = writeNote(
      EMPTY_NOTES,
      [{ bible: 'fillion', book: 'jn', chapter: 109 }],
      [2, 7],
      'de Jean',
      75,
    );
    expect(describeMarks(addFormerNotes(today, FORMER, listNumbers))).toContain(
      'psalter ps 109:2,7 « deux versets »',
    );
  });

  it('reprise deux fois, elle ne fait pas de double', () => {
    const once = addFormerNotes(EMPTY_NOTES, FORMER, listNumbers);
    expect(addFormerNotes(once, FORMER, listNumbers)).toEqual(once);
  });

  it('une marque abîmée ne fait perdre aucune des autres', () => {
    const marks = [
      ...[null, { ...FORMER.marks[0], psalm: 151 }, { ...FORMER.marks[1], line: 99 }],
      ...[{ ...FORMER.marks[2], color: 'noir' }, ...FORMER.marks],
    ];
    expect(addFormerNotes(EMPTY_NOTES, { ...FORMER, marks }, listNumbers)).toEqual(
      addFormerNotes(EMPTY_NOTES, FORMER, listNumbers),
    );
    expect(addFormerNotes(EMPTY_NOTES, 'illisible', listNumbers)).toBe(EMPTY_NOTES);
  });
});

describe('sur le téléphone', () => {
  const openPhone = () => {
    const { store, values } = createMemoryStore({ [FORMER_NOTES_KEY]: JSON.stringify(FORMER) });
    return { store, values, session: createBibleNotesSession(store) };
  };
  const readKept = (values: ReadonlyMap<string, string>) =>
    describeMarks(JSON.parse(values.get(BIBLE_NOTES_KEY) ?? '{"marks":[]}') as BibleNotes);

  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  it('l’ancien enregistrement ne s’ôte qu’une fois le nouveau écrit', () => {
    const { values, session } = openPhone();
    session.takeFormerNotes(listNumbers);
    expect(readKept(values)).toHaveLength(5);
    expect(values.has(FORMER_NOTES_KEY)).toBe(false);
  });

  it('téléphone plein : rien ne s’ôte, les marques se voient, et la reprise se refait', () => {
    const { store, values, session } = openPhone();
    const write = vi.spyOn(store, 'set').mockImplementation(() => {
      throw new Error('disque plein');
    });
    session.takeFormerNotes(listNumbers);
    expect(values.get(FORMER_NOTES_KEY)).toBe(JSON.stringify(FORMER));
    expect(session.get().marks).toHaveLength(5);
    write.mockRestore();
    const next = createBibleNotesSession(store);
    next.takeFormerNotes(listNumbers);
    expect(readKept(values)).toHaveLength(5);
    expect(values.has(FORMER_NOTES_KEY)).toBe(false);
  });

  it('un psaume illisible ce jour-là : les marques attendent, elles ne se perdent pas', () => {
    const { store, values, session } = openPhone();
    session.takeFormerNotes((psalm) => (psalm === 109 ? [] : listNumbers(psalm)));
    expect(values.get(FORMER_NOTES_KEY)).toBe(JSON.stringify(FORMER));
    // Aucune n'est reprise à moitié : ôtée ce jour-là, elle reviendrait au lancement suivant.
    expect(session.get()).toEqual(EMPTY_NOTES);
    const next = createBibleNotesSession(store);
    next.takeFormerNotes(listNumbers);
    expect(readKept(values)).toHaveLength(5);
    expect(values.has(FORMER_NOTES_KEY)).toBe(false);
  });

  it('une note reprise puis réécrite ne revient pas à son ancien texte, même si l’ancien n’a pas pu s’ôter', () => {
    const { store, session } = openPhone();
    const remove = vi.spyOn(store, 'remove').mockImplementation(() => {
      throw new Error('verrou');
    });
    session.takeFormerNotes(listNumbers);
    session.change((notes) =>
      writeNote(notes, [{ bible: 'psalter', book: 'ps', chapter: 109 }], [2, 7], 'réécrite', 99),
    );
    remove.mockRestore();
    const next = createBibleNotesSession(store);
    next.takeFormerNotes(listNumbers);
    expect(describeMarks(next.get()).filter((mark) => mark.includes('«'))).toEqual([
      'psalter ps 109:2,7 « réécrite »',
    ]);
  });

  it('sans ancien enregistrement, rien ne s’écrit', () => {
    const { store, values } = createMemoryStore();
    createBibleNotesSession(store).takeFormerNotes(listNumbers);
    expect([...values]).toEqual([]);
  });
});

describe('session', () => {
  const makeMarks = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      ...{ id: `b-${index}`, kind: 'bookmark', at: 1 },
      ...{ bible: 'fillion', book: 'ps', chapter: index + 1 },
    }));
  const openFull = (more: Readonly<Record<string, string>> = {}) => {
    const phone = createMemoryStore({
      ...{ [BIBLE_NOTES_KEY]: JSON.stringify({ ...EMPTY_NOTES, marks: makeMarks(MAX_MARKS) }) },
      ...more,
    });
    const onFull = vi.fn();
    return { ...phone, onFull, session: createBibleNotesSession(phone.store, onFull) };
  };

  it('réserve pleine : une marque de plus est refusée, le dit, et ne change rien', () => {
    const { values, onFull, session } = openFull();
    const [before, stored] = [session.get(), values.get(BIBLE_NOTES_KEY)];
    const write = (notes: BibleNotes) =>
      writeNote(notes, [{ bible: 'fillion', book: 'jn', chapter: 3 }], [16], 'de trop', 5);
    expect(session.change(write)).toBe(false);
    expect(onFull).toHaveBeenCalledTimes(1);
    expect(session.get()).toBe(before);
    expect(values.get(BIBLE_NOTES_KEY)).toBe(stored);
    // Une place faite, la même marque se pose.
    session.change((notes) => ({ ...notes, marks: notes.marks.slice(1) }));
    expect(session.change(write)).toBe(true);
    expect(onFull).toHaveBeenCalledTimes(1);
  });

  it('réserve pleine : les marques du premier enregistrement se reprennent quand même', () => {
    const { values, onFull, session } = openFull({ [FORMER_NOTES_KEY]: JSON.stringify(FORMER) });
    session.takeFormerNotes(listNumbers);
    expect(session.get().marks).toHaveLength(MAX_MARKS + 5);
    expect(values.has(FORMER_NOTES_KEY)).toBe(false);
    expect(onFull).not.toHaveBeenCalled();
  });

  it('prévient les écrans à chaque changement, et dit si rien n’a pu être gardé', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store, values } = createMemoryStore();
    const session = createBibleNotesSession(store);
    const listener = vi.fn();
    const stop = session.subscribe(listener);
    const write = (text: string) => (notes: BibleNotes) =>
      writeNote(notes, [{ bible: 'fillion', book: 'jn', chapter: 3 }], [16], text, 5);
    expect(session.change(write('gardée'))).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(session.change((notes) => notes)).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    const failing = vi.spyOn(store, 'set').mockImplementation(() => {
      throw new Error('disque plein');
    });
    expect(session.change(write('perdue'))).toBe(false);
    failing.mockRestore();
    // Un effacement, ou une sauvegarde rendue : l'app relit ce que le téléphone a.
    values.clear();
    session.reload();
    expect(session.get()).toEqual(EMPTY_NOTES);
    stop();
    session.change(write('après'));
    expect(listener).toHaveBeenCalledTimes(3);
    vi.restoreAllMocks();
  });
});
