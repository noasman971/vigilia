/**
 * Ce que le lecteur garde dans les livres : signets, surlignages, notes. Tout reste sur le téléphone. Une marque garde des places
 * et l'empreinte du chapitre tel que son édition le donnait ; jamais un mot du livre. Pur : forme, lecture d'un enregistrement,
 * changements.
 */
import type { BookLine } from '@vigilia/content-schema';
import { isRecord, isStoredId, readStoredList } from '../../preferences/stored-json.ts';
import { isHighlightColor, isWholeNumber, MAX_MARKS, type HighlightColor } from '../bible/bible-notes.ts';
import { readLineText } from '../../books/book-texts.ts';
import type { TextSpan } from '../../books/book-passages.ts';
import { digestText } from '../../books/digest.ts';

/** Clé de l'enregistrement dans la base des préférences. */
export const BOOK_NOTES_KEY = 'book-notes.v1';

/** Un chapitre, dans une édition. */
export type EditedChapter = {
  readonly book: string;
  /** « 3.21 ». */
  readonly chapter: string;
  /** Empreinte de ce chapitre (`digestChapter`). */
  readonly edition: string;
};

type Kept = EditedChapter & {
  readonly id: string;
  /** Moment du geste, en millisecondes : le plus récent se montre d'abord. */
  readonly at: number;
};

export type BookHighlight = Kept & TextSpan & { readonly kind: 'highlight'; readonly color: HighlightColor };
/** Signet sur un chapitre entier. */
export type BookBookmark = Kept & { readonly kind: 'bookmark' };
/** Note du lecteur sur une ou plusieurs phrases. */
export type BookNote = Kept & {
  readonly kind: 'note';
  readonly spans: readonly TextSpan[];
  readonly text: string;
};
export type BookMark = BookHighlight | BookBookmark | BookNote;

/** `marks` : de la plus récente à la plus ancienne. */
export type BookNotes = { readonly marks: readonly BookMark[] };

export const EMPTY_BOOK_NOTES: BookNotes = { marks: [] };

const DIGESTS = new WeakMap<readonly BookLine[], string>();

/** Empreinte d'un chapitre. Une faute corrigée ailleurs dans le livre ne la change pas : ses marques restent à leur place. */
export function digestChapter(lines: readonly BookLine[]): string {
  const known = DIGESTS.get(lines);
  if (known !== undefined) return known;
  const digest = digestText(lines.map((line) => readLineText(line) ?? '').join('\n'));
  DIGESTS.set(lines, digest);
  return digest;
}

const isMarkId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9._-]{1,96}$/.test(value);
const isChapterId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9._-]{1,32}$/.test(value);

function readSpan(stored: unknown): TextSpan | null {
  if (!isRecord(stored)) return null;
  const { line, start, end } = stored;
  const isSpan = isWholeNumber(line) && isWholeNumber(start) && isWholeNumber(end) && end > start;
  return isSpan ? { line, start, end } : null;
}

function readMark(stored: unknown): BookMark | null {
  if (!isRecord(stored)) return null;
  const { id, at, kind, book, chapter, edition, color, spans, text } = stored;
  if (!isMarkId(id) || !isWholeNumber(at)) return null;
  if (!isStoredId(book) || !isChapterId(chapter) || !isStoredId(edition)) return null;
  const kept = { id, at, book, chapter, edition };
  if (kind === 'bookmark') return { ...kept, kind };
  if (kind === 'highlight') {
    const span = readSpan(stored);
    return span !== null && isHighlightColor(color) ? { ...kept, kind, ...span, color } : null;
  }
  if (kind !== 'note' || typeof text !== 'string' || text === '' || !Array.isArray(spans)) return null;
  const read = spans.map(readSpan).filter((span) => span !== null);
  return read.length === spans.length && read.length > 0 ? { ...kept, kind, spans: read, text } : null;
}

/** Lit un enregistrement de forme inconnue ; ce qui est abîmé est laissé de côté, sans perdre le reste. */
export const parseBookNotes = (stored: unknown): BookNotes =>
  isRecord(stored) ? { marks: readStoredList(stored.marks, readMark, Infinity).kept } : EMPTY_BOOK_NOTES;

/** Vrai si un changement ajoute des marques à une réserve déjà pleine : la session le refuse. */
export const outgrowsBookNotes = (notes: BookNotes, next: BookNotes): boolean =>
  next.marks.length > MAX_MARKS && next.marks.length > notes.marks.length;

/** Pose des marques en tête ; une marque de même clé est remplacée. */
function putMarks({ marks }: BookNotes, added: readonly BookMark[]): BookNotes {
  const ids = new Set(added.map(({ id }) => id));
  return { marks: [...added, ...marks.filter(({ id }) => !ids.has(id))] };
}

/** Ôte une marque. Le même objet si elle n'y est pas. */
export const removeBookMark = (notes: BookNotes, id: string): BookNotes =>
  notes.marks.some((mark) => mark.id === id)
    ? { marks: notes.marks.filter((mark) => mark.id !== id) }
    : notes;

const isSameChapter = (one: EditedChapter, other: EditedChapter): boolean =>
  one.book === other.book && one.chapter === other.chapter;

/** Vrai si une marque de texte vaut ici : même chapitre, et même texte. Ailleurs, ses places diraient d'autres mots. */
const isHere = (place: EditedChapter, mark: BookMark): boolean =>
  isSameChapter(place, mark) && place.edition === mark.edition;

const overlaps = (one: TextSpan, other: TextSpan): boolean =>
  one.line === other.line && one.start < other.end && other.start < one.end;

const isSameSpan = (one: TextSpan, other: TextSpan): boolean =>
  one.line === other.line && one.start === other.start && one.end === other.end;

/** Un signet tient au chapitre, non à son texte : une faute corrigée ne le perd pas. */
const isBookmarkOf = (place: EditedChapter, mark: BookMark): boolean =>
  mark.kind === 'bookmark' && isSameChapter(place, mark);

export const hasBookBookmark = ({ marks }: BookNotes, place: EditedChapter): boolean =>
  marks.some((mark) => isBookmarkOf(place, mark));

/** Pose le signet d'un chapitre, ou l'ôte. */
export function toggleBookBookmark(notes: BookNotes, place: EditedChapter, at: number): BookNotes {
  if (hasBookBookmark(notes, place)) {
    return { marks: notes.marks.filter((mark) => !isBookmarkOf(place, mark)) };
  }
  return putMarks(notes, [{ ...place, id: `b-${place.book}-${place.chapter}`, kind: 'bookmark', at }]);
}

/** Surlignages d'un chapitre, le plus récent d'abord. */
export const listBookHighlights = ({ marks }: BookNotes, place: EditedChapter): readonly BookHighlight[] =>
  marks.filter((mark): mark is BookHighlight => mark.kind === 'highlight' && isHere(place, mark));

/** Couleur que tous ces passages ont en entier, ou `null`. */
export function findSharedBookColor(
  highlights: readonly BookHighlight[],
  spans: readonly TextSpan[],
): HighlightColor | null {
  const colors = spans.map(
    ({ line, start, end }) =>
      highlights.find((mark) => mark.line === line && mark.start <= start && mark.end >= end)?.color ?? null,
  );
  const [first = null] = colors;
  return colors.every((color) => color === first) ? first : null;
}

/** Surligne des passages ; les ôte s'ils ont déjà tous cette couleur. */
export function toggleBookHighlight(
  notes: BookNotes,
  place: EditedChapter,
  spans: readonly TextSpan[],
  color: HighlightColor,
  at: number,
): BookNotes {
  const former = listBookHighlights(notes, place);
  // Une phrase n'a qu'une couleur.
  const dropped = new Set(
    former.filter((mark) => spans.some((span) => overlaps(mark, span))).map(({ id }) => id),
  );
  const cleared = { marks: notes.marks.filter(({ id }) => !dropped.has(id)) };
  if (findSharedBookColor(former, spans) === color) return cleared;
  return putMarks(
    cleared,
    spans.map(({ line, start, end }) => ({
      ...{ ...place, id: `h-${place.book}-${place.chapter}-${place.edition}-${line}-${start}` },
      ...{ kind: 'highlight', line, start, end, color, at },
    })),
  );
}

/** Notes d'un chapitre. */
export const listBookNotes = ({ marks }: BookNotes, place: EditedChapter): readonly BookNote[] =>
  marks.filter((mark): mark is BookNote => mark.kind === 'note' && isHere(place, mark));

/** Note écrite sur ces passages, et sur eux seuls. */
export const findBookNote = (
  notes: BookNotes,
  place: EditedChapter,
  spans: readonly TextSpan[],
): BookNote | null =>
  listBookNotes(notes, place).find(
    (note) =>
      note.spans.length === spans.length &&
      note.spans.every((span, index) => {
        const other = spans[index];
        return other !== undefined && isSameSpan(span, other);
      }),
  ) ?? null;

/** Note qui couvre tous ces passages : une seule phrase d'une note déjà écrite suffit pour la rouvrir. */
export const findCoveringBookNote = (
  notes: BookNotes,
  place: EditedChapter,
  spans: readonly TextSpan[],
): BookNote | null =>
  listBookNotes(notes, place).find((note) =>
    spans.every((span) => note.spans.some((noted) => overlaps(noted, span))),
  ) ?? null;

/** Écrit la note de ces passages, à la place de celle qu'ils avaient. Vide, elle s'efface. */
export function writeBookNote(
  notes: BookNotes,
  place: EditedChapter,
  spans: readonly TextSpan[],
  typed: string,
  at: number,
): BookNotes {
  const text = typed.trim();
  const former = findBookNote(notes, place, spans);
  if (text === '') return former === null ? notes : removeBookMark(notes, former.id);
  const id = former?.id ?? `n-${place.book}-${place.chapter}-${at.toString(36)}`;
  return putMarks(notes, [{ ...place, id, kind: 'note', spans, text, at }]);
}
