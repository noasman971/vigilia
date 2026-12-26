/**
 * Ce que le lecteur garde en lisant la Bible : surlignages, signets, notes, dernier psaume ouvert. Tout reste sur le
 * téléphone. Module pur : forme, lecture d'un enregistrement, changements. Aucun texte de la base n'y est copié.
 */
import { isRecord, isStoredId, readStoredList } from '../../preferences/stored-json.ts';
import { PSALM_COUNT } from './psalter.ts';

/** Clé de l'enregistrement dans la base des préférences. */
export const BIBLE_NOTES_KEY = 'bible-notes.v1';

export const HIGHLIGHT_COLORS = ['gold', 'azure', 'green', 'rose', 'purple'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

type Kept = {
  readonly id: string;
  readonly psalm: number;
  /** Moment du geste, en millisecondes : le plus récent se montre d'abord. */
  readonly at: number;
};

/** Verset surligné ; `line` : son rang dans le psaume. */
export type Highlight = Kept & {
  readonly kind: 'highlight';
  readonly line: number;
  readonly color: HighlightColor;
};
/** Signet sur un psaume entier. */
export type Bookmark = Kept & { readonly kind: 'bookmark' };
/** Note du lecteur sur un ou plusieurs versets. */
export type VerseNote = Kept & {
  readonly kind: 'note';
  readonly lines: readonly number[];
  readonly text: string;
};
export type BibleMark = Highlight | Bookmark | VerseNote;

export type BibleNotes = {
  /** Dernier psaume ouvert. */
  readonly lastPsalm: number;
  /** Du plus récent au plus ancien. */
  readonly marks: readonly BibleMark[];
};

export const MAX_NOTE = 2000;
const MAX_MARKS = 3000;

const isRank = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isPsalm = (value: unknown): value is number => isRank(value) && value >= 1 && value <= PSALM_COUNT;
const isColor = (value: unknown): value is HighlightColor =>
  (HIGHLIGHT_COLORS as readonly unknown[]).includes(value);

function readMark(stored: unknown): BibleMark | null {
  if (!isRecord(stored)) return null;
  const { id, psalm, at, kind, line, color, lines, text } = stored;
  if (!isStoredId(id) || !isPsalm(psalm) || !isRank(at)) return null;
  const kept = { id, psalm, at };
  if (kind === 'bookmark') return { ...kept, kind };
  if (kind === 'highlight') return isRank(line) && isColor(color) ? { ...kept, kind, line, color } : null;
  if (kind !== 'note' || typeof text !== 'string' || text === '') return null;
  if (!Array.isArray(lines) || lines.length === 0 || !lines.every(isRank)) return null;
  return { ...kept, kind, lines, text: text.slice(0, MAX_NOTE) };
}

/** Lit un enregistrement de forme inconnue ; ce qui est abîmé est laissé de côté, sans perdre le reste. */
export function parseBibleNotes(stored: unknown): BibleNotes {
  const { lastPsalm, marks } = isRecord(stored) ? stored : {};
  return {
    lastPsalm: isPsalm(lastPsalm) ? lastPsalm : 1,
    marks: readStoredList(marks, readMark, MAX_MARKS).kept,
  };
}

/** Pose des marques en tête ; une marque de même clé est remplacée. */
function putMarks(notes: BibleNotes, added: readonly BibleMark[]): BibleNotes {
  const ids = new Set(added.map(({ id }) => id));
  const others = notes.marks.filter(({ id }) => !ids.has(id));
  return { ...notes, marks: [...added, ...others].slice(0, MAX_MARKS) };
}

const dropMarks = (notes: BibleNotes, ids: ReadonlySet<string>): BibleNotes => ({
  ...notes,
  marks: notes.marks.filter(({ id }) => !ids.has(id)),
});

const makeHighlightId = (psalm: number, line: number) => `h-${psalm}-${line}`;
const makeBookmarkId = (psalm: number) => `b-${psalm}`;

/** Retient le psaume ouvert. Rend le même objet s'il l'était déjà. */
export const keepLastPsalm = (notes: BibleNotes, psalm: number): BibleNotes =>
  notes.lastPsalm === psalm ? notes : { ...notes, lastPsalm: psalm };

export const hasBookmark = ({ marks }: BibleNotes, psalm: number): boolean =>
  marks.some(({ id }) => id === makeBookmarkId(psalm));

/** Pose le signet d'un psaume, ou l'ôte. */
export function toggleBookmark(notes: BibleNotes, psalm: number, at: number): BibleNotes {
  const id = makeBookmarkId(psalm);
  if (hasBookmark(notes, psalm)) return dropMarks(notes, new Set([id]));
  return putMarks(notes, [{ id, kind: 'bookmark', psalm, at }]);
}

/** Couleur de chaque verset surligné d'un psaume, par rang de ligne. */
export const listHighlights = ({ marks }: BibleNotes, psalm: number): ReadonlyMap<number, HighlightColor> =>
  new Map(
    marks.flatMap((mark) =>
      mark.kind === 'highlight' && mark.psalm === psalm ? [[mark.line, mark.color] as const] : [],
    ),
  );

/** Surligne des versets ; les ôte s'ils ont déjà tous cette couleur. */
export function toggleHighlight(
  notes: BibleNotes,
  psalm: number,
  lines: readonly number[],
  color: HighlightColor,
  at: number,
): BibleNotes {
  const painted = listHighlights(notes, psalm);
  if (lines.every((line) => painted.get(line) === color)) {
    return dropMarks(notes, new Set(lines.map((line) => makeHighlightId(psalm, line))));
  }
  return putMarks(
    notes,
    lines.map((line) => ({ id: makeHighlightId(psalm, line), kind: 'highlight', psalm, line, color, at })),
  );
}

/** Notes d'un psaume. */
export const listNotes = ({ marks }: BibleNotes, psalm: number): readonly VerseNote[] =>
  marks.filter((mark): mark is VerseNote => mark.kind === 'note' && mark.psalm === psalm);

/** Note écrite sur ces versets, et sur eux seuls. */
export const findNote = (notes: BibleNotes, psalm: number, lines: readonly number[]): VerseNote | null =>
  listNotes(notes, psalm).find((note) => note.lines.join() === lines.join()) ?? null;

/** Écrit la note de ces versets, à la place de celle qu'ils avaient. Vide, elle s'efface. */
export function writeNote(
  notes: BibleNotes,
  psalm: number,
  lines: readonly number[],
  typed: string,
  at: number,
): BibleNotes {
  const text = typed.trim().slice(0, MAX_NOTE);
  const former = findNote(notes, psalm, lines);
  if (text === '') return former === null ? notes : dropMarks(notes, new Set([former.id]));
  const id = former?.id ?? `n-${psalm}-${at.toString(36)}`;
  return putMarks(notes, [{ id, kind: 'note', psalm, lines, text, at }]);
}
