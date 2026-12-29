/** Blocs à dessiner d'une prière, sous le nom que l'écran montre déjà. Pur : les textes arrivent en argument. */
import type { TextLookup } from '@vigilia/content-reader';
import {
  buildDisplayBlocks,
  type DisplayBlock,
  type DisplayBlockOf,
  type DisplaySettings,
} from '../prayer-text/display-blocks.ts';
import type { Prayer } from './prayer-catalogue.ts';
import { readPrayer } from './read-prayer.ts';

/** Vrai pour la ligne de titre que quelques sections portent en tête (« # Asperges me »). */
const repeatsTitle = (block: DisplayBlock | undefined, { title }: Prayer): boolean =>
  block?.kind === 'heading' && block.text.trim() === title;

/** Vrai pour ce qui se lit avant la prière sans se dire. */
const isIntroduction = ({ kind }: DisplayBlock): boolean => kind === 'heading' || kind === 'rubric';

/** Le même texte, sans sa lettrine. */
function writePlainly(block: DisplayBlockOf<'dropCap'>): DisplayBlock {
  const { id, partId, isPartTitle, spaceBefore, spoken, runs } = block;
  return { id, partId, isPartTitle, spaceBefore, spoken, kind: 'text', runs };
}

/**
 * Blocs d'une prière. L'écran montre son nom : la ligne de la base qui le redit ne se dessine pas une seconde fois ;
 * `readPrayer`, lui, garde le texte entier. Une lettrine ouvre la prière ou manque : jamais au milieu d'une hymne dont
 * le premier vers est trop court pour elle.
 */
export function buildPrayerBlocks(
  prayer: Prayer,
  texts: TextLookup,
  settings: DisplaySettings,
): readonly DisplayBlock[] {
  const drawn = readPrayer(prayer, texts).flatMap((part) => buildDisplayBlocks(part, settings));
  const blocks = repeatsTitle(drawn[0], prayer) ? drawn.slice(1) : drawn;
  const opening = blocks.find((block) => !isIntroduction(block));
  return blocks.map((block) => (block.kind === 'dropCap' && block !== opening ? writePlainly(block) : block));
}
