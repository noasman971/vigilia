/**
 * *La Didachè*, d'un auteur inconnu, traduite par Paul Sabatier. Aucun site n'en donne le texte : il vient des images du livre de 1885, lues par Internet
 * Archive, puis relues page par page (`docs/livres.md`).
 */
import type { ArchiveLeaf, ArchiveVolume } from './archive-page.ts';
import type { BookRecipe } from './build-book.ts';
import { writeTitle, type TitleWords } from './capital-titles.ts';
import { DIDACHE_CORRECTIONS } from './didache-corrections.ts';
import { splitChapters, type ChapterPlan } from './split-chapters.ts';
import type { SourceBlock } from './wikisource-html.ts';

/** Pages 23 à 67 du livre : la bande du texte, entre le numéro de la page et les notes. */
const LEAVES: readonly ArchiveLeaf[] = [
  [34, 2200, 3230],
  [35, 710, 1310],
  [36, 780, 1880],
  [37, 770, 1870],
  [38, 770, 1760],
  [39, 720, 2760],
  [40, 800, 1070],
  [41, 760, 1400],
  [42, 770, 1310],
  [43, 740, 1110],
  [44, 800, 2340],
  [45, 750, 1130],
  [46, 840, 1640],
  [47, 750, 1240],
  [48, 760, 1980],
  [49, 720, 1660],
  [50, 840, 1990],
  [51, 720, 1690],
  [52, 790, 1210],
  [53, 760, 1030],
  [54, 790, 1270],
  [55, 740, 2120],
  [56, 780, 1380],
  [57, 730, 1440],
  [58, 760, 1480],
  [59, 730, 2300],
  [60, 800, 3320],
  [61, 790, 2450],
  [62, 760, 1410],
  [63, 850, 2080],
  [64, 760, 2940],
  [65, 730, 3300],
  [66, 390, 4030],
  [67, 720, 2730],
  [68, 860, 3460],
  [69, 780, 2480],
  [70, 790, 3050],
  [71, 780, 2670],
  [72, 790, 1780],
  [73, 770, 2380],
  [74, 780, 2890],
  [75, 770, 2910],
  [76, 770, 2030],
  [77, 770, 2030],
  [78, 790, 1520],
];

const VOLUME: ArchiveVolume = {
  item: 'gdidahtnibpostl00didagoog',
  leaves: LEAVES,
  heading: /^CHAPITRE /u,
  hyphenated: ['Garde-toi', 'présente-lui', 'aura-t-on', 'aidez-le', 'donnez-les'],
};

/** L'imprimeur ôte l'accent de « JEUNES » : le texte du chapitre écrit « jeûnes ». */
const TITLES: TitleWords = {
  names: [],
  fixes: [
    ['Les jeunes', 'Les jeûnes'],
    ['— celui', '— Celui'],
  ],
};

const PLAN: ChapterPlan = { parts: [{ name: 'La Didachè', count: 16 }], gaps: [], cutWords: [] };

/** Le livre écrit « CHAPITRE I. », et ses titres en capitales. */
const arrange = (block: SourceBlock): SourceBlock => {
  if (block.text === 'CHAPITRE I.') return { ...block, text: 'CHAPITRE PREMIER.' };
  return block.kind === 'centered' ? { ...block, text: writeTitle(block.text, TITLES) } : block;
};

export const DIDACHE: BookRecipe = {
  source: 'livre-didache',
  id: 'didache',
  pages: [VOLUME],
  corrections: DIDACHE_CORRECTIONS,
  digest: '2891616bb7c62d4ae936cb42a69d01f590afdd146f6825744c766be36888ddd6',
  about: {
    title: 'La Didachè',
    author: 'Anonyme',
    ancient: { written: 'écrit au Ier siècle, ou au début du IIe' },
    translator: 'Paul Sabatier',
    edition: 'La Didachè, ou l’Enseignement des douze apôtres, Fischbacher, Paris, 1885, pages 23 à 67',
    url: 'https://archive.org/details/gdidahtnibpostl00didagoog',
    histories: [],
    notices: [
      'L’auteur est inconnu. Le vieux titre, « Enseignement du Seigneur transmis par les douze apôtres aux nations », dit d’où vient la doctrine, pas qui a écrit le livre.',
      'Les titres des chapitres sont du traducteur : il le dit page 23. Le texte ancien n’en a pas.',
      'Paul Sabatier avait étudié à la Faculté de théologie protestante de Paris. Ses notes et son étude, où il donne ses opinions, ne sont pas dans l’app.',
      'Le texte vient d’une lecture automatique des images du livre. Vigilia l’a comparé, mot à mot, à une seconde lecture, puis l’a relu en entier face aux pages.',
      'Les numéros au fil du texte sont ceux du livre imprimé. Les éditions d’aujourd’hui coupent autrement : leur chapitre I a six versets, celui-ci douze.',
      'Le livre imprimé écrit « quadrain » au chapitre I. Il ouvre au chapitre X un guillemet qu’il ne ferme pas, et le chapitre XV n’a pas de numéro 1. L’app le laisse ainsi.',
    ],
    leftOut: [
      'Le texte grec, que le livre donne avant la traduction.',
      'Les notes de bas de page, et leurs appels.',
      'L’introduction et l’étude historique et critique du traducteur.',
    ],
  },
  split: (blocks) => splitChapters(blocks.map(arrange), PLAN),
};
