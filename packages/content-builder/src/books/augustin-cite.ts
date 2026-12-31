/**
 * *La Cité de Dieu* de saint Augustin, traduite par Émile Saisset. Wikisource n'en a transcrit que onze livres ; les onze autres viennent de Fribourg,
 * qui a lu la même édition à la machine, sans la relire : Vigilia l'a comparée, mot à mot, aux images du livre imprimé (`docs/livres.md`).
 */
import { arrangeAugustine } from './augustin-blocks.ts';
import { repairCopy } from './augustin-copy.ts';
import { CITY_CORRECTIONS } from './augustin-cite-corrections.ts';
import { CITY_TITLE_WORDS } from './augustin-cite-titles.ts';
import { listDivisions } from './book-page.ts';
import type { BookGap } from './book-gaps.ts';
import type { BookRecipe } from './build-book.ts';
import { AUGUSTINE_OF_HIPPO } from './fathers.ts';
import { joinParagraphs } from './printed-page.ts';
import { writeRoman } from './roman-numbers.ts';
import { splitChapters, type ChapteredPart } from './split-chapters.ts';
import { describeAddresses } from './wikisource-address.ts';
import type { SourceBlock } from './wikisource-html.ts';
import type { StrayNote } from './machine-copy.ts';

const VOLUME = 'Augustin - Œuvres complètes, éd. Raulx, tome XIII.djvu';
const WORK = 'cpl-313/versions/la-cite-de-dieu';
const PAGE = 'La Cité de Dieu (Augustin)';

/** Les onze premiers livres, dans le volume de Wikisource : six demandes, à partir d'un titre de livre. */
const RANGES = [
  { from: 11, to: 35, start: 'LIVRE_PREMIER.' },
  { from: 36, to: 80, start: 'LIVRE_DEUXIÈME.' },
  { from: 81, to: 102, start: 'LIVRE_QUATRIÈME[1].' },
  { from: 103, to: 165, start: 'LIVRE_CINQUIÈME.' },
  { from: 166, to: 204, start: 'LIVRE_HUITIÈME.' },
  { from: 205, to: 256, start: 'LIVRE_DIXIÈME.' },
] as const;

const opening = 'PRÉFACE.';
const TRANSCRIBED: readonly ChapteredPart[] = [
  { heading: 'LIVRE PREMIER.', name: 'Livre premier', opening, count: 36 },
  { heading: 'LIVRE DEUXIÈME.', name: 'Livre deuxième', count: 29 },
  { heading: 'LIVRE TROISIÈME.', name: 'Livre troisième', count: 31 },
  { heading: 'LIVRE QUATRIÈME.', name: 'Livre quatrième', count: 34 },
  { heading: 'LIVRE CINQUIÈME.', name: 'Livre cinquième', opening, count: 26 },
  { heading: 'LIVRE SIXIÈME.', name: 'Livre sixième', opening, count: 12 },
  { heading: 'LIVRE SEPTIÈME.', name: 'Livre septième', opening, count: 35 },
  { heading: 'LIVRE HUITIÈME.', name: 'Livre huitième', count: 27 },
  { heading: 'LIVRE NEUVIÈME.', name: 'Livre neuvième', count: 23 },
  { heading: 'LIVRE DIXIÈME.', name: 'Livre dixième', count: 32 },
  { heading: 'LIVRE ONZIÈME.', name: 'Livre onzième', count: 34 },
];

/** Les onze autres, à Fribourg : une page par chapitre. Les pages sautées sont le titre et l'argument de chaque livre. */
const COPIED = [
  { name: 'Livre douzième', count: 27, first: 337, last: 364 },
  { name: 'Livre treizième', count: 24, first: 366, last: 389 },
  { name: 'Livre quatorzième', count: 28, first: 391, last: 418 },
  { name: 'Livre quinzième', count: 27, first: 420, last: 446 },
  { name: 'Livre seizième', count: 43, first: 448, last: 490 },
  { name: 'Livre dix-septième', count: 24, first: 492, last: 515 },
  { name: 'Livre dix-huitième', count: 54, first: 517, last: 570 },
  { name: 'Livre dix-neuvième', count: 28, first: 572, last: 599 },
  { name: 'Livre vingtième', count: 30, first: 601, last: 630 },
  { name: 'Livre vingt et unième', count: 27, first: 632, last: 658 },
  { name: 'Livre vingt-deuxième', count: 30, first: 660, last: 689 },
] as const;

const PARTS: readonly ChapteredPart[] = [
  ...TRANSCRIBED,
  ...COPIED.map(({ name, count }) => ({ name, count })),
];

const NOTES: readonly StrayNote[] = [
  { from: ' des Septante et par saint Luc', to: 'ni dans la Vulgate.' },
  { from: ' aujourd’hui : « C’est, dit-il, une erreur', to: 'page 87).' },
];

/** Alinéas que les copies coupent, au bout d'une page ou dans une citation : le livre continue. Leurs premiers mots. */
const CUT_PARAGRAPHS = [
  'confondre ceux qui veulent',
  'Dieu fit le ciel et la terre',
  'tête chérie',
  'plus longtemps à démontrer',
  'Venez, faisons des briques',
  'Aussi le Seigneur ne tiendra',
  'Ils m’apporteront des victimes',
];

/** Passages de saint Augustin que le traducteur a sautés sans le dire : absents aussi du livre imprimé, aux pages 318 et 320. */
const GAPS: readonly BookGap[] = [
  {
    ...{ chapter: '15.13', after: 'l’imputer au hasard.' },
    note: 'Quelques phrases manquent ici à cette traduction : saint Augustin y accuse le premier copiste, et dit qu’on recopie les nombres avec peu de soin.',
  },
  {
    ...{ chapter: '15.16', after: 'ces sortes de mariages.' },
    note: 'Quelques phrases manquent ici à cette traduction : saint Augustin y compte les liens de famille que ces mariages réunissaient en trop peu de personnes.',
  },
];

/** @throws Il manque des livres. */
function findCopyStart(blocks: readonly SourceBlock[]): number {
  const starts = blocks.flatMap(({ text }, index) => (text === 'CHAPITRE PREMIER.' ? [index] : []));
  const start = starts[TRANSCRIBED.length];
  if (start === undefined) throw new Error(`${starts.length} livres trouvés, ${PARTS.length} attendus.`);
  return start;
}

function arrange(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  const start = findCopyStart(blocks);
  const all = [...blocks.slice(0, start), ...repairCopy(blocks.slice(start), NOTES)];
  return arrangeAugustine(joinParagraphs(all, CUT_PARAGRAPHS), CITY_TITLE_WORDS);
}

export const AUGUSTINE_CITY: BookRecipe = {
  source: 'livre-cite-de-dieu',
  id: 'cite-de-dieu',
  pages: [
    ...RANGES.map((range) => ({ volume: VOLUME, ...range })),
    ...COPIED.flatMap(({ first, last }) => listDivisions(WORK, first, last)),
  ],
  corrections: CITY_CORRECTIONS,
  digest: '88e0f4fce787c67e4476f6f46a08d990c02af1f190951625ced0048430f6830e',
  about: {
    title: 'La Cité de Dieu',
    author: AUGUSTINE_OF_HIPPO.name,
    father: AUGUSTINE_OF_HIPPO,
    translator: 'Émile Saisset',
    edition:
      'Œuvres complètes de saint Augustin, sous la direction de M. Raulx, tome treizième, L. Guérin et Cie, Bar-le-Duc, 1869. Livres I à XI d’après Wikisource, livres XII à XXII d’après la Bibliothek der Kirchenväter, université de Fribourg',
    ...describeAddresses(
      PAGE,
      TRANSCRIBED.map(({ name }, index) => ({ title: name, page: `${PAGE}/Livre ${writeRoman(index + 1)}` })),
    ),
    otherSources: [{ of: 'livres XII à XXII', url: `https://bkv.unifr.ch/fr/works/${WORK}` }],
    notices: [
      'Deux sites portent la même édition. Des contributeurs de Wikisource ont transcrit les livres I à XI. L’université de Fribourg a lu les livres XII à XXII à la machine, sans les relire : Vigilia les a comparés, mot à mot, aux images du livre imprimé. Aucun passage du livre ne manque.',
      'La traduction est libre : Émile Saisset resserre souvent les phrases, sans le dire. Chaque chapitre a été mesuré face à une traduction anglaise entière. Deux passages manquent, au livre XV : l’app le dit à leur place.',
      'Le livre imprime les titres des chapitres en capitales, souvent sans accents. L’app les écrit en minuscules, et y remet les accents.',
      'Au livre VII, le titre du chapitre XXV porte « les sages de la grace » : c’est une faute de l’imprimeur, car le chapitre dit « les sages de la Grèce ».',
      'Au livre XIX, le titre du chapitre XVI porte « De la juste damnation ». Le chapitre parle de la juste autorité du père de famille : c’est sans doute une faute de l’imprimeur, gardée ici.',
      'La source de Fribourg a rajeuni quelques mots : « poëte » y est « poète ». Celle de Wikisource garde l’orthographe de 1869.',
    ],
    leftOut: [
      'L’argument que le traducteur met en tête de chaque livre.',
      'Ses notes, et les renvois à la Bible, qui sont au bas des pages.',
    ],
  },
  split: (blocks) => splitChapters(arrange(blocks), { parts: PARTS, gaps: GAPS, cutWords: [] }),
};
