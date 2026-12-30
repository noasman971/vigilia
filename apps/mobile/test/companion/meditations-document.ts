// Document « lectio/meditations » de fantaisie : le dépôt est public, et les vraies méditations n'y sont pas.
import type { DayMeditation, Reflection } from '@vigilia/content-schema';

const makeReflection = (rank: number, verse: number): Reflection => ({
  verse: { chapter: 2, verse, ...(rank === 2 ? { from: 'de lc' } : {}) },
  text: `Réflexion inventée ${rank}.`,
  father: {
    name: rank === 3 ? null : `Père inventé ${rank}`,
    quote: `Parole inventée ${rank}.`,
    passage: { book: 'lc', chapter: 2, verse: 15 },
  },
  question: `Question inventée ${rank} ?`,
});

/** Luc 2, 15-20, pour le formulaire `day`. */
export const makeMeditation = (
  title: string,
  day: string,
  change: Partial<DayMeditation> = {},
): DayMeditation => ({
  gospel: { book: 'lc', ranges: [{ chapter: 2, first: 15, last: 20 }] },
  ...{ days: [day], title, gravure: 'f-noel', ask: 'Demande inventée.' },
  reflections: [makeReflection(1, 15), makeReflection(2, 16), makeReflection(3, 19)],
  ...{ dialogue: 'Seigneur, dialogue inventé.', resolution: 'Résolution inventée.', review: null },
  ...change,
});
