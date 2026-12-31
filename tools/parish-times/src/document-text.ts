/** D'un bulletin en PDF à des lignes de texte. Deux colonnes ne se mélangent pas : chaque ligne suit celle qui est juste au-dessus d'elle. */
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PageLine } from './types.ts';

/** Un bulletin tient en quelques pages ; le reste est un livret. */
const MOST_PAGES = 8;
const PATIENCE_MS = 30_000;
/** En hauteurs de lettre : blanc qui sépare deux colonnes, et saut qui sépare deux paragraphes. */
const GAPS = { column: 1.6, paragraph: 2.4 } as const;

type Cell = {
  text: string;
  readonly left: number;
  right: number;
  /** Du bas de la page, comme dans un PDF. */
  readonly base: number;
  readonly height: number;
};

type Piece = {
  readonly str: string;
  readonly transform: readonly number[];
  readonly width: number;
  readonly height: number;
};

/** Morceaux d'une même ligne, réunis tant qu'aucun grand blanc ne les sépare. */
function joinPieces(pieces: readonly Piece[]): Cell[] {
  const cells: Cell[] = [];
  const sorted = pieces
    .filter(({ str }) => str.trim() !== '')
    .map(({ str, transform, width, height }) => ({
      ...{ text: str, left: transform[4] ?? 0, base: Math.round(transform[5] ?? 0) },
      ...{ right: (transform[4] ?? 0) + width, height: height || 10 },
    }))
    .sort((one, other) => other.base - one.base || one.left - other.left);
  for (const piece of sorted) {
    const last = cells.at(-1);
    const gap = last === undefined ? Infinity : piece.left - last.right;
    const isSameLine = last !== undefined && Math.abs(last.base - piece.base) < last.height / 2;
    if (last === undefined || !isSameLine || gap > GAPS.column * piece.height || gap < -piece.height) {
      cells.push({ ...piece });
      continue;
    }
    last.text += gap > piece.height / 6 && !last.text.endsWith(' ') ? ` ${piece.text}` : piece.text;
    last.right = Math.max(last.right, piece.right);
  }
  return cells;
}

const isOver = (above: Cell, below: Cell): boolean => {
  const shared = Math.min(above.right, below.right) - Math.max(above.left, below.left);
  const drop = above.base - below.base;
  return shared > 0 && drop > 0 && drop <= GAPS.paragraph * Math.max(above.height, below.height);
};

/** Suit chaque colonne de haut en bas. Un titre vide sépare deux suites : l'une ne donne pas ses heures à l'autre. */
export function orderCells(pieces: readonly Piece[]): PageLine[] {
  const flows: Cell[][] = [];
  for (const cell of joinPieces(pieces)) {
    const flow = flows.find((own) => isOver(own.at(-1) as Cell, cell));
    if (flow === undefined) flows.push([cell]);
    else flow.push(cell);
  }
  return flows.flatMap((flow) => [
    { text: '', isHeading: true },
    ...flow.map(({ text }) => ({
      text: text.replace(/\s+/gu, ' ').normalize('NFC').trim(),
      isHeading: false,
    })),
  ]);
}

/** @returns aucune ligne si le document est illisible, protégé ou fait d'images. */
export async function readDocumentLines(bytes: Uint8Array): Promise<PageLine[]> {
  const task = getDocument({
    ...{ data: Uint8Array.from(bytes), verbosity: VerbosityLevel.ERRORS },
    ...{ isEvalSupported: false, useSystemFonts: false, disableFontFace: true },
  });
  // Un document mal fait peut ne jamais finir.
  const timer = setTimeout(() => void task.destroy(), PATIENCE_MS);
  try {
    const document = await task.promise;
    const lines: PageLine[] = [];
    for (let number = 1; number <= Math.min(document.numPages, MOST_PAGES); number++) {
      const { items } = await (await document.getPage(number)).getTextContent();
      lines.push(...orderCells(items.filter((item) => 'str' in item)));
    }
    return lines;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
    await task.destroy();
  }
}
