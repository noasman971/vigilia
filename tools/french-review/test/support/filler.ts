/** Textes de remplissage : jamais un vrai texte liturgique, ni latin ni français. */
import type { TextSource } from '@vigilia/content-schema';
import type { ReviewSeries, SeriesText } from '../../src/series.ts';

export const FILLER_LATIN = 'Lorem ipsum dolor sit amet, TEXTUS FICTUS.';
export const FILLER_FRENCH = '[Remplissage] Une phrase inventée pour les tests.';

/** Texte d'une série, entier par défaut. */
export const fillerText = (section: string, changes: Partial<SeriesText> = {}): SeriesText => ({
  domain: 'missa',
  file: 'Tempora/Essai',
  section,
  condition: '',
  french: FILLER_FRENCH,
  ...changes,
});

export const fillerSeries = (texts: readonly SeriesText[]): ReviewSeries => ({
  title: 'Série de remplissage',
  sourceId: 'exemple-remplissage',
  texts: [...texts],
});

/** Fiche de remplissage. */
export const fillerSource: TextSource = {
  id: 'exemple-remplissage',
  name: 'Français de remplissage',
  authors: ['Personne'],
  edition: 'Aucune : texte inventé pour les tests',
  url: 'https://example.org/remplissage',
  license: 'Aucune',
  rightsStatus: 'libre',
  proof: 'Texte inventé.',
  digitalFile: 'Aucun.',
  note: 'Remplissage.',
};
