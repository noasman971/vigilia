/**
 * Méditations de la lectio du jour : le document « lectio/meditations » de la bibliothèque, contrôlé champ par champ, et le choix
 * de celle d'un jour. Aucun mot n'est changé ; une méditation incomplète est laissée de côté. Pur.
 */
import type { DayMeditation, Reflection, VerseExcerpt, VerseRange } from '@vigilia/content-schema';
import type { BibleId, Library } from '../library/library-types.ts';
import {
  asChoice,
  asFields,
  asFilledList,
  asFilledText,
  asInteger,
  FieldError,
} from '../library/read-fields.ts';

/** Bible où se lisent l'évangile et ses extraits : les méditations sont écrites et contrôlées sur elle. */
export const DAY_LECTIO_BIBLE: BibleId = 'fillion';

const GOSPELS = ['mt', 'mc', 'lc', 'jn'] as const;
const REFLECTIONS = 3;

const readTexts = (value: unknown, where: string) => asFilledList(value, asFilledText, where);
const readPart = (value: unknown, where: string) =>
  value === undefined ? undefined : asFilledText(value, where);

/** Numéro d'un chapitre ou d'un verset : un ou plus. */
function readNumber(value: unknown, where: string): number {
  const number = asInteger(value, where);
  if (number < 1) throw new FieldError(where, 'numéro');
  return number;
}

function readRange(value: unknown, where: string): VerseRange {
  const { chapter, first, last } = asFields(value, where);
  const range = {
    chapter: readNumber(chapter, `${where}.chapter`),
    first: readNumber(first, `${where}.first`),
    last: readNumber(last, `${where}.last`),
  };
  if (range.last < range.first) throw new FieldError(where, 'suite de versets');
  return range;
}

function readReflection(value: unknown, where: string): Reflection {
  const { verse, text, father, question } = asFields(value, where);
  const excerpt = asFields(verse, `${where}.verse`);
  const said = asFields(father, `${where}.father`);
  const passage = asFields(said.passage, `${where}.father.passage`);
  return {
    verse: {
      chapter: readNumber(excerpt.chapter, `${where}.verse.chapter`),
      verse: readNumber(excerpt.verse, `${where}.verse.verse`),
      ...(excerpt.from === undefined ? {} : { from: readPart(excerpt.from, `${where}.verse.from`) }),
      ...(excerpt.to === undefined ? {} : { to: readPart(excerpt.to, `${where}.verse.to`) }),
    },
    text: asFilledText(text, `${where}.text`),
    father: {
      name: said.name === null ? null : asFilledText(said.name, `${where}.father.name`),
      quote: asFilledText(said.quote, `${where}.father.quote`),
      passage: {
        book: asFilledText(passage.book, `${where}.father.passage.book`),
        chapter: readNumber(passage.chapter, `${where}.father.passage.chapter`),
        verse: readNumber(passage.verse, `${where}.father.passage.verse`),
      },
    },
    question: asFilledText(question, `${where}.question`),
  };
}

function readReview(value: unknown, where: string): DayMeditation['review'] {
  if (value === null) return null;
  const { by, on } = asFields(value, where);
  return { by: asFilledText(by, `${where}.by`), on: asFilledText(on, `${where}.on`) };
}

function readMeditation(value: unknown, where: string): DayMeditation {
  const source = asFields(value, where);
  const gospel = asFields(source.gospel, `${where}.gospel`);
  const reflections = asFilledList(source.reflections, readReflection, `${where}.reflections`);
  if (reflections.length !== REFLECTIONS) throw new FieldError(`${where}.reflections`, 'trois réflexions');
  return {
    gospel: {
      book: asChoice(gospel.book, GOSPELS, `${where}.gospel.book`),
      ranges: asFilledList(gospel.ranges, readRange, `${where}.gospel.ranges`),
    },
    days: readTexts(source.days, `${where}.days`),
    title: asFilledText(source.title, `${where}.title`),
    gravure: asFilledText(source.gravure, `${where}.gravure`),
    ask: asFilledText(source.ask, `${where}.ask`),
    reflections: reflections as unknown as DayMeditation['reflections'],
    dialogue: asFilledText(source.dialogue, `${where}.dialogue`),
    resolution: asFilledText(source.resolution, `${where}.resolution`),
    review: readReview(source.review, `${where}.review`),
  };
}

/** `null` : une méditation à trous. La construction de la bibliothèque l'aurait déjà refusée. */
function tryRead(id: string, value: unknown): DayMeditation | null {
  try {
    return readMeditation(value, id);
  } catch (error) {
    if (error instanceof FieldError) return null;
    throw error;
  }
}

const NONE: readonly DayMeditation[] = [];
/** Une année de méditations se lit une fois, puis se garde avec sa bibliothèque. */
const readOnce = new WeakMap<Library, readonly DayMeditation[]>();

/** Méditations de la bibliothèque ; aucune sans la Bible où elles se lisent. */
export function readDayMeditations(library: Library | null): readonly DayMeditation[] {
  if (library === null) return NONE;
  const known = readOnce.get(library);
  if (known !== undefined) return known;
  const hasBible = library.bibles.some(({ id }) => id === DAY_LECTIO_BIBLE);
  const document = hasBible ? library.readDocument('lectio/meditations') : null;
  const read =
    typeof document !== 'object' || document === null
      ? NONE
      : Object.entries(document).flatMap(([id, value]) => tryRead(id, value) ?? []);
  readOnce.set(library, read);
  return read;
}

type Gospel = DayMeditation['gospel'];

/** Évangile d'un jour. */
export type AskedGospel = {
  /** `null` : la référence de la messe ne se lit pas. */
  readonly gospel: Gospel | null;
  /** Formulaire de la messe : « Tempora/Nat30 ». */
  readonly day: string;
  readonly date: string;
};

const isSameGospel = (one: Gospel, other: Gospel): boolean =>
  one.book === other.book &&
  one.ranges.length === other.ranges.length &&
  one.ranges.every(({ chapter, first, last }, rank) => {
    const range = other.ranges[rank];
    return range?.chapter === chapter && range.first === first && range.last === last;
  });

const DAY_MS = 86_400_000;
const WEEK = 7;

/**
 * Tour d'une date parmi `count` méditations : le jour d'après, ou le même jour la semaine d'après, en donne une autre. Sept, ou un
 * multiple de sept, reviendraient à la même chaque samedi : elles tournent par semaine.
 */
function findTurn(count: number, date: string): number {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
  return (count % WEEK === 0 ? Math.floor(day / WEEK) : day) % count;
}

/**
 * Méditation d'un jour : celle écrite pour sa messe, sinon une autre du même évangile, chacune à son tour. Jamais celle d'un autre
 * évangile. `null` : elle n'est pas encore écrite.
 */
export function chooseMeditation(
  meditations: readonly DayMeditation[],
  { gospel, day, date }: AskedGospel,
): DayMeditation | null {
  const same = meditations.filter((one) => gospel === null || isSameGospel(one.gospel, gospel));
  const own = same.filter(({ days }) => days.includes(day));
  const offered = own.length > 0 || gospel === null ? own : same;
  return offered[findTurn(offered.length, date)] ?? null;
}

/** Extrait d'un verset, à montrer seul : une majuscule au début, un point à la fin. Des mots introuvables : le verset entier. */
export function readExcerpt(verse: string, { from, to }: Pick<VerseExcerpt, 'from' | 'to'>): string {
  const start = from === undefined ? 0 : verse.indexOf(from);
  const end = to === undefined ? verse.length : verse.indexOf(to, Math.max(0, start)) + (to?.length ?? 0);
  const isFound = start >= 0 && (to === undefined || end >= to.length + Math.max(0, start));
  const words = isFound ? verse.slice(start, end) : verse;
  const opened = words.charAt(0).toUpperCase() + words.slice(1);
  return /[.!?»…]$/u.test(opened) ? opened : `${opened.replace(/[\s,;:]+$/u, '')}.`;
}
