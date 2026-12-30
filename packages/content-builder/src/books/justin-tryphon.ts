/** Le *Dialogue avec Tryphon* de saint Justin, traduit par Genoude, avec les numéros du livre imprimé, qui en passe cinq. */
import type { BookRecipe } from './build-book.ts';
import { JUSTIN_MARTYR } from './fathers.ts';
import { splitNumbered, type NumberedPlan } from './split-numbered.ts';
import { describeAddresses } from './wikisource-address.ts';

const PAGE = 'Les Pères de l’Église/Tome 2/Dialogue de saint Justin avec le juif Tryphon';

const PLAN: NumberedPlan = {
  parts: [
    {
      name: 'Dialogue avec Tryphon',
      heading: 'Dialogue de saint Justin avec le juif Tryphon',
      count: 141,
      startsUnnumbered: true,
      skipped: [64, 72, 99, 110, 113],
      misnumbered: { 93: 'CXIII' },
    },
  ],
  cutWords: [],
};

export const JUSTIN_TRYPHO: BookRecipe = {
  source: 'livre-justin-tryphon',
  id: 'justin-tryphon',
  pages: [{ page: PAGE, start: 'DIALOGUE_DE_SAINT_JUSTIN_AVEC_LE_JUIF_TRYPHON.' }],
  corrections: [
    { copied: 'les disciple du', shown: 'les disciples du', page: 30 },
    { copied: 'marchait la tête', shown: 'marchent la tête', page: 34 },
    { copied: 'vous entendes', shown: 'vous entendez', page: 40 },
    { copied: 'à ceu qui', shown: 'à ceux qui', page: 62 },
    { copied: 'devait ps', shown: 'devait pas', page: 111 },
    { copied: 'frapperait le servent', shown: 'frapperait le serpent', page: 122 },
    { copied: 'pas des chameaux femelle', shown: 'pas des chameaux femelles', page: 146 },
    { copied: 'et bon plus', shown: 'et non plus', page: 178 },
  ],
  digest: '112c69e98aaed41dc03678b979ace2e44f0371a8b9ae9c67f1c461d731e0dfcf',
  about: {
    title: 'Dialogue avec Tryphon',
    author: JUSTIN_MARTYR.name,
    father: JUSTIN_MARTYR,
    translator: 'Antoine-Eugène de Genoude',
    edition: 'Les Pères de l’Église, tome second, Sapia, Paris, 1838, pages 1 à 184',
    ...describeAddresses(PAGE),
    leftOut: [
      'La note du traducteur, page 72.',
      'Les numéros LXIV, LXXII, XCIX, CX et CXIII : le livre imprimé les passe, et leur texte suit celui du chapitre d’avant. Au chapitre XCIII, il écrit « CXIII ».',
    ],
  },
  split: (blocks) => splitNumbered(blocks, PLAN),
};
