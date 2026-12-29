/** Titre latin de la préface d'une messe, tel que la base le donne. */
import type { ComposedMass } from '@vigilia/liturgy-engine';
import { parseMarkup, textOf } from '@vigilia/text-markup';

/**
 * Titre de la préface d'une messe composée : « Communis », « de Nativitate Domini ».
 * @returns `null` si la messe n'a pas de préface à part (Vendredi et Samedi saints) ou si elle n'a pas de titre.
 */
export function readPrefaceTitle(mass: Pick<ComposedMass, 'sections'>): string | null {
  const section = mass.sections.find((item) => item.section === 'Prefatio');
  if (section === undefined) return null;
  const blocks = parseMarkup(section.text, { domain: 'missa', parentheses: 'said', section: 'Prefatio' });
  const title = blocks.find(({ kind }) => kind === 'prefaceTitle');
  const text = title === undefined ? '' : textOf(title).trim();
  return text === '' ? null : text;
}
