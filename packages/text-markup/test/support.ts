import type { Block, MarkupContext, Piece } from '../src/index.ts';
import { parseMarkup, rawOf } from '../src/index.ts';

/** Propre composé par `composeMass`. */
export const PROPER: MarkupContext = { domain: 'missa', parentheses: 'said' };
/** Ordo, préfaces, parties ajoutées. */
export const ORDO: MarkupContext = { domain: 'missa', parentheses: 'rubric' };
export const OFFICE: MarkupContext = { domain: 'horas', parentheses: 'said' };

/** Analyse, et contrôle au passage que rien n'est perdu. */
export function parse(source: string, context: MarkupContext = PROPER): Block[] {
  const blocks = parseMarkup(source, context);
  if (rawOf(blocks) !== source) throw new Error(`Texte non restitué : « ${rawOf(blocks)} »`);
  return blocks;
}

/** Seul bloc d'une ligne qui n'en fait qu'un. */
export function parseOne(source: string, context: MarkupContext = PROPER): Block {
  const [block, ...others] = parse(source, context);
  if (block === undefined || others.length > 0) throw new Error(`Un seul bloc attendu : « ${source} »`);
  return block;
}

/** Nature d'une pièce et ce qu'elle montre, ou son signe : « text:Allelúia », « cross:triple ». */
export function describePiece(piece: Piece): string {
  switch (piece.kind) {
    case 'mark':
      return `mark:${piece.mark}`;
    case 'cross':
      return `cross:${piece.cross}`;
    case 'name':
      return `name:${piece.person}`;
    case 'sign':
      return `sign:${piece.sign}`;
    case 'speaker':
      return `speaker:${piece.speaker}`;
    default:
      return `${piece.kind}:${piece.text}`;
  }
}

/** Pièces d'un bloc, marques comprises. */
export const describePieces = (block: Block): string[] => block.pieces.map(describePiece);

/** Pièces montrées d'un bloc. */
export const describeShown = (block: Block): string[] =>
  block.pieces.filter((piece) => piece.kind !== 'mark').map(describePiece);
