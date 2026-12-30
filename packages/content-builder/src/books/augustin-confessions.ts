/**
 * *Les Confessions* de saint Augustin, traduites par Louis Moreau : les treize livres, sans la vie du saint ni les notes, qui ne sont que des renvois. Le
 * texte est celui de l'édition de 1914, transcrit par Laurent Vogel. Vigilia l'a comparé, mot à mot, aux images d'une autre impression du même éditeur
 * (archive.org, « lesconfessionsde00augu_0 »).
 */
import { CONFESSIONS_CORRECTIONS } from './augustin-corrections.ts';
import type { BookRecipe } from './build-book.ts';
import { AUGUSTINE_OF_HIPPO } from './fathers.ts';
import { splitTitled, type TitledPart } from './split-titled.ts';

const PARTS: readonly TitledPart[] = [
  { name: 'Livre premier', count: 20 },
  { name: 'Livre second', count: 10 },
  { name: 'Livre troisième', count: 12 },
  { name: 'Livre quatrième', count: 16 },
  { name: 'Livre cinquième', count: 14 },
  { name: 'Livre sixième', count: 16 },
  { name: 'Livre septième', count: 21 },
  { name: 'Livre huitième', count: 12 },
  { name: 'Livre neuvième', count: 13 },
  { name: 'Livre dixième', count: 43 },
  { name: 'Livre onzième', count: 31 },
  { name: 'Livre douzième', count: 32 },
  { name: 'Livre treizième', count: 38 },
].map((part) => ({ ...part, heading: part.name.toUpperCase() }));

export const AUGUSTINE_CONFESSIONS: BookRecipe = {
  source: 'livre-confessions',
  id: 'confessions',
  pages: [{ ebook: 67320, first: 'LIVRE PREMIER', after: 'TABLE DES MATIÈRES' }],
  corrections: CONFESSIONS_CORRECTIONS,
  digest: 'b417140817afcafac48ee2bd8979b342e32491bf2fc5a18d09fe8ded1bacfbe7',
  about: {
    title: 'Les Confessions',
    author: AUGUSTINE_OF_HIPPO.name,
    father: AUGUSTINE_OF_HIPPO,
    translator: 'Louis Moreau',
    edition:
      'Les Confessions de saint Augustin, évêque d’Hippone, traduction nouvelle, Ernest Flammarion, Paris, 1914',
    url: 'https://archive.org/details/lesconfessionsde00augu_0',
    histories: [],
    notices: [
      'Texte transcrit par Laurent Vogel, d’après les images de la Bibliothèque nationale de France.',
      'Vigilia l’a comparé, mot à mot, aux images d’une autre impression du même éditeur, que sa bibliothèque date de 1900 : aucun passage des treize livres ne manque. L’éditeur a changé quelques mots d’une impression à l’autre ; ceux de 1914 sont gardés. Les pages des fautes corrigées sont celles de l’autre impression.',
      'Le résumé de chaque livre et les titres des chapitres sont de l’édition, pas de saint Augustin.',
    ],
    leftOut: [
      'La vie de saint Augustin par saint Possidius, que le livre imprimé donne d’abord.',
      'Les notes, qui ne sont que des renvois à la Bible et à quelques auteurs latins.',
    ],
  },
  split: (blocks) => splitTitled(blocks, { parts: PARTS, cutWords: [] }),
};
