/** Les sept lettres de saint Ignace d'Antioche, traduites par Genoude : les lettres seules, dans l'ordre du livre imprimé. */
import type { BookRecipe } from './build-book.ts';
import { IGNATIUS_OF_ANTIOCH } from './fathers.ts';
import { splitLetters } from './split-letters.ts';
import { describeAddresses } from './wikisource-address.ts';

const TOME = 'Les Pères de l’Église/Tome 1';
const LETTERS = [
  { title: 'Épître aux Éphésiens', introduction: 1 },
  { title: 'Épître aux Magnésiens', introduction: 1 },
  { title: 'Épître aux Tralliens', introduction: 1 },
  { title: 'Épître aux Romains', introduction: 4 },
  { title: 'Épître aux Philadelphiens', introduction: 1 },
  { title: 'Épître aux Smyrniens', introduction: 1 },
  { title: 'Épître à saint Polycarpe', introduction: 1 },
].map((letter) => ({
  ...letter,
  page: `${TOME}/${letter.title} (saint Ignace)`,
  start: `${letter.title.toUpperCase().replaceAll(' ', '_')}.`,
}));

export const IGNATIUS_LETTERS: BookRecipe = {
  source: 'livre-ignace-d-antioche',
  id: 'ignace-lettres',
  pages: LETTERS,
  corrections: [
    { copied: 'le différents', shown: 'les différents', page: 267 },
    { copied: 'si vous viviez', shown: 'si vous vivez', page: 267 },
    { copied: 'plutôt des bêtes', shown: 'plutôt ces bêtes', page: 272 },
  ],
  digest: 'e148261ea8e5f5ba5aa5744c8d45b9484088685f7b01d6bc17e8b2cd819dc35e',
  about: {
    title: 'Lettres',
    author: IGNATIUS_OF_ANTIOCH.name,
    father: IGNATIUS_OF_ANTIOCH,
    translator: 'Antoine-Eugène de Genoude',
    edition: 'Les Pères de l’Église, tome premier, Sapia, Paris, 1837, pages 251 à 290',
    ...describeAddresses(TOME, LETTERS),
    leftOut: ['Les introductions du traducteur, une devant chaque lettre.', 'Ses neuf notes.'],
  },
  split: (blocks) =>
    splitLetters(blocks, { name: 'Lettres', letters: LETTERS, start: /^⟦Ignace, /u, cutWords: [] }),
};
