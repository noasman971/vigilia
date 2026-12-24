/** Groupes à l'écran : une rubrique et ce qu'elle commande ne se quittent pas. */
import type { Block, BlockKind } from './markup-types.ts';

/** Unité de lecture ; le latin et sa traduction se répondent groupe par groupe. */
export interface BlockGroup {
  /** Un paragraphe par élément. Plusieurs blocs : les lignes d'une même strophe (saut de ligne simple). */
  readonly paragraphs: readonly (readonly Block[])[];
}

/** Natures qui portent un texte prié, ou qui en tiennent la place. */
const SAID_KINDS: ReadonlySet<BlockKind> = new Set([
  'text',
  'versicle',
  'response',
  'shortResponse',
  'dialogue',
  'antiphon',
  'psalmIncipit',
  'blessing',
  'absolution',
  'verse',
  'consecration',
  'ordoCondition',
  'token',
  'missing',
]);

/** Natures qui annoncent la suite : après un texte prié, elles ouvrent un groupe. */
const OPENING_KINDS: ReadonlySet<BlockKind> = new Set([
  'rubric',
  'reference',
  'commemoration',
  'label',
  'choir',
  'heading',
  'prefaceTitle',
  'consecration',
]);

const opensGroup = (block: Block) => OPENING_KINDS.has(block.kind) || block.opening === 'initial';

/** Ligne nue après un texte ou un verset : la strophe continue (séquences, hymnes). */
const continuesStanza = (block: Block, previous: Block | undefined) =>
  block.kind === 'text' &&
  block.opening === undefined &&
  (previous?.kind === 'text' || previous?.kind === 'versicle');

/**
 * Regroupe les blocs pour l'écran.
 * @param blocks Blocs de `parseMarkup`, jetons développés, rubriques masquées déjà ôtées s'il y a lieu.
 * @returns Groupes dans l'ordre ; ni `separator` ni `none` n'y paraissent.
 */
export function groupBlocks(blocks: readonly Block[]): BlockGroup[] {
  const groups: { paragraphs: Block[][] }[] = [];
  let paragraphs: Block[][] | null = null;
  let hasSaidText = false;
  for (const block of blocks) {
    if (block.kind === 'separator') paragraphs = null;
    if (block.kind === 'separator' || block.kind === 'none') continue;
    if (paragraphs === null || (hasSaidText && opensGroup(block))) {
      paragraphs = [];
      groups.push({ paragraphs });
      hasSaidText = false;
    }
    const last = paragraphs.at(-1);
    if (last !== undefined && continuesStanza(block, last.at(-1))) last.push(block);
    else paragraphs.push([block]);
    if (SAID_KINDS.has(block.kind)) hasSaidText = true;
  }
  return groups;
}
