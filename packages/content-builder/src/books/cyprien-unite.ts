/** *De l'unité de l'Église*, de saint Cyprien, traduit par Genoude : un seul texte, sans divisions dans le livre imprimé. */
import type { BookRecipe } from './build-book.ts';
import { CYPRIAN_OF_CARTHAGE } from './fathers.ts';
import { splitSections, type SectionPlan } from './split-sections.ts';
import { describeAddresses } from './wikisource-address.ts';

const PAGE = 'Les Pères de l’Église/Tome 5 bis/Unité de l’Église (saint Cyprien)';
/** Rang du traité dans le volume, imprimé au-dessus de son titre. */
const RANK = 'III.';

const PLAN: SectionPlan = {
  parts: [{ name: 'Unité de l’Église', title: '', opening: 'Unité de l’Église', count: 0 }],
  numbered: /^(\d+)\. (.+)$/u,
  gaps: [],
  cutWords: [],
};

export const CYPRIAN_ON_UNITY: BookRecipe = {
  source: 'livre-cyprien',
  id: 'cyprien-unite',
  pages: [{ page: PAGE, start: 'III._UNITÉ_DE_L’ÉGLISE.', progress: 'C' }],
  corrections: [{ copied: 'héres encore', shown: 'héros encore', page: 395 }],
  digest: '891264aa838163cd61fdf8d5b90bff158628d2ea56dd726309530f3793312bca',
  about: {
    title: 'De l’unité de l’Église',
    author: CYPRIAN_OF_CARTHAGE.name,
    father: CYPRIAN_OF_CARTHAGE,
    translator: 'Antoine-Eugène de Genoude',
    edition:
      'Les Pères de l’Église, tome cinquième bis, Adrien Le Clère et Sapia, Paris, 1842, pages 378 à 397',
    ...describeAddresses(PAGE),
    leftOut: [],
  },
  split: ([rank, ...blocks]) => {
    if (rank?.text !== RANK) throw new Error(`« ${rank?.text ?? ''} » à la place de « ${RANK} ».`);
    return splitSections(blocks, PLAN);
  },
};
