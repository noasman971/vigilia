/** L'*Épître aux Corinthiens* de saint Clément de Rome, traduite par Genoude : la lettre seule, sans ses six notes. */
import type { BookRecipe } from './build-book.ts';
import { CLEMENT_OF_ROME } from './fathers.ts';
import { splitSections, type SectionPlan } from './split-sections.ts';
import { describeAddresses } from './wikisource-address.ts';

const PAGE = 'Les Pères de l’Église/Tome 1/Épître aux Corinthiens (saint Clément)';
const GAP =
  'Il manque ici la fin du chapitre 57 et les chapitres 58 à 63 de la lettre. La feuille qui les portait était perdue dans le seul ' +
  'manuscrit alors connu. Un autre, entier, fut trouvé en 1873, après cette traduction.';

const PLAN: SectionPlan = {
  parts: [
    {
      name: 'Épître aux Corinthiens',
      title: '',
      unit: 'section',
      opening: 'Épître aux Corinthiens.',
      count: 5,
    },
  ],
  // « 1o … », puis « 5° … » : la page a les deux.
  numbered: /^(\d+)[o°] (.+)$/u,
  gaps: [{ chapter: '1.5', after: 'leur impiété.\u00a0»', note: GAP }],
  cutWords: [],
};

export const CLEMENT_TO_CORINTH: BookRecipe = {
  source: 'livre-clement-de-rome',
  id: 'clement-corinthiens',
  pages: [{ page: PAGE, start: 'ÉPÎTRE_AUX_CORINTHIENS.' }],
  digest: 'f6f0e84c484995726020d73d3a0f376364e46c83e4ea973c9e53d8041165a036',
  about: {
    title: 'Épître aux Corinthiens',
    author: CLEMENT_OF_ROME.name,
    father: CLEMENT_OF_ROME,
    translator: 'Antoine-Eugène de Genoude',
    edition: 'Les Pères de l’Église, tome premier, Sapia, Paris, 1837, pages 107 à 141',
    ...describeAddresses(PAGE),
    leftOut: [
      'La fin du chapitre 57 et les chapitres 58 à 63 : cette traduction ne les a pas.',
      'Les six notes du traducteur.',
    ],
  },
  split: (blocks) => splitSections(blocks, PLAN),
};
