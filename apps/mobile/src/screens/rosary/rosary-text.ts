/** Texte d'un pas du chapelet, prêt à dessiner. Pur : les textes de la base arrivent en argument. */
import type { TextLookup } from '@vigilia/content-reader';
import { getPrayer, type PrayerId } from '../../devotions/prayer-catalogue.ts';
import { readPrayer } from '../../devotions/read-prayer.ts';
import {
  buildDisplayBlocks,
  type DisplayBlock,
  type DisplaySettings,
} from '../../prayer-text/display-blocks.ts';
import { createLeadingSign } from '../../prayer-text/runs.ts';

/**
 * Sans lettrine ni signe en marge : la lettrine attirerait l'œil soixante fois, et les grains sont dans la marge.
 * Le texte, lui, ne change pas.
 */
function settleBlock(block: DisplayBlock): DisplayBlock {
  if (block.kind !== 'dropCap' && block.kind !== 'signed') return block;
  const { id, partId, isPartTitle, spaceBefore, spoken } = block;
  const runs = block.kind === 'signed' ? [createLeadingSign(block.sign), ...block.runs] : block.runs;
  return { id, partId, isPartTitle, spaceBefore, spoken, kind: 'text', runs };
}

/** Blocs de la prière d'un pas. Un texte absent de la base devient un bloc qui le dit. */
export const buildStepBlocks = (
  prayer: PrayerId,
  texts: TextLookup,
  settings: DisplaySettings,
): readonly DisplayBlock[] =>
  readPrayer(getPrayer(prayer), texts)
    .flatMap((part) => buildDisplayBlocks(part, settings))
    .map(settleBlock);
