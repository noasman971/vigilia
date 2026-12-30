/** Oraison de la messe d'un jour, pour ouvrir la lectio : son français, tiré du missel de 1882, sinon son latin. Pur. */
import type { ComposedMass } from '@vigilia/liturgy-engine';
import { parseMarkup, textOf, type MarkupContext } from '@vigilia/text-markup';
import type { MassWords } from '../../companion/mass-words.ts';
import { normalize } from '../mass/companion-keys.ts';

const COLLECT_CONTEXT: MarkupContext = { domain: 'missa', parentheses: 'said', section: 'Oratio' };

export type Collect = { readonly language: 'fr' | 'la'; readonly text: string };

/** Sans sa conclusion, que l'app ne montre pas ici, le missel laisse une virgule au bout : un point la remplace. */
const endSentence = (text: string): string => text.replace(/[\s,;:]+$/u, '.');

/**
 * Première oraison du jour ; les mémoires qui la suivent ne se disent pas ici.
 * @param french Français du missel de 1882 (`readPrintedFrench`).
 * @returns `null` : ce jour n'a pas de collecte à part.
 */
export function readCollect(
  { sections }: Pick<ComposedMass, 'sections'>,
  french: MassWords['french'],
): Collect | null {
  const section = sections.find((one) => one.section === 'Oratio');
  if (section === undefined) return null;
  const prayer = parseMarkup(section.text, COLLECT_CONTEXT).find(({ kind }) => kind === 'text');
  const latin = prayer === undefined ? '' : textOf(prayer).trim();
  if (latin === '') return null;
  const pieces = french[`collect|${normalize(latin)}`] ?? [];
  const isWhole = pieces.length > 0 && pieces.every(([, paragraphs]) => paragraphs !== null);
  if (!isWhole) return { language: 'la', text: latin };
  return {
    language: 'fr',
    text: endSentence(pieces.flatMap(([, paragraphs]) => paragraphs ?? []).join(' ')),
  };
}
