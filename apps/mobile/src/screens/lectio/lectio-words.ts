/** Mots et calculs de la lectio divina : noms des passages, plan par livres. Pur. */
import type { LectioPlan, Passage } from '../../companion/texts.ts';
import type { Book, BookId } from '../../library/library-types.ts';
import { nameBook, nameChapter } from '../bible/reference.ts';
import { PSALMS } from '../bible/shelf.ts';

export const LECTIO_STEPS = ['Lire', 'Méditer', 'Prier', 'Contempler'] as const;

/** Conseils des quatre temps, sur la page du plan. */
export const LECTIO_COUNSELS = [
  { title: 'Lire', text: 'Lentement, jusqu’au verset qui vous arrête.' },
  { title: 'Méditer', text: 'Le relire, et chercher ce qu’il vous dit.' },
  { title: 'Prier', text: 'Répondre à Dieu avec vos mots.' },
  { title: 'Contempler', text: 'Rester en silence devant lui.' },
] as const;

export const MEDITATION_QUESTIONS = [
  { title: 'Que dit ce passage ?', text: 'Relisez-le, mot après mot.' },
  { title: 'Que me dit-il, aujourd’hui ?', text: 'Un mot suffit, gardez-le.' },
  { title: 'Qu’est-ce qu’il me demande ?', text: 'Une chose simple, à faire aujourd’hui.' },
] as const;

/** Ce qu'est la lectio, avant le premier jour. Un plan peut laisser les psaumes à l'office : la phrase le dit. */
export function presentPlan({ days }: LectioPlan): string {
  const hasPsalms = days.some(({ passages }) => passages.some(({ book }) => book === PSALMS));
  const whole = `En ${days.length} jours, toute la Bible est lue`;
  return [
    'Prier avec la Bible : un passage de l’Ancien Testament, un chapitre du Nouveau, puis le silence.',
    hasPsalms ? `${whole}, psaumes compris.` : `${whole}. Les psaumes sont dans les heures de l’office.`,
  ].join(' ');
}

export type BookFinder = (id: BookId) => Book | undefined;

/** « Genèse 1 à 4 », « Tobie 1 et 2 », « Psaumes 9 à 16 ». */
export function namePassage({ book: id, first, last }: Passage, findBook: BookFinder): string {
  const book = findBook(id);
  if (book === undefined) return '';
  if (last === first) return nameChapter(book, first);
  const name = id === PSALMS ? 'Psaumes' : nameBook(book);
  return `${name} ${first}${last === first + 1 ? ' et ' : ' à '}${last}`;
}

export type LectioDay = {
  readonly old: readonly Passage[];
  /** Un chapitre du Nouveau Testament. */
  readonly new: Passage;
  readonly gravure: string;
  readonly minutes: number;
};

/** Jour du plan, de 1 à 260 ; `null` hors du plan. */
export function readLectioDay(plan: LectioPlan | null, day: number): LectioDay | null {
  const found = plan?.days[day - 1];
  const last = found?.passages.at(-1);
  if (found === undefined || last === undefined) return null;
  const { gravure, minutes, passages } = found;
  return { old: passages.slice(0, -1), new: last, gravure, minutes };
}

export const nameOldPassages = ({ old }: LectioDay, findBook: BookFinder): string =>
  old.map((passage) => namePassage(passage, findBook)).join(', ');

export type LectioGroup = {
  readonly books: readonly BookId[];
  readonly first: number;
  readonly last: number;
};

const GOSPELS: ReadonlySet<BookId> = new Set(['mt', 'mc', 'lc', 'jn']);
/** Un livre court se joint au précédent tant que le groupe reste court. */
const SHORT = { book: 7, group: 13 } as const;

/** Jours du plan, groupés par livre du Nouveau Testament. */
export function groupLectioDays(plan: LectioPlan): readonly LectioGroup[] {
  const runs: { book: BookId; first: number; last: number }[] = [];
  plan.days.forEach(({ passages }, index) => {
    const book = passages.at(-1)?.book ?? '';
    const run = runs.at(-1);
    if (run?.book === book) run.last = index + 1;
    else runs.push({ book, first: index + 1, last: index + 1 });
  });
  const groups: { books: BookId[]; first: number; last: number }[] = [];
  for (const { book, first, last } of runs) {
    const group = groups.at(-1);
    const joins =
      group !== undefined &&
      last - first < SHORT.book &&
      group.last - group.first < SHORT.group &&
      !GOSPELS.has(book) &&
      !GOSPELS.has(group.books[0] ?? '');
    if (joins) {
      group.books.push(book);
      group.last = last;
    } else groups.push({ books: [book], first, last });
  }
  return groups;
}

/** « 1 Timothée, 2 Timothée », ou « Tite à Jude ». */
export function nameGroup({ books }: LectioGroup, findBook: BookFinder): string {
  const names = books.map((id) => {
    const book = findBook(id);
    return book === undefined ? id : nameBook(book);
  });
  return names.length > 2 ? `${names[0]} à ${names.at(-1)}` : names.join(', ');
}

/** Verset gardé : « jn|1|14 ». */
export const writeKeptVerse = (book: BookId, chapter: number, verse: number): string =>
  `${book}|${chapter}|${verse}`;

export function readKeptVerse(kept: string) {
  const [book = '', chapter = '1', verse = '1'] = kept.split('|');
  return { book, chapter: Number(chapter), verse: Number(verse) };
}

/** « 4:05 ». */
export const writeMinutes = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
