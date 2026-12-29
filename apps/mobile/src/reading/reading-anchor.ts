/**
 * La ligne lue : le bloc qui passe sous le haut de l'écran, et la part de ce bloc déjà lue. Elle tient quand
 * la taille, la langue ou la forme de l'écran changent ; une hauteur en dp, non. Fonctions pures.
 */
import type { BlockFrame, ContentRuler } from './content-ruler.ts';
import type { ReadingBlock } from './reading-types.ts';

/** Blanc laissé au-dessus d'un titre où l'on arrive. */
const ARRIVAL_GAP = 12;

/** Lieu dans le texte. */
export type ReadingAnchor = {
  readonly blockId: string;
  /** Part du bloc passée au-dessus de l'écran, de 0 à 1. */
  readonly part: number;
  /** Si le bloc commence sous le haut de l'écran : sa distance. Sinon 0. */
  readonly offset: number;
  /** Où aller si le bloc disparaît, et son texte avec lui : les blocs suivants de la partie, puis son titre. */
  readonly fallbackIds: readonly string[];
};

/** Lieu au début d'un bloc. */
export function anchorAtBlock(blockId: string): ReadingAnchor {
  return { blockId, part: 0, offset: ARRIVAL_GAP, fallbackIds: [] };
}

/** Premier bloc dont le bas dépasse `line`, par dichotomie : neuf mesures pour 300 blocs. */
export function findBlockAt(ruler: ContentRuler, line: number): number {
  let low = 0;
  let high = ruler.blockCount - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    const { top, height } = ruler.frame(middle);
    if (top + height > line) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** Lieu lu quand la page est défilée de `scrollY`. */
export function readAnchor(
  blocks: readonly ReadingBlock[],
  ruler: ContentRuler,
  scrollY: number,
): ReadingAnchor {
  const index = findBlockAt(ruler, scrollY + ARRIVAL_GAP);
  const block = blocks[index]!;
  const { top, height } = ruler.frame(index);
  const passed = scrollY - top;
  const inPart = blocks.filter((other) => other.partId === block.partId);
  const next = inPart.slice(inPart.indexOf(block) + 1);
  const title = inPart.filter((other) => other.isPartTitle);
  return {
    blockId: block.id,
    part: passed > 0 && height > 0 ? Math.min(1, passed / height) : 0,
    offset: Math.max(0, -passed),
    fallbackIds: [...next, ...title].map((other) => other.id),
  };
}

/** Le même texte sous un autre nom : son latin, son français (« -fr »), ou le bloc entier dont il est un morceau (« -1 »). */
function listTwinIds(blockId: string): readonly string[] {
  const latin = blockId.replace(/-fr$/u, '');
  const whole = latin.replace(/(-\d+)-\d+$/u, '$1');
  return [latin, `${latin}-fr`, whole, `${whole}-fr`];
}

/** Bloc d'un lieu dans la page d'aujourd'hui, et le lieu à y tenir ; `null` si rien n'en reste. */
export function locateAnchor(
  anchor: ReadingAnchor,
  blocks: readonly ReadingBlock[],
): { readonly index: number; readonly anchor: ReadingAnchor } | null {
  const ranks = new Map(blocks.map((block, index) => [block.id, index]));
  const index = ranks.get(anchor.blockId);
  if (index !== undefined) return { index, anchor };
  const fallback = [...listTwinIds(anchor.blockId), ...anchor.fallbackIds].find((id) => ranks.has(id));
  return fallback === undefined ? null : { index: ranks.get(fallback)!, anchor: anchorAtBlock(fallback) };
}

/** Défilement qui remet un lieu à sa place. */
export function resolveAnchor(anchor: ReadingAnchor, frame: BlockFrame): number {
  return frame.top + anchor.part * frame.height - anchor.offset;
}
