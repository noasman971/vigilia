/** L'évangile du jour à faire lire. Pur. */
import { listRunUnits, nameFrenchParagraph, type SpokenUnit } from '../../listening/spoken-text.ts';
import type { AppSettings } from '../../preferences/settings.ts';
import type { FrenchForm } from '../mass/accompany.ts';
import { readFrenchRuns } from '../mass/companion-text.ts';
import type { MissalGospel } from './companion-gospel-text.ts';

export const nameGospelBlock = (form: FrenchForm): string => `gospel-${form}-fr`;

export const splitGospelLines = (paragraphs: readonly string[]): readonly string[] =>
  paragraphs.flatMap((text) => text.split('\n'));

/**
 * Le français de l'évangile, s'il est montré : son annonce, puis son texte. Le latin de la messe, avec ses signes de croix et
 * ses rubriques, ne se lit pas ici.
 */
export function listGospelUnits(
  french: MissalGospel | null,
  language: AppSettings['language'],
): readonly SpokenUnit[] {
  if (french === null || language === 'latin') return [];
  const list = (form: FrenchForm, paragraphs: readonly string[]) =>
    splitGospelLines(paragraphs).flatMap((text, rank) =>
      listRunUnits(nameFrenchParagraph(nameGospelBlock(form), rank), readFrenchRuns(text)),
    );
  return [...list('text', french.announcement), ...list('cap', french.paragraphs)];
}
