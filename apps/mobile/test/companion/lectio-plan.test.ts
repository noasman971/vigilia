// Le plan de la lectio divina : celui de la bibliothèque s'il tient dans la Bible lue, sinon un plan calculé par l'app.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  chooseLectioBible,
  computeLectioPlan,
  getLectioPlan,
  type ChapterLength,
} from '../../src/companion/lectio-plan.ts';
import type { Book } from '../../src/library/library-types.ts';
import { groupLectioDays, readLectioDay } from '../../src/screens/lectio/lectio-words.ts';
import { createLectioDocument } from './lectio-document.ts';
import { createWholeLibrary, WHOLE_BOOKS, type WholeOptions } from './whole-library.ts';

const library = createWholeLibrary();
const plan = getLectioPlan(library)!;
const days = Array.from({ length: 260 }, (_, index) => readLectioDay(plan, index + 1)!);
const listChapters = (passages: (typeof days)[number]['old']) =>
  passages.flatMap(({ book, first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => `${book} ${first + index}`),
  );
const isNew = ({ section }: { readonly section: string }) =>
  ['gospels', 'acts-and-letters', 'revelation'].includes(section);
const nameChapters = (books: typeof WHOLE_BOOKS) =>
  books.flatMap(({ id, chapterCount }) =>
    Array.from({ length: chapterCount }, (_, index) => `${id} ${index + 1}`),
  );

/** Bibliothèque qui a ce document « lectio ». */
const withDocument = (document: unknown, options?: WholeOptions) => ({
  ...createWholeLibrary(options),
  readDocument: (name: string) => (name === 'lectio' ? document : null),
});
const passage = (book: string, first: number, last = first) => ({ book, first, last });
const makeDay = (...passages: readonly unknown[]) => ({ passages, gravure: 'd7', minutes: 9 });
const NEW = passage('mt', 1);
/** Les gravures, elles, viennent toujours du document. */
const listPassages = ({ days }: Pick<typeof plan, 'days'>) => days.map(({ passages }) => passages);

describe('la bibliothèque a un plan', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  beforeEach(() => void warn.mockClear());

  it('ses jours, ses passages, son ordre, sa gravure et ses minutes sont suivis tels quels', () => {
    const document = createLectioDocument();
    const followed = getLectioPlan(withDocument(document, { bibles: ['vulgate', 'tours', 'fillion'] }));
    expect(followed).toEqual({ ...document, bible: 'fillion' });
    // Il va à rebours : le plan calculé, lui, commence à la Genèse et à saint Matthieu.
    expect(followed?.days[0]?.passages).toEqual([passage('2m', 15), passage('ap', 22)]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('le lire ne lit aucun verset, et se fait une seule fois', () => {
    const opened = withDocument(createLectioDocument());
    const [all, readDocument, readChapter] = [vi.fn(opened.rows.all), vi.fn(opened.readDocument), vi.fn()];
    const counted = { ...opened, rows: { all }, readDocument, readChapter };
    expect(getLectioPlan(counted)).toBe(getLectioPlan(counted));
    expect(readDocument).toHaveBeenCalledTimes(1);
    expect(all).toHaveBeenCalledTimes(1);
    expect(all.mock.calls[0]?.[0]).not.toMatch(/text/iu);
    expect(readChapter).not.toHaveBeenCalled();
  });

  it('sans Bible française, pas de lectio, même avec ce plan', () => {
    expect(getLectioPlan(withDocument(createLectioDocument(), { bibles: ['vulgate'] }))).toBeNull();
  });

  const { days: stored } = createLectioDocument();
  it.each<readonly [string, unknown]>([
    ['un jour qui manque', { days: stored.slice(0, 259) }],
    ['un jour de trop', { days: [...stored, stored[0]] }],
    ['un jour de trop, et un abîmé', { days: [...stored, makeDay(passage('zz', 1), NEW)] }],
    ['un jour vide', createLectioDocument({ 200: {} })],
    ['un jour sans Ancien Testament', createLectioDocument({ 200: makeDay(NEW) })],
    ['un jour qui finit par l’Ancien', createLectioDocument({ 200: makeDay(NEW, passage('gn', 1)) })],
    ['un passage à l’envers', createLectioDocument({ 200: makeDay(passage('gn', 3, 2), NEW) })],
    ['un passage sans chapitre', createLectioDocument({ 200: makeDay({ book: 'gn' }, NEW) })],
    ['un livre inconnu', createLectioDocument({ 200: makeDay(passage('zz', 1), NEW) })],
    ['un chapitre de trop', createLectioDocument({ 200: makeDay(passage('gn', 50, 51), NEW) })],
    [
      'un jour sans gravure',
      createLectioDocument({ 200: { passages: [passage('gn', 1), NEW], minutes: 9 } }),
    ],
    [
      'un jour sans minutes',
      createLectioDocument({ 200: { passages: [passage('gn', 1), NEW], gravure: 'd7' } }),
    ],
    ['des jours abîmés', { days: 'abîmé' }],
  ])('%s : le plan calculé le remplace, tout entier', (_, document) => {
    expect(listPassages(getLectioPlan(withDocument(document))!)).toEqual(listPassages(plan));
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('un livre que la Bible lue n’a pas : le plan calculé, qui s’en passe', () => {
    const document = createLectioDocument({ 200: makeDay(passage('rt', 1, 4), NEW) });
    expect(getLectioPlan(withDocument(document))?.days).toEqual(document.days);
    const computed = getLectioPlan(withDocument(document, { missingBook: 'rt' }))!;
    expect(computed.days[0]?.passages[0]?.book).toBe('gn');
    expect(computed.days.flatMap(({ passages }) => passages).some(({ book }) => book === 'rt')).toBe(false);
  });

  it('Joël et Malachie finissent au dernier chapitre de la Bible lue, coupée ou non comme la Vulgate', () => {
    const days = [
      makeDay(passage('jl', 1, 2), NEW),
      makeDay(passage('jl', 3), NEW),
      makeDay(passage('ml', 2, 4), NEW),
    ];
    // Le jour 32 du document lisait Malachie 4 seul : une Bible qui n'a que trois chapitres n'en aurait rien.
    const vulgate = withDocument(createLectioDocument({ 1: days[0], 2: days[1], 3: days[2], 32: days[2] }));
    const readOld = (opened: typeof vulgate) =>
      getLectioPlan(opened)
        ?.days.slice(0, 3)
        .map(({ passages }) => passages[0]);
    expect(readOld(vulgate)).toEqual([passage('jl', 1, 2), passage('jl', 3), passage('ml', 2, 4)]);

    const hebrew: Readonly<Record<string, number>> = { jl: 4, ml: 3 };
    const all: typeof vulgate.rows.all = (sql, ...values) =>
      vulgate.rows
        .all(sql, ...values)
        .map((row) => ({ ...row, last_chapter: hebrew[String(row.id)] ?? row.last_chapter ?? null }));
    const cutLikeHebrew = { ...vulgate, rows: { all } };
    expect(readOld(cutLikeHebrew)).toEqual([passage('jl', 1, 2), passage('jl', 3, 4), passage('ml', 2, 3)]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('une gravure de chapitre abîmée est laissée de côté, sans perdre le plan', () => {
    const document = createLectioDocument();
    const scenes = { ...document.scenes, 'gn|1': { gravure: 3, title: '' }, 'gn|2': null };
    expect(getLectioPlan(withDocument({ ...document, scenes }))).toMatchObject({ days: document.days });
    expect(getLectioPlan(withDocument({ ...document, scenes }))?.scenes).toEqual(document.scenes);
    expect(getLectioPlan(withDocument({ ...document, scenes: 'abîmé' }))?.scenes).toEqual({});
  });
});

describe('la bibliothèque n’en a pas : l’app en calcule un', () => {
  it('260 jours : chaque jour un chapitre du Nouveau Testament, dans l’ordre, du premier au dernier', () => {
    expect(plan.days).toHaveLength(260);
    expect(days.flatMap((day) => listChapters([day.new]))).toEqual(nameChapters(WHOLE_BOOKS.filter(isNew)));
    expect(days[0]?.new).toEqual({ book: 'mt', first: 1, last: 1 });
    expect(days[259]?.new).toEqual({ book: 'ap', first: 22, last: 22 });
  });

  it('l’Ancien Testament entier, psaumes compris, une seule fois, dans l’ordre de la Vulgate', () => {
    const read = days.flatMap((day) => listChapters(day.old));
    expect(read).toEqual(nameChapters(WHOLE_BOOKS.filter((book) => !isNew(book))));
    expect(read).toContain('ps 150');
    expect(listChapters(days[0]!.old)[0]).toBe('gn 1');
    expect(listChapters(days[259]!.old).at(-1)).toBe('2m 15');
  });

  it('des parts égales, à un chapitre près', () => {
    const lengths = new Map<string, number>(
      WHOLE_BOOKS.flatMap(({ id, chapterCount }) =>
        Array.from({ length: chapterCount }, (_, index) => {
          const text = library.readChapter('crampon', id, index + 1)[0]!.text;
          return [`${id} ${index + 1}`, text.length] as const;
        }),
      ),
    );
    const shares = days.map(({ old }) =>
      listChapters(old).reduce((sum, chapter) => sum + lengths.get(chapter)!, 0),
    );
    const mean = shares.reduce((sum, share) => sum + share, 0) / shares.length;
    const longest = Math.max(...lengths.values());
    expect(shares.every((share) => share > 0 && Math.abs(share - mean) <= longest)).toBe(true);
  });

  it('les jours se rangent par livre du Nouveau Testament', () => {
    const groups = groupLectioDays(plan);
    expect(groups[0]).toEqual({ books: ['mt'], first: 1, last: 28 });
    expect(groups.at(-1)).toMatchObject({ first: 239, last: 260 });
  });

  it('le temps de lecture suit la longueur du jour, une minute au moins', () => {
    const book = (id: string, section: Book['section'], chapterCount: number): Book => ({
      ...{ id, section, chapterCount, name: id, latinName: id },
    });
    const books = [book('gn', 'law', 260), book('mt', 'gospels', 260)];
    const chapters = ['gn', 'mt'].flatMap((id) =>
      Array.from({ length: 260 }, (_, index): ChapterLength => ({
        ...{ book: id, chapter: index + 1, length: id === 'gn' ? 11_000 : index === 0 ? 5500 : 10 },
      })),
    );
    const { days: known } = computeLectioPlan({ books, chapters, scenes: {} })!;
    expect(known.map(({ minutes }) => minutes).slice(0, 3)).toEqual([15, 10, 10]);
    const short = chapters.map((chapter) => ({ ...chapter, length: 1 }));
    expect(computeLectioPlan({ books, chapters: short, scenes: {} })!.days[0]?.minutes).toBe(1);
  });

  it('la gravure : la première scène du jour, sinon celle du livre', () => {
    expect(
      days.map(({ gravure }) => gravure).filter((name, index, all) => all.indexOf(name) === index),
    ).toEqual([...['ev-mt', 'ev-mc', 'ev-lc', 'ev-jn', 'apotres', 'christ-roi']]);
    const scenes = { 'gn|1': { gravure: 'd1', title: 'Scène inventée' } };
    const drawn = getLectioPlan({ ...createWholeLibrary(), readDocument: () => ({ scenes }) })!;
    expect(drawn.days[0]?.gravure).toBe('d1');
    expect(drawn.days[1]?.gravure).toBe('ev-mt');
  });

  it('se lit dans la Bible de Fillion, sinon dans une autre en français, jamais en latin', () => {
    expect(plan.bible).toBe('crampon');
    expect(getLectioPlan(createWholeLibrary({ bibles: ['tours', 'fillion'] }))?.bible).toBe('fillion');
    expect(getLectioPlan(createWholeLibrary({ bibles: ['vulgate', 'tours'] }))?.bible).toBe('tours');
    expect(getLectioPlan(createWholeLibrary({ bibles: ['vulgate'] }))).toBeNull();
    expect(getLectioPlan(null)).toBeNull();
  });

  it('une Bible à laquelle il manque un livre n’a pas de plan', () => {
    expect(getLectioPlan(createWholeLibrary({ missingBook: 'jude' }))).toBeNull();
    const { bibles, books } = createWholeLibrary();
    expect(chooseLectioBible({ bibles, books: books.filter(({ id }) => id !== 'ap') })).toBeNull();
  });

  it('ne lit la longueur des versets qu’une fois, et jamais pour dire que la lectio existe', () => {
    const opened = createWholeLibrary();
    const all = vi.fn(opened.rows.all);
    const counted = { ...opened, rows: { all } };
    expect(chooseLectioBible(counted)).toBe('crampon');
    expect(all).not.toHaveBeenCalled();
    expect(getLectioPlan(counted)).toBe(getLectioPlan(counted));
    expect(all).toHaveBeenCalledTimes(1);
  });
});
