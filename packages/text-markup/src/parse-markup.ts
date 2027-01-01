/**
 * Des textes de la base, avec leurs marques, aux blocs à afficher. Pur : aucune donnée lue, aucun jeton
 * développé (`resolveTokens`), aucun mot changé.
 */
import type { Block, BlockKind, MarkupContext, Piece } from './markup-types.ts';
import { parseLine, type LineContent } from './parse-line.ts';

/** Natures qui peuvent continuer la ligne d'avant. Un jeton ou un titre joint disparaîtrait dans le texte. */
const CONTINUING_KINDS: ReadonlySet<BlockKind> = new Set([
  'text',
  'rubric',
  'consecration',
  'verse',
  'response',
  'versicle',
]);

/** Vrai pour une Passion : « J. » (le Christ) et « C. » (le chroniqueur) dans la même section. */
const isPassionText = (source: string): boolean =>
  // Presque aucun texte n'a ces deux mots : les chercher d'abord évite deux motifs sur tout le missel.
  source.includes('J. ') &&
  source.includes('C. ') &&
  /(?:^|\s)J\. /.test(source) &&
  /(?:^|\s)C\. /.test(source);

const isShown = ({ pieces }: { readonly pieces: readonly Piece[] }): boolean =>
  pieces.some((piece) => piece.kind !== 'mark' && piece.raw.trim() !== '');

/** Sans texte avant ou sans suite, le saut de ligne joint n'est plus une espace : il redevient une marque. */
function dropJoinSpace(block: Block): Block {
  const last = block.pieces.at(-1);
  if (last?.raw !== '\n') return block;
  return { ...block, pieces: [...block.pieces.slice(0, -1), { kind: 'mark', mark: 'newline', raw: '\n' }] };
}

/** « ~ » puis « V. » : le signe reste, au milieu de la ligne (graduel du XXe dimanche après la Pentecôte). */
function convertPrefixToSign({ kind, pieces }: LineContent): readonly Piece[] {
  if (kind !== 'versicle' && kind !== 'response') return pieces;
  return pieces.map((piece) =>
    piece.kind === 'mark' && piece.mark === 'prefix' ? { kind: 'sign', sign: kind, raw: piece.raw } : piece,
  );
}

/** Joint une ligne au bloc que « ~ » a laissé ouvert. */
function joinLine(pending: Block, next: Block): Block {
  const place = { line: pending.line, lineCount: pending.lineCount + 1 };
  // « v.~ » seul : la lettrine attend la ligne suivante, sans espace en tête.
  if (!isShown(pending)) {
    const opening = pending.opening ?? next.opening;
    const pieces = [...dropJoinSpace(pending).pieces, ...next.pieces];
    return { ...next, ...place, ...(opening === undefined ? {} : { opening }), pieces };
  }
  // Une rubrique, puis ce qu'elle commande : le bloc est le texte dit.
  if (pending.kind === 'rubric' && isShown(next))
    return { ...next, ...place, pieces: [...pending.pieces, ...next.pieces] };
  return { ...pending, ...place, pieces: [...pending.pieces, ...convertPrefixToSign(next)] };
}

/**
 * Analyse un texte de la base ou un texte composé par le moteur.
 * @param source Texte brut.
 * @param context Domaine, sens des parenthèses, section.
 * @returns Blocs dans l'ordre du texte ; `rawOf` redonne `source` au caractère près.
 */
export function parseMarkup(source: string, context: MarkupContext): Block[] {
  const lines = source.split('\n');
  const isPassion = isPassionText(source);
  const blocks: Block[] = [];
  let pending: Block | null = null;
  for (const [index, line] of lines.entries()) {
    const isLast = index === lines.length - 1;
    const { content, joinsNext } = parseLine(line, { ...context, isPassion, isFirst: index === 0, isLast });
    const lineEnd: Piece = joinsNext
      ? { kind: 'text', text: ' ', raw: '\n' }
      : { kind: 'mark', mark: 'newline', raw: '\n' };
    const pieces = isLast ? content.pieces : [...content.pieces, lineEnd];
    let block: Block = { ...content, pieces, line: index + 1, lineCount: 1 };
    if (pending !== null && CONTINUING_KINDS.has(content.kind)) block = joinLine(pending, block);
    else if (pending !== null) blocks.push(dropJoinSpace(pending));
    pending = joinsNext ? block : null;
    if (!joinsNext) blocks.push(block);
  }
  return blocks;
}
