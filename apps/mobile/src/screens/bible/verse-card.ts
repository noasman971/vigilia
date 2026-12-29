/**
 * Image d'un passage à partager : une bordure de vigne, une croix, le texte à la plus grande taille qui tient, sa référence
 * et le nom de la Bible. Mesures de la maquette, pour une image de 1024 sur 1536. Pur.
 */
import { CARD_WIDTHS } from './card-widths.generated.ts';

export const CARD_SIZE = { width: 1024, height: 1536 } as const;

/** Place du texte dans chaque bordure, et ses encres. */
export const CARD_LOOKS = {
  day: { width: 590, height: 1092, text: '#1c1813', accent: '#a01c1c', soft: '#655c4c', ground: '#fdf9f0' },
  night: { width: 616, height: 1036, text: '#f7f1e4', accent: '#e0c786', soft: '#cfc3ab', ground: '#1c1813' },
} as const;

export type CardLook = keyof typeof CARD_LOOKS;

const SIZE = { largest: 92, smallest: 27 } as const;
const NAME_SIZE = { largest: 50, smallest: 30 } as const;
export const CARD_CROSS_SIZE = 62;
export const CARD_BIBLE_SIZE = 34;
export const CARD_CREDIT_SIZE = 26;
const CREDIT_LINE = 34;
const LEADING = 1.14;
/** Hauteur d'une capitale d'EB Garamond, en part du corps. */
const CAPITAL = 0.65;
/** De haut en bas : la croix, un blanc, le texte, puis la référence et le nom de la Bible. */
const GAPS = { cross: 48, underCross: 36, reference: 88, bible: 50 } as const;
const ROOM_AROUND_TEXT = 250;
const NARROWING = 6;
const UNKNOWN_WIDTH = 500;

export type CardLayout = {
  readonly textSize: number;
  readonly lines: readonly { readonly text: string; readonly y: number }[];
  readonly crossY: number;
  readonly nameSize: number;
  readonly nameY: number;
  readonly bibleY: number;
  /** Mention que la licence de cette Bible demande ; vide pour les autres. */
  readonly credit: readonly { readonly text: string; readonly y: number }[];
};

const measure = (text: string, size: number): number =>
  ([...text].reduce((total, letter) => total + (CARD_WIDTHS[letter] ?? UNKNOWN_WIDTH), 0) * size) / 1000;

function breakLines(text: string, size: number, width: number): readonly string[] {
  const lines = [''];
  // La Vulgate garde les sauts de ligne de son édition ; l'espace insécable, elle, ne coupe pas.
  for (const word of text.split(/[ \n]+/)) {
    const line = lines.at(-1) ?? '';
    const longer = line === '' ? word : `${line} ${word}`;
    if (line !== '' && measure(longer, size) > width) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** Réduit la largeur tant que le nombre de lignes ne change pas : aucun mot ne reste seul à la fin. */
function balance(text: string, size: number, width: number): readonly string[] {
  let lines = breakLines(text, size, width);
  const { length } = lines;
  for (let narrower = width - NARROWING; narrower > 0; narrower -= NARROWING) {
    const next = breakLines(text, size, narrower);
    if (next.length > length || next.some((line) => measure(line, size) > width)) return lines;
    lines = next;
  }
  return lines;
}

/**
 * Place chaque ligne, le bloc entier au milieu du cadre.
 * @returns `null` si le passage est trop long pour une image : il part alors en texte.
 */
export function layoutVerseCard(text: string, name: string, look: CardLook, credit = ''): CardLayout | null {
  const { width, height } = CARD_LOOKS[look];
  let nameSize: number = NAME_SIZE.largest;
  while (nameSize > NAME_SIZE.smallest && measure(name, nameSize) > width) nameSize -= 2;
  const creditLines = credit === '' ? [] : breakLines(credit, CARD_CREDIT_SIZE, width);
  const creditHeight = creditLines.length * CREDIT_LINE;
  const room = height - ROOM_AROUND_TEXT - creditHeight;
  for (let size: number = SIZE.largest; size >= SIZE.smallest; size -= 1) {
    const broken = breakLines(text, size, width);
    const fits =
      broken.length * size * LEADING <= room && broken.every((line) => measure(line, size) <= width);
    if (!fits) continue;
    const lines = balance(text, size, width);
    const textHeight = size * CAPITAL + (lines.length - 1) * size * LEADING;
    const block = GAPS.cross + GAPS.underCross + textHeight + GAPS.reference + GAPS.bible + creditHeight;
    const top = (CARD_SIZE.height - block) / 2;
    const first = top + GAPS.cross + GAPS.underCross + size * CAPITAL;
    const nameY = first + (lines.length - 1) * size * LEADING + GAPS.reference;
    const bibleY = nameY + GAPS.bible;
    return {
      textSize: size,
      lines: lines.map((line, index) => ({ text: line, y: first + index * size * LEADING })),
      crossY: top + GAPS.cross - 2,
      nameSize,
      nameY,
      bibleY,
      credit: creditLines.map((line, index) => ({ text: line, y: bibleY + (index + 1) * CREDIT_LINE })),
    };
  }
  return null;
}
