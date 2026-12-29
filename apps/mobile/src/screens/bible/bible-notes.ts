/**
 * Ce que le lecteur garde en lisant la Bible : la version choisie, l'endroit où il en est, ses surlignages, ses signets
 * et ses notes. Tout reste sur le téléphone. Pur : forme, lecture d'un enregistrement, changements. Aucun texte biblique
 * n'y est copié.
 */
import type { BibleId, BookId } from '../../library/library-types.ts';
import { isRecord, isStoredId, readStoredList } from '../../preferences/stored-json.ts';
import type { ChapterPlace } from './chapter-match.ts';

/** Clé de l'enregistrement dans la base des préférences. */
export const BIBLE_NOTES_KEY = 'bible-notes.v2';

export const HIGHLIGHT_COLORS = ['gold', 'azure', 'green', 'rose', 'purple'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** `flow` : les versets à la suite, en alinéas ; `lines` : un par ligne. */
export type VerseLayout = 'flow' | 'lines';

/** La marque garde la Bible où elle a été posée : ses numéros sont les siens. */
type Kept = ChapterPlace & {
  readonly id: string;
  /** Moment du geste, en millisecondes : le plus récent se montre d'abord. */
  readonly at: number;
};

export type Highlight = Kept & {
  readonly kind: 'highlight';
  readonly verse: number;
  readonly color: HighlightColor;
};
/** Signet sur un chapitre entier. */
export type Bookmark = Kept & { readonly kind: 'bookmark' };
/** Note du lecteur sur un ou plusieurs versets. */
export type VerseNote = Kept & {
  readonly kind: 'note';
  readonly verses: readonly number[];
  readonly text: string;
};
export type BibleMark = Highlight | Bookmark | VerseNote;

export type BibleNotes = {
  /** Bible choisie ; `null` : aucun choix, la première. */
  readonly bible: BibleId | null;
  /** Seconde Bible, lue sous la première ; `null` : aucune. */
  readonly second: BibleId | null;
  readonly layout: VerseLayout;
  /** Vrai : le texte se lit sans les icônes de commentaire. Le commentateur choisi, lui, reste dans `Diary`. */
  readonly areCommentsHidden?: boolean;
  /** Dernier chapitre lu. */
  readonly place: ChapterPlace | null;
  /** Du plus récent au plus ancien. */
  readonly marks: readonly BibleMark[];
};

/** Chapitres où une marque vaut (`listSamePlaces`) ; une marque neuve va au premier, celui qu'on lit. */
export type Places = readonly [ChapterPlace, ...ChapterPlace[]];

export const MAX_NOTE = 2000;
/** Au-delà, une marque de plus est refusée (`outgrows`). Une marque posée, elle, ne s'ôte jamais pour faire de la place. */
export const MAX_MARKS = 3000;

export const EMPTY_NOTES: BibleNotes = { bible: null, second: null, layout: 'flow', place: null, marks: [] };

/** Vrai pour un rang ou un numéro. */
export const isWholeNumber = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;
export const isHighlightColor = (value: unknown): value is HighlightColor =>
  (HIGHLIGHT_COLORS as readonly unknown[]).includes(value);

function readPlace({ bible, book, chapter }: Readonly<Record<string, unknown>>): ChapterPlace | null {
  const isPlace = isStoredId(bible) && isStoredId(book) && isWholeNumber(chapter) && chapter > 0;
  return isPlace ? { bible, book, chapter } : null;
}

function readMark(stored: unknown): BibleMark | null {
  if (!isRecord(stored)) return null;
  const { id, at, kind, verse, color, verses, text } = stored;
  const place = readPlace(stored);
  if (place === null || !isStoredId(id) || !isWholeNumber(at)) return null;
  const kept = { id, at, ...place };
  if (kind === 'bookmark') return { ...kept, kind };
  if (kind === 'highlight') {
    return isWholeNumber(verse) && isHighlightColor(color) ? { ...kept, kind, verse, color } : null;
  }
  if (kind !== 'note' || typeof text !== 'string' || text === '') return null;
  if (!Array.isArray(verses) || verses.length === 0 || !verses.every(isWholeNumber)) return null;
  return { ...kept, kind, verses, text };
}

/** Lit un enregistrement de forme inconnue ; ce qui est abîmé est laissé de côté, sans perdre le reste. */
export function parseBibleNotes(stored: unknown): BibleNotes {
  if (!isRecord(stored)) return EMPTY_NOTES;
  const { bible, second, layout, areCommentsHidden, place, marks } = stored;
  return {
    bible: isStoredId(bible) ? bible : null,
    second: isStoredId(second) ? second : null,
    layout: layout === 'lines' ? 'lines' : 'flow',
    ...(areCommentsHidden === true && { areCommentsHidden }),
    place: isRecord(place) ? readPlace(place) : null,
    marks: readStoredList(marks, readMark, Infinity).kept,
  };
}

/** Pose des marques en tête ; une marque de même clé est remplacée. */
function putMarks(notes: BibleNotes, added: readonly BibleMark[]): BibleNotes {
  const ids = new Set(added.map(({ id }) => id));
  const others = notes.marks.filter(({ id }) => !ids.has(id));
  return { ...notes, marks: [...added, ...others] };
}

/** Vrai si un changement ajoute des marques à une réserve déjà pleine : la session le refuse. */
export const outgrows = (notes: BibleNotes, next: BibleNotes): boolean =>
  next.marks.length > MAX_MARKS && next.marks.length > notes.marks.length;

const dropMarks = (notes: BibleNotes, isDropped: (mark: BibleMark) => boolean): BibleNotes => ({
  ...notes,
  marks: notes.marks.filter((mark) => !isDropped(mark)),
});

const makeId = (kind: 'h' | 'b' | 'n', { bible, book, chapter }: ChapterPlace, end: string | number) =>
  `${kind}-${bible}-${book}-${chapter}-${end}`;

/** Clé d'un surlignage : un verset n'a qu'une couleur. */
export const makeHighlightId = (place: ChapterPlace, verse: number): string => makeId('h', place, verse);
export const makeBookmarkId = (place: ChapterPlace): string => makeId('b', place, 0);
export const makeNoteId = (place: ChapterPlace, at: number): string => makeId('n', place, at.toString(36));

const isSamePlace = (one: ChapterPlace, other: ChapterPlace): boolean =>
  one.bible === other.bible && one.book === other.book && one.chapter === other.chapter;

/** Vrai si une marque est posée à l'un de ces endroits. */
const isIn = (places: Places, mark: BibleMark): boolean => places.some((place) => isSamePlace(place, mark));

/**
 * Choisit la Bible. Choisir la seconde échange les deux.
 * @param former Bible quittée ; `null` si elle ne se propose pas (psautier latin).
 */
export function chooseBible(notes: BibleNotes, bible: BibleId, former: BibleId | null): BibleNotes {
  return { ...notes, bible, second: notes.second === bible ? former : notes.second };
}

/** Retient le chapitre ouvert. Rend le même objet s'il l'était déjà. */
export const keepPlace = (notes: BibleNotes, place: ChapterPlace): BibleNotes =>
  notes.place !== null && isSamePlace(notes.place, place) ? notes : { ...notes, place };

/** Bibles où le lecteur a posé des marques dans ce livre. */
export const listMarkedBibles = ({ marks }: BibleNotes, book: BookId): ReadonlySet<BibleId> =>
  new Set(marks.filter((mark) => mark.book === book).map(({ bible }) => bible));

export const hasBookmark = ({ marks }: BibleNotes, places: Places): boolean =>
  marks.some((mark) => mark.kind === 'bookmark' && isIn(places, mark));

/** Pose le signet d'un chapitre, ou l'ôte, où qu'il ait été posé. */
export function toggleBookmark(notes: BibleNotes, places: Places, at: number): BibleNotes {
  if (hasBookmark(notes, places)) {
    return dropMarks(notes, (mark) => mark.kind === 'bookmark' && isIn(places, mark));
  }
  const [here] = places;
  return putMarks(notes, [{ ...here, id: makeBookmarkId(here), kind: 'bookmark', at }]);
}

const isHighlightOf = (places: Places, verses: readonly number[], mark: BibleMark): boolean =>
  mark.kind === 'highlight' && verses.includes(mark.verse) && isIn(places, mark);

/** Couleur de chaque verset surligné, par numéro. La plus récente l'emporte. */
export function listHighlights({ marks }: BibleNotes, places: Places): ReadonlyMap<number, HighlightColor> {
  const colors = new Map<number, HighlightColor>();
  for (const mark of marks) {
    if (mark.kind === 'highlight' && !colors.has(mark.verse) && isIn(places, mark)) {
      colors.set(mark.verse, mark.color);
    }
  }
  return colors;
}

/** Surligne des versets ; les ôte s'ils ont déjà tous cette couleur. */
export function toggleHighlight(
  notes: BibleNotes,
  places: Places,
  verses: readonly number[],
  color: HighlightColor,
  at: number,
): BibleNotes {
  const painted = listHighlights(notes, places);
  // Une marque posée dans une autre Bible s'en va aussi : le verset n'a qu'une couleur.
  const cleared = dropMarks(notes, (mark) => isHighlightOf(places, verses, mark));
  if (verses.every((verse) => painted.get(verse) === color)) return cleared;
  const [here] = places;
  return putMarks(
    cleared,
    verses.map((verse) => ({
      ...here,
      ...{ id: makeHighlightId(here, verse), kind: 'highlight', verse, color, at },
    })),
  );
}

/** Notes d'un chapitre. */
export const listNotes = ({ marks }: BibleNotes, places: Places): readonly VerseNote[] =>
  marks.filter((mark): mark is VerseNote => mark.kind === 'note' && isIn(places, mark));

/** Note écrite sur ces versets, et sur eux seuls. */
export const findNote = (notes: BibleNotes, places: Places, verses: readonly number[]): VerseNote | null =>
  listNotes(notes, places).find((note) => note.verses.join() === verses.join()) ?? null;

/** Écrit la note de ces versets, à la place de celle qu'ils avaient. Vide, elle s'efface. */
export function writeNote(
  notes: BibleNotes,
  places: Places,
  verses: readonly number[],
  typed: string,
  at: number,
): BibleNotes {
  const text = typed.trim();
  const former = findNote(notes, places, verses);
  if (text === '') return former === null ? notes : dropMarks(notes, ({ id }) => id === former.id);
  const [here] = places;
  const { bible, book, chapter } = former ?? here;
  const id = former?.id ?? makeNoteId(here, at);
  return putMarks(notes, [{ id, bible, book, chapter, kind: 'note', verses, text, at }]);
}
