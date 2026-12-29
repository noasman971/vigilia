/** Légendes : qui dit quoi, en tête de la page, puis dans la Passion où les mêmes lettres changent de sens. Pur. */
import type { DisplayBlock } from './display-blocks.ts';

/** Signes que la légende sait nommer, dans son ordre. */
const SIGN_NAMES: readonly (readonly [sign: string, name: string])[] = [
  ['S.', 'prêtre'],
  ['M.', 'servant'],
  ['D.', 'diacre'],
  ['O.', 'tous'],
  ['℣', 'verset'],
  ['℟', 'répons'],
];

const listSigns = (block: DisplayBlock): readonly (string | null)[] => {
  if (block.kind === 'signed') return [block.sign];
  return block.kind === 'stanza' ? block.lines.map(({ sign }) => sign) : [];
};

/**
 * Légende des signes d'une page : seulement ceux qu'elle montre, pour tenir en peu de lignes.
 * @returns `null` si elle n'en montre aucun.
 */
export function writeSignLegend(blocks: readonly DisplayBlock[]): string | null {
  const shown = new Set(blocks.flatMap(listSigns));
  const entries = SIGN_NAMES.filter(([sign]) => shown.has(sign));
  return entries.length === 0 ? null : entries.map(([sign, name]) => `${sign} : ${name}.`).join(' ');
}

/** Resserrement, en part du corps : cinq signes tiennent ainsi sur une ligne d'un grand téléphone. */
export const LEGEND_TRACKING_EM = -0.015;

/** Légende des voix de la Passion : « S. » n'y est plus le prêtre. */
export const PASSION_VOICES_TEXT =
  'Dans la Passion, J. : le Christ. C. : le chroniqueur. S. : les autres voix.';
