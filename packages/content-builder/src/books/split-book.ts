/**
 * Un livre lu dans sa source, découpé en parties et en chapitres. Contrôle tout ce qui peut l'être : nombre et ordre des
 * chapitres, titres face à la table imprimée, numéros des alinéas, fin marquée du texte. Un écart arrête tout. Pur.
 */
import type { BookChapterEntry, BookLine, BookMisprint, BookPart } from '@vigilia/content-schema';
import { CUT, type SourceBlock } from './wikisource-html.ts';

export type BookPlan = {
  readonly parts: readonly {
    /** Son titre dans la source : « LIVRE PREMIER. ». */
    readonly heading: string;
    readonly name: string;
    /** Sous-titre du livre, dont seules les majuscules changent. */
    readonly title: string;
    /** Chapitres numérotés ; ce qui ouvre la partie sans numéro ne compte pas. */
    readonly chapterCount: number;
  }[];
  /** Titre de la table imprimée : elle finit le texte. */
  readonly table: string;
  /** Ligne qui finit le texte d'un chapitre : le reste, jusqu'au titre suivant, n'est pas du livre. */
  readonly endOfText: RegExp;
  /** Titres que la table imprimée change : les mots du chapitre, en minuscules. */
  readonly titles: Readonly<Record<string, string>>;
  /** Suites d'alinéas que le livre imprimé numérote de travers. */
  readonly numbering: Readonly<Record<string, readonly number[]>>;
  /** Mots que la page imprimée coupe, entiers : seul le livre sait si le trait est du mot ou de la coupure. */
  readonly cutWords: readonly string[];
};

export type SplitBook = {
  readonly parts: readonly BookPart[];
  readonly chapters: Readonly<Record<string, readonly BookLine[]>>;
  readonly misprints: readonly BookMisprint[];
};

const ROMAN_DIGITS: readonly (readonly [worth: number, digits: string])[] = [
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

function writeRoman(value: number): string {
  let rest = value;
  let roman = '';
  for (const [worth, digits] of ROMAN_DIGITS) {
    for (; rest >= worth; rest -= worth) roman += digits;
  }
  return roman;
}

/** Les mots seuls : ni majuscules, ni accents, que l'imprimeur omet sur une majuscule, ni ponctuation. */
const foldWords = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/gu, 'oe')
    .replace(/æ/gu, 'ae')
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim();

const NUMBERED_HEADING = /^CHAPITRE (PREMIER|[IVXLC]+)\s?\.?$/u;
const TABLE_ENTRY = /^CHAP\.\s?([IVXLC]+)\s?[.,:]\s?(?:—\s?)?(.+)$/iu;
/** « 1. » ; le livre imprime parfois « 4 », « 2, » ou « I. ». */
const PARAGRAPH_NUMBER = /^⟦?(?:(\d+)[.,]?|I\.) /u;

/** Titres de la table imprimée, par chapitre. */
function readTable(blocks: readonly SourceBlock[], { parts }: BookPlan): ReadonlyMap<string, string> {
  const titles = new Map<string, string>();
  let part = 0;
  let count = 0;
  for (const { kind, text } of blocks) {
    if (kind === 'heading') break;
    if (text === parts[part]?.heading) {
      part += 1;
      count = 0;
    } else if (part > 0 && kind === 'paragraph' && !/^\d+$/u.test(text)) {
      const entry = TABLE_ENTRY.exec(text);
      if (entry !== null) count += 1;
      const id = `${part}.${count}`;
      if (!titles.has(id)) titles.set(id, entry?.[2] ?? text);
    }
  }
  return titles;
}

type Section = { readonly heading: string; readonly blocks: readonly SourceBlock[] };

/** Ce qui suit chaque titre de la page. */
function listSections(blocks: readonly SourceBlock[]): Section[] {
  const sections: { heading: string; blocks: SourceBlock[] }[] = [];
  for (const block of blocks) {
    if (block.kind === 'heading') sections.push({ heading: block.text, blocks: [] });
    else sections.at(-1)?.blocks.push(block);
  }
  return sections;
}

function checkNumbering(id: string, lines: readonly BookLine[], { numbering }: BookPlan): void {
  const numbers = lines.flatMap((line) => {
    const found = typeof line === 'string' ? PARAGRAPH_NUMBER.exec(line) : null;
    return found === null ? [] : [Number(found[1] ?? 1)];
  });
  const expected = numbering[id] ?? numbers.map((_, index) => index + 1);
  if (numbers.join() !== expected.join()) {
    throw new Error(`Chapitre ${id} : alinéas numérotés ${numbers.join(', ')}.`);
  }
}

const CUT_WORD = new RegExp(`(\\p{L}+)${CUT}(\\p{L}+)`, 'gu');

/** Recolle les mots coupés. @throws Le plan n'en nomme pas un. */
const joinCutWords = (id: string, text: string, { cutWords }: BookPlan): string =>
  text.replace(CUT_WORD, (_, start: string, end: string) => {
    const word = [start + end, `${start}-${end}`].find((whole) => cutWords.includes(whole));
    if (word !== undefined) return word;
    throw new Error(`Chapitre ${id} : mot coupé par la page, « ${start}- ${end} », absent du plan.`);
  });

/** Texte d'un chapitre, sans son titre ni ce qui suit la fin du texte. */
function readChapter(id: string, blocks: readonly SourceBlock[], plan: BookPlan) {
  const end = blocks.findIndex(({ kind, text }) => kind === 'centered' && plan.endOfText.test(text));
  if (end === -1) throw new Error(`Chapitre ${id} : la fin du texte n’est pas marquée.`);
  const kept = blocks.slice(0, end);
  if (!kept.some(({ kind }) => kind === 'paragraph')) throw new Error(`Chapitre ${id} : aucun texte.`);
  const lines = kept.map(({ kind, text }): BookLine => {
    const whole = joinCutWords(id, text, plan);
    return kind === 'centered' ? { centered: whole } : whole;
  });
  checkNumbering(id, lines, plan);
  return { lines, misprints: kept.flatMap(({ misprints = [] }) => misprints) };
}

type OpenPart = { readonly name: string; readonly title: string; readonly chapters: BookChapterEntry[] };

/** Réunit les parties et leurs chapitres, dans l'ordre de la page. */
class BookSplitter {
  readonly parts: OpenPart[] = [];
  readonly chapters: Record<string, readonly BookLine[]> = {};
  readonly misprints: BookMisprint[] = [];
  readonly #plan: BookPlan;
  readonly #table: ReadonlyMap<string, string>;
  /** Chapitres numérotés de la partie ouverte. */
  #count = 0;

  constructor(plan: BookPlan, table: ReadonlyMap<string, string>) {
    this.#plan = plan;
    this.#table = table;
  }

  addSection({ heading, blocks }: Section): void {
    if (heading === this.#plan.parts[this.parts.length]?.heading) this.#openPart(blocks[0]?.text ?? '');
    else this.#addChapter(heading, blocks);
  }

  /** @throws La partie ouverte n'a pas tous ses chapitres. */
  endPart(): void {
    const planned = this.#plan.parts[this.parts.length - 1];
    if (planned === undefined || this.#count === planned.chapterCount) return;
    throw new Error(`${planned.name} : ${this.#count} chapitres, ${planned.chapterCount} attendus.`);
  }

  #openPart(printed: string): void {
    this.endPart();
    const { name, title } = this.#plan.parts[this.parts.length] ?? { name: '', title: '' };
    if (foldWords(printed) !== foldWords(title)) {
      throw new Error(`${name} : « ${printed} », « ${title} » dans le plan.`);
    }
    this.parts.push({ name, title, chapters: [] });
    this.#count = 0;
  }

  #addChapter(heading: string, blocks: readonly SourceBlock[]): void {
    const part = this.parts.at(-1);
    if (part === undefined) throw new Error(`Titre avant la première partie : ${heading}`);
    const number = this.#readNumber(part.name, heading);
    const id = `${this.parts.length}.${this.#count}`;
    if (this.chapters[id] !== undefined) {
      throw new Error(`${part.name} : « ${heading} » n’est pas à sa place.`);
    }
    // Sans numéro, le titre de la page est celui du chapitre.
    const title = this.#findTitle(id, number === null ? heading : (blocks[0]?.text ?? ''));
    const { lines, misprints } = readChapter(id, number === null ? blocks : blocks.slice(1), this.#plan);
    part.chapters.push({ id, number, title });
    this.chapters[id] = lines;
    this.misprints.push(...misprints);
  }

  #readNumber(partName: string, heading: string): string | null {
    const number = NUMBERED_HEADING.exec(heading)?.[1]?.replace('PREMIER', 'I') ?? null;
    if (number === null) return null;
    this.#count += 1;
    const expected = writeRoman(this.#count);
    if (number === expected) return number;
    throw new Error(`${partName} : « ${heading} » à la place du chapitre ${expected}.`);
  }

  /** Titre du chapitre avec ses minuscules. @throws Il n'a pas les mots du chapitre. */
  #findTitle(id: string, printed: string): string {
    const title = this.#plan.titles[id] ?? this.#table.get(id) ?? '';
    if (foldWords(printed) === foldWords(title)) return title;
    throw new Error(`Chapitre ${id} : « ${printed} », « ${title} » dans la table.`);
  }
}

/** @throws Le livre n'est pas celui que le plan décrit. */
export function splitBook(blocks: readonly SourceBlock[], plan: BookPlan): SplitBook {
  const tableStart = blocks.findIndex(({ text }) => text === plan.table);
  if (tableStart === -1) throw new Error(`Table absente : ${plan.table}`);
  const splitter = new BookSplitter(plan, readTable(blocks.slice(tableStart + 1), plan));
  for (const section of listSections(blocks.slice(0, tableStart))) splitter.addSection(section);
  splitter.endPart();
  const { parts, chapters, misprints } = splitter;
  if (parts.length !== plan.parts.length) {
    throw new Error(`${parts.length} parties, ${plan.parts.length} attendues.`);
  }
  return { parts, chapters, misprints };
}
