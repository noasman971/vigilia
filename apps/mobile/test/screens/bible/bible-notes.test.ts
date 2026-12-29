// Surligner, noter, poser un signet, choisir sa Bible : ce que le lecteur fait se retrouve, et rien d'autre ne bouge.
import { describe, expect, it } from 'vitest';
import {
  chooseBible,
  EMPTY_NOTES,
  findNote,
  hasBookmark,
  HIGHLIGHT_COLORS,
  keepPlace,
  listHighlights,
  listMarkedBibles,
  listNotes,
  MAX_MARKS,
  outgrows,
  parseBibleNotes,
  toggleBookmark,
  toggleHighlight,
  writeNote,
  type BibleNotes,
  type Places,
} from '../../../src/screens/bible/bible-notes.ts';

const JOHN = { bible: 'fillion', book: 'jn', chapter: 3 } as const;
const TOURS_JOHN = { ...JOHN, bible: 'tours' } as const;
const HERE: Places = [JOHN];
/** Fillion lue, et une marque de Tours y vaut aussi. */
const BOTH: Places = [JOHN, TOURS_JOHN];
const OTHER_CHAPTER: Places = [{ ...JOHN, chapter: 4 }];

const paint = (
  notes: BibleNotes,
  verses: readonly number[],
  color: 'gold' | 'rose' = 'gold',
  places = HERE,
  at = 1,
) => toggleHighlight(notes, places, verses, color, at);
const listColors = (notes: BibleNotes, places = HERE) => Object.fromEntries(listHighlights(notes, places));
/** Ce que l'app garde sur le téléphone, puis relit. */
const saveAndRead = (notes: BibleNotes) => parseBibleNotes(JSON.parse(JSON.stringify(notes)));

describe('surligner', () => {
  it('colorie les versets choisis, dans ce chapitre seulement', () => {
    const notes = paint(EMPTY_NOTES, [16, 17]);
    expect(listColors(notes)).toEqual({ 16: 'gold', 17: 'gold' });
    expect(listColors(notes, OTHER_CHAPTER)).toEqual({});
    expect(listColors(notes, [{ ...JOHN, book: '1jn' }])).toEqual({});
  });

  it('la même couleur une seconde fois l’ôte ; une autre la remplace', () => {
    const gold = paint(EMPTY_NOTES, [16, 17]);
    expect(listColors(paint(gold, [16]))).toEqual({ 17: 'gold' });
    expect(listColors(paint(gold, [16], 'rose'))).toEqual({ 16: 'rose', 17: 'gold' });
  });

  it('un choix à moitié colorié se colorie en entier', () => {
    expect(listColors(paint(paint(EMPTY_NOTES, [16]), [16, 17]))).toEqual({ 16: 'gold', 17: 'gold' });
  });

  it('un verset colorié dans une autre Bible n’a qu’une couleur, et s’ôte d’ici', () => {
    const inTours = paint(EMPTY_NOTES, [16], 'rose', [TOURS_JOHN]);
    expect(listColors(inTours, BOTH)).toEqual({ 16: 'rose' });
    const repainted = paint(inTours, [16], 'gold', BOTH);
    expect(listColors(repainted, BOTH)).toEqual({ 16: 'gold' });
    expect(repainted.marks).toHaveLength(1);
    expect(paint(inTours, [16], 'rose', BOTH).marks).toEqual([]);
  });

  it('chacune des cinq couleurs se garde et se relit', () => {
    for (const color of HIGHLIGHT_COLORS) {
      const notes = toggleHighlight(EMPTY_NOTES, HERE, [1], color, 1);
      expect(listColors(saveAndRead(notes))).toEqual({ 1: color });
    }
  });
});

describe('signet', () => {
  it('se pose sur le chapitre, et s’ôte d’un second appui, où qu’il ait été posé', () => {
    const marked = toggleBookmark(EMPTY_NOTES, [TOURS_JOHN], 1);
    expect(hasBookmark(marked, HERE)).toBe(false);
    expect(hasBookmark(marked, BOTH)).toBe(true);
    expect(toggleBookmark(marked, BOTH, 2).marks).toEqual([]);
  });

  it('ne touche ni aux surlignages ni aux notes du chapitre', () => {
    const notes = writeNote(paint(EMPTY_NOTES, [16]), HERE, [16], 'ma note', 2);
    const unmarked = toggleBookmark(toggleBookmark(notes, HERE, 3), HERE, 4);
    expect(unmarked.marks).toEqual(notes.marks);
  });
});

describe('noter', () => {
  it('garde le texte tel qu’écrit, sans ses blancs de bord ; vide, la note s’efface', () => {
    const notes = writeNote(EMPTY_NOTES, HERE, [16, 17], '  deux\nlignes  ', 5);
    expect(findNote(notes, HERE, [16, 17])?.text).toBe('deux\nlignes');
    expect(writeNote(notes, HERE, [16, 17], '   ', 6).marks).toEqual([]);
    expect(writeNote(EMPTY_NOTES, HERE, [16], ' ', 6)).toBe(EMPTY_NOTES);
  });

  it('réécrire ne fait pas deux notes ; d’autres versets font une autre note', () => {
    const first = writeNote(EMPTY_NOTES, HERE, [16], 'avant', 5);
    const again = writeNote(first, HERE, [16], 'après', 6);
    expect(listNotes(again, HERE).map(({ text }) => text)).toEqual(['après']);
    const both = writeNote(again, HERE, [16, 17], 'autre', 7);
    expect(listNotes(both, HERE).map(({ text }) => text)).toEqual(['autre', 'après']);
  });

  it('une note écrite dans une autre Bible se réécrit là où elle est', () => {
    const inTours = writeNote(EMPTY_NOTES, [TOURS_JOHN], [16], 'dans Tours', 5);
    const again = writeNote(inTours, BOTH, [16], 'réécrite', 6);
    expect(again.marks).toEqual([{ ...inTours.marks[0], text: 'réécrite', at: 6 }]);
  });

  it('deux notes d’un même chapitre au même instant ne se remplacent pas', () => {
    // Une sauvegarde relue peut porter la même heure : leurs clés se disputeraient la même place.
    const one = writeNote(EMPTY_NOTES, HERE, [1], 'une', 5);
    const two = writeNote(one, [{ ...JOHN, bible: 'tours' }], [2], 'deux', 5);
    expect(two.marks).toHaveLength(2);
  });
});

describe('réserve pleine', () => {
  const makeMarks = (count: number): BibleNotes => ({
    ...EMPTY_NOTES,
    marks: Array.from({ length: count }, (_, index) => ({
      ...{ ...JOHN, book: 'ps', chapter: index + 1 },
      ...{ id: `b-${index}`, kind: 'bookmark', at: count - index },
    })),
  });
  const full = makeMarks(MAX_MARKS);

  it('une marque de plus la dépasse, sans pousser la plus ancienne dehors', () => {
    const next = writeNote(full, HERE, [16], 'ma note', 9999);
    expect(next.marks.at(-1)).toEqual(full.marks.at(-1));
    expect(outgrows(full, next)).toBe(true);
    expect(outgrows(makeMarks(MAX_MARKS - 1), full)).toBe(false);
  });

  it('changer une marque ou en ôter une reste permis, même au-delà', () => {
    const beyond = makeMarks(MAX_MARKS + 5);
    const [first] = beyond.marks;
    expect(outgrows(beyond, toggleBookmark(beyond, [first!], 9999))).toBe(false);
    expect(outgrows(beyond, { ...beyond, layout: 'lines' })).toBe(false);
    // Relue, elle garde tout : une ancienne marque ne s'ôte jamais.
    expect(saveAndRead(beyond).marks).toHaveLength(MAX_MARKS + 5);
  });
});

describe('choisir sa Bible', () => {
  const PAIR: BibleNotes = { ...EMPTY_NOTES, bible: 'fillion', second: 'vulgate' };

  it('la seconde passe devant : les deux s’échangent, et l’on lit encore deux Bibles', () => {
    expect(chooseBible(PAIR, 'vulgate', 'fillion')).toMatchObject({ bible: 'vulgate', second: 'fillion' });
  });

  it('une autre Bible laisse la seconde', () => {
    expect(chooseBible(PAIR, 'tours', 'fillion')).toMatchObject({ bible: 'tours', second: 'vulgate' });
  });

  it('quitter le psautier latin, qui ne se propose pas en second, ne le garde pas', () => {
    expect(chooseBible(PAIR, 'vulgate', null)).toMatchObject({ bible: 'vulgate', second: null });
  });
});

describe('dernier chapitre lu', () => {
  it('se retient ; le même chapitre ne s’écrit pas une seconde fois', () => {
    const notes = keepPlace(EMPTY_NOTES, JOHN);
    expect(notes.place).toEqual(JOHN);
    expect(keepPlace(notes, { ...JOHN })).toBe(notes);
    for (const place of [TOURS_JOHN, { ...JOHN, book: 'lc' }, { ...JOHN, chapter: 4 }]) {
      expect(keepPlace(notes, place).place).toEqual(place);
    }
  });
});

describe('enregistrement', () => {
  const FULL: BibleNotes = {
    ...{
      bible: 'tours',
      second: 'crampon',
      layout: 'lines',
      place: { bible: 'tours', book: '1co', chapter: 13 },
    },
    marks: writeNote(toggleBookmark(paint(EMPTY_NOTES, [16]), HERE, 2), HERE, [3, 16], 'ma note', 3).marks,
  };

  it('tout se relit, du plus récent au plus ancien', () => {
    expect(saveAndRead(FULL)).toEqual(FULL);
    expect(FULL.marks.map(({ kind }) => kind)).toEqual(['note', 'bookmark', 'highlight']);
  });

  it('les icônes de commentaire cachées le restent ; montrées, rien ne s’écrit de plus', () => {
    expect(saveAndRead({ ...FULL, areCommentsHidden: true }).areCommentsHidden).toBe(true);
    expect(saveAndRead({ ...FULL, areCommentsHidden: false })).toEqual(FULL);
    expect(parseBibleNotes({ areCommentsHidden: 'oui' })).toEqual(EMPTY_NOTES);
  });

  it('une marque abîmée ne fait perdre aucune des autres', () => {
    const [note, bookmark, highlight] = FULL.marks;
    const damaged = [
      ...[null, 'texte', {}, { ...note, verses: [] }, { ...note, verses: ['3'] }, { ...note, text: 3 }],
      ...[
        { ...bookmark, chapter: 0 },
        { ...bookmark, id: '../x' },
        { ...bookmark, at: 1.5 },
      ],
      ...[
        { ...highlight, color: 'noir' },
        { ...highlight, verse: -1 },
        { ...highlight, kind: 'autre' },
      ],
    ];
    const marks = damaged.flatMap((entry, index) => [
      entry,
      ...(FULL.marks[index] ? [FULL.marks[index]] : []),
    ]);
    expect(parseBibleNotes({ ...FULL, marks })).toEqual(FULL);
  });

  it.each([[null], ['texte'], [[]], [{ marks: 'x', place: 3, bible: 4, second: {}, layout: 'autre' }]])(
    'un enregistrement illisible vaut vide : %j',
    (stored) => expect(parseBibleNotes(stored)).toEqual(EMPTY_NOTES),
  );
});

it('dit dans quelles Bibles ce livre a des marques', () => {
  const notes = paint(paint(EMPTY_NOTES, [1]), [2], 'rose', [{ bible: 'crampon', book: 'ps', chapter: 110 }]);
  expect([...listMarkedBibles(notes, 'jn')]).toEqual(['fillion']);
  expect([...listMarkedBibles(notes, 'ps')]).toEqual(['crampon']);
  expect([...listMarkedBibles(notes, 'gn')]).toEqual([]);
});
