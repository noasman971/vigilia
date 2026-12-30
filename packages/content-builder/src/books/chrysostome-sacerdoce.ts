/**
 * Le traité *Du sacerdoce* de saint Jean Chrysostome, traduit par J.-B. Jeannin. La source de Fribourg l'a lu à la machine, sans le relire : Vigilia
 * l'a comparé, mot à mot, à deux lectures des pages imprimées (`docs/livres.md`).
 */
import { listDivisions } from './book-page.ts';
import type { BookRecipe } from './build-book.ts';
import { PRIESTHOOD_CORRECTIONS } from './chrysostome-sacerdoce-corrections.ts';
import { JOHN_CHRYSOSTOM } from './fathers.ts';
import { dropPageNumbers, joinParagraphs } from './printed-page.ts';
import { splitPassages } from './split-passages.ts';
import type { SourceBlock } from './wikisource-html.ts';

const WORK = 'cpg-4316/versions/traite-du-sacerdoce';

/** Une page de la source par passage. Les pages sautées sont les analyses du traducteur, en tête de chaque livre. */
const PARTS = [
  { name: 'Livre premier', first: 3, last: 11 },
  { name: 'Livre deuxième', first: 13, last: 20 },
  { name: 'Livre troisième', first: 22, last: 38 },
  { name: 'Livre quatrième', first: 40, last: 48 },
  { name: 'Livre cinquième', first: 50, last: 57 },
  { name: 'Livre sixième', first: 59, last: 71 },
] as const;

/** Alinéas que la copie coupe après deux points, ou au bout d'une ligne : le livre continue. Leurs premiers mots. */
const CUT_PARAGRAPHS = [
  'Tu t’es fait un front',
  'Nul ne peut fournir',
  'alors, sans que personne',
  'dis-moi ce que nous',
  'voici une âme humaine',
  'et c’est à bon droit',
  'il faut qu’il soit prêt',
  'Mon fils, dit-il, ne mêle',
  'qu’on les délivre',
  'voilà celui qui mérite',
  'vite je m’efforce',
  'ce serait de dépouiller',
  'différence qu’entre',
];

/** Après le dernier mot du traité, le livre nomme son traducteur : c'est dit dans « À propos ». */
const isPrinterEnd = ({ text }: SourceBlock): boolean => /^(?:FIN DU TRAITÉ|Traduit, par )/u.test(text);

const arrange = (blocks: readonly SourceBlock[]): readonly SourceBlock[] =>
  joinParagraphs(dropPageNumbers(blocks.filter((block) => !isPrinterEnd(block))), CUT_PARAGRAPHS);

export const CHRYSOSTOM_PRIESTHOOD: BookRecipe = {
  source: 'livre-du-sacerdoce',
  id: 'du-sacerdoce',
  pages: PARTS.flatMap(({ first, last }) => listDivisions(WORK, first, last)),
  corrections: PRIESTHOOD_CORRECTIONS,
  digest: '68ab35e246378247e91b7d756e62c47fae17c1d10f50d13a196cf4e6c62b5778',
  about: {
    title: 'Du sacerdoce',
    author: JOHN_CHRYSOSTOM.name,
    father: JOHN_CHRYSOSTOM,
    translator: 'Jean-Baptiste Jeannin',
    edition:
      'Œuvres complètes de saint Jean Chrysostome, traduites sous la direction de M. Jeannin, tome premier, L. Guérin et Cie, Bar-le-Duc, 1863, pages 565 à 624, d’après la Bibliothek der Kirchenväter, université de Fribourg',
    url: `https://bkv.unifr.ch/fr/works/${WORK}`,
    histories: [],
    notices: [
      'Le livre est un dialogue entre saint Jean Chrysostome et Basile, son ami. Ce Basile n’est pas nommé autrement : l’app ne dit pas qui il est.',
      'La source avait lu le livre à la machine, sans le relire. Vigilia l’a comparé, mot à mot, à deux lectures des pages imprimées : aucun passage ne manque.',
      'Quelques fautes de l’imprimeur de 1863, comme « le vaisseaux » au livre IV, sont corrigées d’après la réimpression de 1887.',
      'Les numéros des passages sont ceux de la source ; le livre imprimé en a d’autres. Les renvois à la Bible, entre parenthèses, sont ceux du livre imprimé.',
      'La source a rajeuni quelques mots : « collége » y est « collège ». Elle n’a pas gardé l’italique du livre, qui montrait les mots de la Bible.',
    ],
    leftOut: ['Les analyses que le traducteur met en tête de chaque livre.', 'Ses notes de bas de page.'],
  },
  split: (blocks) =>
    splitPassages(arrange(blocks), {
      parts: PARTS.map(({ name, first, last }) => ({ name, count: last - first + 1 })),
      cutWords: [],
    }),
};
