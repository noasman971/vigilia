/** Les deux *Apologies* de saint Justin, traduites par Genoude : les deux discours, sans la notice ni les notes du traducteur. */
import type { BookRecipe } from './build-book.ts';
import { JUSTIN_MARTYR } from './fathers.ts';
import { splitNumbered } from './split-numbered.ts';
import { describeAddresses } from './wikisource-address.ts';

const TOME = 'Les Pères de l’Église/Tome 1';
const SPEECHES = [
  { title: 'Première Apologie', count: 68 },
  { title: 'Seconde Apologie', count: 15 },
].map(({ title, count }) => ({
  ...{ title, name: title, count },
  page: `${TOME}/${title} (saint Justin)`,
  start: `${title.toUpperCase().replaceAll(' ', '_')}.`,
}));

export const JUSTIN_APOLOGIES: BookRecipe = {
  source: 'livre-justin-apologies',
  id: 'justin-apologies',
  pages: SPEECHES,
  corrections: [
    { copied: 'soit absout', shown: 'soit absous', page: 374 },
    { copied: 'sortit des bornes', shown: 'sortir des bornes', page: 379 },
    { copied: 'libation, ni', shown: 'libations, ni', page: 379 },
    { copied: 'nons étions', shown: 'nous étions', page: 380 },
    { copied: 'LXI. Les démons', shown: 'LXII. Les démons', page: 419 },
    { copied: 'de pareil maîtres', shown: 'de pareils maîtres', page: 429 },
    { copied: 'et leur disait', shown: 'et il leur disait', page: 434 },
    { copied: 'passant dan un', shown: 'passant dans un', page: 435 },
  ],
  digest: 'b6778c356fea4add08be0779548ef5c1008fa0a614a9f86b13d3f6e03bfdeb57',
  about: {
    title: 'Apologies',
    author: JUSTIN_MARTYR.name,
    father: JUSTIN_MARTYR,
    translator: 'Antoine-Eugène de Genoude',
    edition: 'Les Pères de l’Église, tome premier, Sapia, Paris, 1837, pages 370 à 439',
    ...describeAddresses(TOME, SPEECHES),
    leftOut: ['La notice du traducteur sur saint Justin, et ses notes sur les discours.'],
  },
  split: (blocks) => splitNumbered(blocks, { parts: SPEECHES, cutWords: [] }),
};
