/** Lecture d'un bloc : le texte reçu (`rawOf`), le texte montré (`textOf`). */
import type { Block, Piece } from './markup-types.ts';

/**
 * Noms à dire à la place de `N.p` et de `N.b`, à la forme latine que le texte demande : l'ablatif au Te
 * igitur, seul endroit d'une messe composée où ils restent (le moteur a rempli l'accusatif des oraisons
 * du couronnement). Rien n'est décliné ici. Vide ou absent : « N. », comme le livre.
 */
export interface PrayerNames {
  readonly pope?: string;
  readonly bishop?: string;
}

/** Texte montré d'une pièce ; vide pour une marque. */
export function readPieceText(piece: Piece, names: PrayerNames = {}): string {
  switch (piece.kind) {
    case 'mark':
      return '';
    case 'cross':
      return '✠';
    case 'sign':
      return piece.sign === 'versicle' ? '℣. ' : '℟. ';
    case 'speaker':
      return piece.raw;
    case 'name':
      return (piece.person === 'unspecified' ? '' : names[piece.person]) || 'N.';
    default:
      return piece.text;
  }
}

/** Texte montré d'un bloc, sans le signe que sa nature appelle (℣, ℟, « S. »…). */
export const textOf = (block: Block, names: PrayerNames = {}): string =>
  block.pieces.map((piece) => readPieceText(piece, names)).join('');

/** Texte reçu, au caractère près. */
export const rawOf = (blocks: readonly Block[]): string =>
  blocks.flatMap((block) => block.pieces.map((piece) => piece.raw)).join('');
