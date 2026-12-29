/**
 * Fournisseurs du lot L14, Prime : `Capitulum Responsorium Versus`, `Martyrologium` (sans « $Pretiosa ») et
 * `Lectio brevis`. L'hymne et les psaumes sont au lot L9 (`minor-hours/providers.ts`) ; l'oraison et l'office du
 * chapitre sont les lignes fixes du gabarit. Règles : les fichiers voisins.
 */
import { createPart, type HourProviders, type HourSectionContent } from '../hour-provider.ts';
import { buildChapterParts } from '../minor-hours/providers.ts';
import { createScriptText } from '../minor-hours/script-parts.ts';
import { readMartyrology } from './martyrology.ts';
import type { PrimeContext } from './prime-context.ts';
import { readPrimeChapter, readPrimeLesson, readPrimeResponsory } from './prime-texts.ts';

/** `HourSectionProvider` qui ne lit que Prime : une part du contexte, et rien de la demande. */
export type PrimeProvider = (context: PrimeContext) => HourSectionContent;

const provideChapter: PrimeProvider = (context) => ({
  parts: buildChapterParts(readPrimeChapter(context), readPrimeResponsory(context)),
});

const provideMartyrology: PrimeProvider = (context) => ({
  parts: [createPart('martyrology', readMartyrology(context))],
});

const provideShortLesson: PrimeProvider = (context) => ({
  parts: [createPart('short-lesson', [createScriptText(readPrimeLesson(context))])],
});

/** Table du lot, par heure et par titre du gabarit. */
export const PRIME_PROVIDERS = {
  prime: {
    'Capitulum Responsorium Versus': provideChapter,
    Martyrologium: provideMartyrology,
    'Lectio brevis': provideShortLesson,
  },
} satisfies HourProviders;
