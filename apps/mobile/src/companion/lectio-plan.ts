/**
 * Plan de la lectio divina : 260 jours, chacun un passage de l'Ancien Testament, puis un chapitre du Nouveau. Pur.
 *
 * - **Celui de la bibliothèque** (document « lectio »), s'il y est : ses jours, ses passages, son ordre.
 * - **Sinon, un plan calculé par l'app** d'après la Bible lue : le Nouveau Testament dans l'ordre (il a 260 chapitres), et
 *   l'Ancien, psaumes compris, dans l'ordre de la Vulgate, en parts à peu près égales.
 *
 * Le plan de la bibliothèque se suit tout entier ou pas du tout. Un jour qui manque ou qui est abîmé, un passage que la Bible
 * lue n'a pas : le plan calculé le remplace. Ôter ce seul jour décalerait les suivants, et le cahier ne garde que des numéros.
 *
 * L'avancement ne dépend pas du plan : le cahier garde le numéro du jour, les jours lus, les versets et les notes. Si la
 * bibliothèque change, la personne retrouve donc tout cela tel quel ; seuls les passages des jours changent sous leurs
 * numéros. Un chapitre déjà lu peut revenir, un autre être sauté. Un verset gardé reste à méditer, même hors du passage.
 */
import type { BibleId, Book, BookId, BookSection, Library } from '../library/library-types.ts';
import { isRecord } from '../preferences/stored-json.ts';
import { LECTIO_DAYS } from './diary.ts';
import { readLectioDocument, type LectioPlan, type LectioScenes, type Passage } from './texts.ts';

/** Un chapitre, et le nombre de ses signes. */
export type ChapterLength = { readonly book: BookId; readonly chapter: number; readonly length: number };

/** Le plan, et la Bible où il se lit. */
export type ReadingPlan = LectioPlan & { readonly bible: BibleId };

const NEW_TESTAMENT: ReadonlySet<BookSection> = new Set(['gospels', 'acts-and-letters', 'revelation']);
const PREFERRED_BIBLE = 'fillion';
/** Signes lus en une minute, sans se presser : environ 200 mots. Une estimation. */
const SIGNS_PER_MINUTE = 1100;

const isNew = ({ section }: Book): boolean => NEW_TESTAMENT.has(section);
const countSigns = (chapters: readonly ChapterLength[]): number =>
  chapters.reduce((sum, { length }) => sum + length, 0);

/**
 * Partage des chapitres en jours, sans en couper un seul : un chapitre va au jour où tombe son milieu. Chaque jour finit donc
 * à la fin de chapitre la plus proche de sa juste part.
 */
function shareByLength(chapters: readonly ChapterLength[]): readonly (readonly ChapterLength[])[] {
  const total = countSigns(chapters);
  const days = Array.from({ length: LECTIO_DAYS }, (): ChapterLength[] => []);
  let readBefore = 0;
  for (const chapter of chapters) {
    const middle = readBefore + chapter.length / 2;
    days[Math.floor((middle * LECTIO_DAYS) / total)]?.push(chapter);
    readBefore += chapter.length;
  }
  return days;
}

/** Chapitres qui se suivent, en un passage par livre. */
function toPassages(chapters: readonly ChapterLength[]): readonly Passage[] {
  const passages: Passage[] = [];
  for (const { book, chapter } of chapters) {
    const last = passages.at(-1);
    if (last?.book === book) passages[passages.length - 1] = { ...last, last: chapter };
    else passages.push({ book, first: chapter, last: chapter });
  }
  return passages;
}

/** Gravure d'un jour calculé : la première scène de ses chapitres, sinon celle du livre du Nouveau Testament. */
function chooseGravure(chapters: readonly ChapterLength[], book: Book, scenes: LectioScenes): string {
  const scene = chapters.map(({ book: id, chapter }) => scenes[`${id}|${chapter}`]).find(Boolean);
  if (scene !== undefined) return scene.gravure;
  if (book.section === 'gospels') return `ev-${book.id}`;
  return book.section === 'revelation' ? 'christ-roi' : 'apotres';
}

type PlanSources = {
  /** Livres dans l'ordre de la Vulgate. */
  readonly books: readonly Book[];
  /** Chapitres de la Bible lue, dans l'ordre de chaque livre. */
  readonly chapters: readonly ChapterLength[];
  readonly scenes: LectioScenes;
};

/**
 * Calcule un plan, pour une bibliothèque qui n'en a pas.
 * @returns `null` si la Bible n'est pas entière : le Nouveau Testament n'y a pas ses 260 chapitres, ou un jour n'aurait rien
 * de l'Ancien.
 */
export function computeLectioPlan({ books, chapters, scenes }: PlanSources): LectioPlan | null {
  const listChapters = (wanted: readonly Book[]) =>
    wanted.flatMap(({ id }) => chapters.filter(({ book }) => book === id));
  const newChapters = listChapters(books.filter(isNew));
  const shares = shareByLength(listChapters(books.filter((book) => !isNew(book))));
  if (newChapters.length !== LECTIO_DAYS || shares.some((share) => share.length === 0)) return null;
  const days = newChapters.flatMap((newChapter, index) => {
    const day = [...(shares[index] ?? []), newChapter];
    const book = books.find(({ id }) => id === newChapter.book);
    if (book === undefined) return [];
    return [
      {
        passages: toPassages(day),
        gravure: chooseGravure(day, book, scenes),
        minutes: Math.max(1, Math.round(countSigns(day) / SIGNS_PER_MINUTE)),
      },
    ];
  });
  return { days, scenes };
}

/**
 * Bible où se lit la lectio : celle de Fillion, sinon une autre en français. Ne lit aucun verset.
 * @returns `null` : pas de lectio dans cette bibliothèque.
 */
export function chooseLectioBible({ bibles, books }: Pick<Library, 'bibles' | 'books'>): BibleId | null {
  const newChapterCount = books.filter(isNew).reduce((sum, { chapterCount }) => sum + chapterCount, 0);
  if (newChapterCount !== LECTIO_DAYS) return null;
  const french = bibles.filter(({ language }) => language === 'fr');
  return (french.find(({ id }) => id === PREFERRED_BIBLE) ?? french[0])?.id ?? null;
}

/** L'ordre est celui de la clé de la table, sans tri ni jointure ; les livres se rangent ensuite. */
const LENGTHS_SQL = `SELECT book, chapter, SUM(LENGTH(text)) AS length FROM verses
  WHERE bible = ? GROUP BY book, chapter ORDER BY book, chapter`;

const readChapterLengths = (library: Library, bible: BibleId): readonly ChapterLength[] =>
  library.rows.all(LENGTHS_SQL, bible).map(({ book, chapter, length }) => ({
    book: String(book),
    chapter: Number(chapter),
    length: Number(length),
  }));

type PlanDays = LectioPlan['days'];
type PlanDay = PlanDays[number];

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

const isPassage = (value: unknown): value is Passage =>
  isRecord(value) &&
  typeof value.book === 'string' &&
  isCount(value.first) &&
  isCount(value.last) &&
  value.first <= value.last;

/** Au moins deux passages : l'Ancien Testament, puis le Nouveau. */
const isPlanDay = (value: unknown): value is PlanDay =>
  isRecord(value) &&
  Array.isArray(value.passages) &&
  value.passages.length > 1 &&
  value.passages.every(isPassage) &&
  typeof value.gravure === 'string' &&
  isCount(value.minutes);

const isScene = (value: unknown): value is LectioScenes[string] =>
  isRecord(value) && typeof value.gravure === 'string' && typeof value.title === 'string';

/** Gravures des chapitres ; une scène abîmée est laissée de côté, son chapitre se lit sans gravure. */
const readScenes = (stored: unknown): LectioScenes =>
  Object.fromEntries(
    Object.entries(isRecord(stored) ? stored : {}).filter((entry): entry is [string, LectioScenes[string]] =>
      isScene(entry[1]),
    ),
  );

/** Livre, et son dernier chapitre dans la Bible lue ; 0 si elle ne l'a pas. */
type ReadBook = Book & { readonly lastChapter: number };

/** Une recherche par livre dans la clé de la table : aucun verset n'est lu. */
const LAST_CHAPTERS_SQL = `SELECT id, (SELECT MAX(chapter) FROM verses WHERE bible = ? AND book = books.id)
  AS last_chapter FROM books`;

function readBooks(library: Library, bible: BibleId): ReadonlyMap<BookId, ReadBook> {
  const rows = library.rows.all(LAST_CHAPTERS_SQL, bible);
  const lastChapters = new Map(rows.map((row) => [String(row.id), Number(row.last_chapter ?? 0)]));
  return new Map(
    library.books.map((book) => [book.id, { ...book, lastChapter: lastChapters.get(book.id) ?? 0 }]),
  );
}

/**
 * Passage dans la Bible lue. Une Bible traduite de l'hébreu coupe Joël en quatre chapitres et Malachie en trois, la Vulgate
 * en trois et en quatre : un passage qui finit le livre le finit aussi dans cette Bible.
 * @returns `null` si elle ne l'a pas.
 */
function fitPassage(passage: Passage, { chapterCount, lastChapter }: ReadBook): Passage | null {
  const last = passage.last === chapterCount ? lastChapter : passage.last;
  return passage.first <= last && last <= lastChapter ? { ...passage, last } : null;
}

/** Jour dans la Bible lue, ou `null` : un passage y manque, ou n'est pas dans le bon Testament. */
function fitDay(day: PlanDay, books: ReadonlyMap<BookId, ReadBook>): PlanDay | null {
  const passages = day.passages.flatMap((passage, index) => {
    const book = books.get(passage.book);
    const isLast = index === day.passages.length - 1;
    return book === undefined || isNew(book) !== isLast ? [] : (fitPassage(passage, book) ?? []);
  });
  return passages.length === day.passages.length ? { ...day, passages } : null;
}

/** Jours du plan de la bibliothèque, dans la Bible lue ; `null` s'il en manque un seul. */
function fitDays(stored: unknown, library: Library, bible: BibleId): PlanDays | null {
  if (!Array.isArray(stored) || stored.length !== LECTIO_DAYS || !stored.every(isPlanDay)) return null;
  const books = readBooks(library, bible);
  const days = stored.flatMap((day) => fitDay(day, books) ?? []);
  return days.length === stored.length ? days : null;
}

function readPlan(library: Library): ReadingPlan | null {
  const bible = chooseLectioBible(library);
  if (bible === null) return null;
  const { days: stored, scenes: storedScenes } = readLectioDocument(library);
  const scenes = readScenes(storedScenes);
  const days = stored === undefined ? null : fitDays(stored, library, bible);
  if (days !== null) return { days, scenes, bible };
  if (stored !== undefined) console.warn('Plan de lectio divina inutilisable : l’app en calcule un.');
  const plan = computeLectioPlan({
    ...{ books: library.books, scenes },
    chapters: readChapterLengths(library, bible),
  });
  return plan === null ? null : { ...plan, bible };
}

/** Plan de chaque bibliothèque ouverte : lu une fois. Le calculer lit la longueur de tous les versets. */
const plans = new WeakMap<Library, ReadingPlan | null>();

/**
 * Plan de lecture de cette bibliothèque : le sien, sinon celui que l'app calcule.
 * @returns `null` si elle n'a pas de Bible en français, ou si aucun plan ne tient dans cette Bible.
 */
export function getLectioPlan(library: Library | null): ReadingPlan | null {
  if (library === null) return null;
  const known = plans.get(library);
  if (known !== undefined) return known;
  const plan = readPlan(library);
  plans.set(library, plan);
  return plan;
}
