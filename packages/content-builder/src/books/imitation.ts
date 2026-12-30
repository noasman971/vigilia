/** *L'Imitation de Jésus-Christ*, traduite par Lamennais : la traduction seule (issue 28). */
import type { BookRecipe } from './build-book.ts';
import { splitBook, type BookPlan } from './split-book.ts';
import { describeAddresses } from './wikisource-address.ts';

const PLAN: BookPlan = {
  parts: [
    {
      heading: 'LIVRE PREMIER.',
      name: 'Livre premier',
      title: 'Avis utiles pour entrer dans la vie intérieure.',
      chapterCount: 25,
    },
    {
      heading: 'LIVRE DEUXIÈME.',
      name: 'Livre deuxième',
      title: 'Instruction pour avancer dans la vie intérieure.',
      chapterCount: 12,
    },
    {
      heading: 'LIVRE TROISIÈME.',
      name: 'Livre troisième',
      title: 'De la vie intérieure.',
      chapterCount: 59,
    },
    {
      heading: 'LIVRE QUATRIÈME.',
      name: 'Livre quatrième',
      title: 'Du sacrement de l’Eucharistie.',
      chapterCount: 18,
    },
  ],
  table: 'TABLE DES CHAPITRES.',
  endOfText: /^RÉFLEXION ?\.$/u,
  // La table imprimée change ici un mot du titre, ou en oublie une lettre.
  titles: {
    '3.24': 'Qu’il ne faut point s’enquérir curieusement de la conduite des autres.',
    '3.44': 'Qu’il ne faut point s’embarrasser dans les choses extérieures.',
    '3.58':
      'Qu’il ne faut pas chercher à pénétrer ce qui est au-dessus de nous, ni sonder les secrets jugements de Dieu.',
    '4.2': 'Combien Dieu manifeste à l’homme sa bonté et son amour dans le Sacrement de l’Eucharistie.',
  },
  // Le livre imprimé saute un numéro, ou en répète un.
  numbering: {
    '2.5': [1, 3],
    '3.23': [1, 3, 4, 5, 6, 7, 8],
    '3.37': [1, 2, 3, 4, 2],
    '3.45': [1, 2, 4, 5],
  },
  cutWords: [
    ...['Évangile', 'nécessaire', 'consolations', 'infirmité', 'préoccuper'],
    ...['persécutions', 'quelque', 'ignorance', 'fortifier'],
  ],
};

export const IMITATION: BookRecipe = {
  source: 'livre-imitation',
  id: 'imitation',
  pages: [{ page: 'L’Imitation de Jésus-Christ (Lamennais)/Texte entier', start: 'LIVRE_PREMIER.' }],
  digest: '858bf53cc2eb5aec3fb2777af164fea78aa26ab09dd278c2ec996a6d177cb062',
  about: {
    title: 'L’Imitation de Jésus-Christ',
    author: 'Thomas a Kempis',
    translator: 'Félicité de Lamennais',
    edition: 'Bonne Presse, Paris, 1890',
    ...describeAddresses('L’Imitation de Jésus-Christ (Lamennais)'),
    leftOut: [
      'La préface et les avis de l’édition de 1890.',
      'Les réflexions de Lamennais, à la fin de chaque chapitre.',
      'Les notes et les renvois à la Bible.',
    ],
  },
  split: (blocks) => splitBook(blocks, PLAN),
};
