/**
 * Signes de l'office tels qu'ils se montrent (ADR 0010, lot L18), d'après `horas.pl` (l. 139) et
 * `horasscripts.pl` (l. 398-424) de Divinum Officium ; code écrit pour Vigilia. Seul `text` change : `raw` garde
 * le texte de la base.
 */
import type { Block, Piece } from './markup-types.ts';

/** « 4:2a » : la lettre dit où la base coupe le verset. Elle ne sert pas à qui prie. */
const dropVerseLetter = (number: string): string => number.replace(/(?<=\d)[a-z]$/, '');

/** Verset d'un psaume : numéro sans lettre, « ‡ » montré « † ». La marque de reprise est une autre pièce. */
function showVersePiece(piece: Piece): Piece {
  if (piece.kind === 'verseNumber') return { ...piece, text: dropVerseLetter(piece.text) };
  if (piece.kind === 'mediant') return { ...piece, kind: 'flexa', text: '†' };
  return piece;
}

/** Marques et reprise ne finissent pas la phrase d'une antienne : le point se met avant elles. */
const endsSentence = ({ kind }: Piece): boolean => kind !== 'mark' && kind !== 'resumption';

/** Antienne qui finit par une lettre : un point, comme DO. L'espace qui la sépare de la reprise reste après lui. */
function closeAntiphon(pieces: readonly Piece[]): readonly Piece[] {
  const index = pieces.findLastIndex((piece) => endsSentence(piece) && !/^\s*$/.test(piece.raw));
  const last = pieces[index];
  if (last?.kind !== 'text' || !/[\p{L}\p{N}]\s*$/u.test(last.text)) return pieces;
  const text = last.text.replace(/\s*$/, (space) => `.${space}`);
  return pieces.map((piece, at) => (at === index ? { ...last, text } : piece));
}

function showBlockSigns(block: Block): Block {
  if (block.kind === 'verse') return { ...block, pieces: block.pieces.map(showVersePiece) };
  if (block.kind === 'antiphon') return { ...block, pieces: closeAntiphon(block.pieces) };
  return block;
}

/**
 * Blocs d'un texte de l'office, prêts à montrer : lettres des demi-versets ôtées, « ‡ » d'un verset changé en
 * « † », point final d'une antienne qui n'en a pas.
 * @param blocks Blocs de `parseMarkup`, domaine `horas`.
 * @returns Mêmes blocs, mêmes `raw` : rien de la base ne se perd.
 */
export const showOfficeSigns = (blocks: readonly Block[]): Block[] => blocks.map(showBlockSigns);
