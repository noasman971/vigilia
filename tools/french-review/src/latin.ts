/** Latin d'un texte : lu dans la base publique, puis préparé pour l'œil. Le relecteur peut toujours voir le texte brut. */
import type { TextLookup } from '@vigilia/content-schema';
import { parseMarkup, readPieceText, type Block, type BlockKind } from '@vigilia/text-markup';
import type { TextPlace } from './series.ts';

/** `call` : renvoi ou formule que la base garde à part (« $Per Dominum »). L'outil ne le développe pas, il le montre. */
export type LatinLine = { readonly kind: 'said' | 'rubric' | 'heading' | 'call'; readonly text: string };

/** Latin brut du texte ; `null` si la base ne l'a pas. */
export function findLatin(
  lookup: TextLookup,
  { domain, file, section, condition }: TextPlace,
): string | null {
  const variants = lookup.findVariants(domain, file, section, 'la');
  return variants.find(({ variantCondition }) => variantCondition === condition)?.text ?? null;
}

const RUBRIC_KINDS: ReadonlySet<BlockKind> = new Set([
  'rubric',
  'reference',
  'label',
  'omittedRubric',
  'choir',
]);
const HEADING_KINDS: ReadonlySet<BlockKind> = new Set([
  'heading',
  'prefaceTitle',
  'psalmTitle',
  'commemoration',
  'omittedTitle',
]);
const CALL_KINDS: ReadonlySet<BlockKind> = new Set(['token', 'missing', 'ordoCondition']);

/** Signe que l'analyse retire du texte, et que la nature du bloc redit. */
const SIGNS: Partial<Record<BlockKind, string>> = {
  versicle: '℣. ',
  response: '℟. ',
  shortResponse: '℟. ',
  antiphon: 'Ant. ',
};

/** « S. », « M. »… : qui parle, dans un dialogue. */
const signOf = ({ kind, role }: Block): string => (kind === 'dialogue' ? `${role}. ` : (SIGNS[kind] ?? ''));

function showBlock(block: Block): LatinLine {
  if (CALL_KINDS.has(block.kind)) {
    return {
      kind: 'call',
      text: block.pieces
        .map(({ raw }) => raw)
        .join('')
        .trim(),
    };
  }
  const words = block.pieces.map((piece) => readPieceText(piece) + (piece.kind === 'verseNumber' ? ' ' : ''));
  const text = words.join('').trim();
  if (text === '') return { kind: 'said', text };
  if (HEADING_KINDS.has(block.kind)) return { kind: 'heading', text };
  return { kind: RUBRIC_KINDS.has(block.kind) ? 'rubric' : 'said', text: signOf(block) + text };
}

/** Prépare le latin pour la lecture : les marques de la base ôtées, chaque ligne à sa nature. */
export function showLatin(latin: string, { domain, section }: TextPlace): LatinLine[] {
  const blocks = parseMarkup(latin, { domain, section, parentheses: 'said' });
  return blocks.map(showBlock).filter(({ text }) => text !== '');
}
