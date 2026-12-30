/**
 * Un volume d'Internet Archive : les images de ses pages, et la lecture automatique que le site en a faite (« _djvu.xml » : chaque mot, avec sa place sur
 * la page). La recette dit quelles pages prendre et où le texte y commence et y finit : le titre courant, le numéro de page et les notes restent dehors.
 * La place d'une ligne dit le reste : en retrait, elle ouvre un alinéa ; au milieu, c'est un titre. Pur.
 */
import type { SourceBlock } from './wikisource-html.ts';

/** Une page du fichier, et la bande où est le texte, en points de son image, du haut vers le bas. */
export type ArchiveLeaf = readonly [leaf: number, top: number, bottom: number];

export type ArchiveVolume = {
  /** Son nom sur le site : « gdidahtnibpostl00didagoog ». */
  readonly item: string;
  /** Nom de ses fichiers ; absent : le même. */
  readonly file?: string;
  readonly leaves: readonly ArchiveLeaf[];
  /** Ce qu'une ligne au milieu doit être pour ouvrir un chapitre ou une partie. */
  readonly heading: RegExp;
  /** Mots à trait d'union que le livre coupe à ce trait, au bout d'une ligne : ils le gardent. Les autres se recollent sans lui. */
  readonly hyphenated: readonly string[];
};

export const describeArchiveUrl = ({ item, file = item }: ArchiveVolume): string =>
  `https://archive.org/download/${item}/${file}_djvu.xml`;

type Word = {
  readonly text: string;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};
type Line = {
  readonly text: string;
  readonly left: number;
  readonly right: number;
  /** Milieu de sa hauteur. */
  readonly middle: number;
  readonly height: number;
};

const PAGE = /<OBJECT [^>]*?usemap="[^"]*_(\d+)\.djvu".*?<\/OBJECT>/gsu;
const LINE = /<LINE>(.*?)<\/LINE>/gsu;
/** Gauche, bas, droite, haut. */
const WORD = /<WORD coords="(\d+),(\d+),(\d+),(\d+)[^"]*"[^>]*>([^<]*)<\/WORD>/gu;
const SIGNS: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Le site écrit parfois un signe deux fois codé : « &amp;apos; ». */
const readSigns = (text: string): string => {
  const read = text.replace(/&(\w+);/gu, (sign, name: string) => SIGNS[name] ?? sign);
  return read === text ? text : readSigns(read);
};

const readWords = (line: string): readonly Word[] =>
  [...line.matchAll(WORD)].map(([, left, bottom, right, top, text = '']) => ({
    text: readSigns(text),
    left: Number(left),
    right: Number(right),
    top: Number(top),
    bottom: Number(bottom),
  }));

/** Le nombre qui a cette part des autres sous lui. */
const pickAt = (numbers: readonly number[], share: number): number =>
  numbers.toSorted((one, other) => one - other)[Math.floor((numbers.length - 1) * share)] ?? 0;

const middleOf = (numbers: readonly number[]): number => pickAt(numbers, 0.5);

function writeLine(words: readonly Word[]): Line {
  const ordered = words.toSorted((one, other) => one.left - other.left);
  return {
    text: ordered.map(({ text }) => text).join(' '),
    left: Math.min(...words.map(({ left }) => left)),
    right: Math.max(...words.map(({ right }) => right)),
    middle: middleOf(words.map(({ top, bottom }) => (top + bottom) / 2)),
    height: middleOf(words.map(({ top, bottom }) => bottom - top)),
  };
}

/** Lignes d'une page, de haut en bas ; celles que le site a coupées en deux se recousent. */
function listLines(page: string): readonly Line[] {
  const groups: { words: readonly Word[]; line: Line }[] = [];
  const found = [...page.matchAll(LINE)]
    .map(([, line = '']) => readWords(line))
    .filter((words) => words.length > 0)
    .map((words) => ({ words, line: writeLine(words) }))
    .toSorted((one, other) => one.line.middle - other.line.middle);
  for (const { words, line } of found) {
    const last = groups.at(-1);
    const isSameRow =
      last !== undefined &&
      line.middle - last.line.middle < Math.min(line.height, last.line.height) / 2 &&
      (line.left >= last.line.right || line.right <= last.line.left);
    if (isSameRow) {
      const all = [...last.words, ...words];
      groups[groups.length - 1] = { words: all, line: writeLine(all) };
    } else groups.push({ words, line });
  }
  return groups.map(({ line }) => line);
}

/** Bords du texte, d'après les lignes longues de la page, notes comprises. */
function findMargins(lines: readonly Line[]): { readonly left: number; readonly right: number } {
  const widest = Math.max(...lines.map(({ left, right }) => right - left));
  const long = lines.filter(({ left, right }) => right - left > widest * 0.85);
  // Le quart, et non le milieu : une page courte a parfois autant de débuts d'alinéa que de lignes pleines.
  return {
    left: pickAt(
      long.map(({ left }) => left),
      0.25,
    ),
    right: pickAt(
      long.map(({ right }) => right),
      0.75,
    ),
  };
}

/** Retrait, en part de la largeur du texte : au-delà du premier, un alinéa s'ouvre ; au-delà du second, des deux côtés, la ligne est au milieu. */
const INDENT = { paragraph: 0.025, centered: 0.1 } as const;

/** Appel de note : « (1) », que le site lit parfois « (l) » ou « (1 ) ». */
const NOTE_CALL = / ?\((?:\d{1,2}|l) ?\)/gu;

/** Signes du livre imprimé, sans toucher à un mot : apostrophe, trait d'union sans blanc, espace insécable devant « ; » ou dans les guillemets. */
const setSigns = (text: string): string =>
  text
    .replace(NOTE_CALL, '')
    .replaceAll("'", '’')
    .replace(/ +/gu, ' ')
    .replace(/(?<=\p{L}) ?- ?(?=\p{L})/gu, '-')
    .replace(/ (?=[,.)])/gu, '')
    .replace(/ ?([;:!?»])/gu, '\u00a0$1')
    .replace(/« ?/gu, '«\u00a0')
    .trim();

const CUT_WORD = /([\p{L}’'-]*\p{L}) ?[-–—]$/u;
const FIRST_WORD = /^[\p{L}’'-]+/u;

/** Met une ligne au bout d'une autre, et recolle le mot que l'imprimeur a coupé. */
function joinLine(text: string, next: string, hyphenated: readonly string[]): string {
  const start = CUT_WORD.exec(text)?.[1];
  const end = FIRST_WORD.exec(next)?.[0];
  if (start === undefined || end === undefined) return `${text} ${next}`;
  const isKept = hyphenated.includes(`${start}-${end}`.replaceAll("'", '’'));
  return `${text.replace(/ ?[-–—]$/u, isKept ? '-' : '')}${next}`;
}

/** @throws Réponse qui n'est pas ce volume, page absente, ou page sans texte dans sa bande. */
export function readArchiveVolume(answer: unknown, volume: ArchiveVolume): readonly SourceBlock[] {
  const { item, leaves, heading, hyphenated } = volume;
  if (typeof answer !== 'string') throw new Error(`${item} : réponse illisible.`);
  const pages = new Map([...answer.matchAll(PAGE)].map(([page, leaf]) => [Number(leaf), page]));
  const blocks: SourceBlock[] = [];
  let isOpen = false;
  for (const [leaf, top, bottom] of leaves) {
    const page = pages.get(leaf);
    if (page === undefined) throw new Error(`${item} : page ${leaf} absente de la réponse.`);
    const all = listLines(page);
    const lines = all.filter(({ middle }) => middle > top && middle < bottom);
    if (lines.length === 0) throw new Error(`${item} : page ${leaf} sans texte dans sa bande.`);
    const margins = findMargins(all);
    const width = margins.right - margins.left;
    for (const { text, left, right } of lines) {
      const indent = (left - margins.left) / width;
      const isCentered = indent > INDENT.centered && (margins.right - right) / width > INDENT.centered;
      const last = blocks.at(-1);
      if (isCentered) blocks.push({ kind: heading.test(text) ? 'heading' : 'centered', text });
      else if (!isOpen || last === undefined || indent > INDENT.paragraph)
        blocks.push({ kind: 'paragraph', text });
      else blocks[blocks.length - 1] = { ...last, text: joinLine(last.text, text, hyphenated) };
      isOpen = !isCentered;
    }
  }
  return blocks.map((block) => ({ ...block, text: setSigns(block.text) }));
}
