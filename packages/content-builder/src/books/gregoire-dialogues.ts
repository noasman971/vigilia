/**
 * *Les Dialogues* de saint Grégoire le Grand, traduits par l'abbé Henry. Aucun site n'en donne le texte : il vient des images du livre de 1855, sur Internet
 * Archive. La lecture automatique a plus de mille fautes : le texte relu est donc dans un fichier, hors de Git (`docs/livres.md`).
 */
import type { BookGap } from './book-gaps.ts';
import type { BookRecipe } from './build-book.ts';
import { GREGORY_THE_GREAT } from './fathers.ts';
import type { ReviewedText } from './reviewed-text.ts';
import { splitChapters, type ChapterPlan } from './split-chapters.ts';
import type { SourceBlock } from './wikisource-html.ts';

const TEXT: ReviewedText = {
  reviewed: 'dialogues.txt',
  from: 25,
  to: 283,
  heading: /^(?:LIVRE [\p{Lu}]+|PRÉFACE|CHAPITRE [IVXL]+)$/u,
};

/** Passages trouvés en comparant chaque chapitre à une traduction anglaise entière (Gardner, Londres, 1911). Titres des chapitres absents : les siens. */
const GAPS: readonly BookGap[] = [
  {
    ...{ chapter: '1.4', after: 'la nature humaine.' },
    note: 'Ici, l’édition passe un récit : le magicien Basile, reçu au monastère sous l’habit de moine, et qu’Équice démasque.',
  },
  {
    ...{ chapter: '1.4', after: 'aucune atteinte.' },
    note: 'Ici, l’édition passe un récit : à Félix, un noble qui lui demande de quel droit il prêche sans être ordonné, Équice répond par une vision.',
  },
  {
    ...{ chapter: '1.9', after: 'les modestes fonctions du sacerdoce.' },
    note: 'Ici, l’édition passe un récit : deux Goths en route vers Ravenne, à qui Boniface donne un petit flacon de vin qui ne s’épuise pas.',
  },
  {
    ...{ chapter: '3.5', after: 'la puissance qui lui a été départie.' },
    note: 'Ici, l’édition passe trois chapitres, VI à VIII de l’ouvrage entier : les évêques Cassius de Narni, André de Fondi et Constance d’Aquin.',
  },
  {
    ...{ chapter: '3.19', after: 'à notre égard.' },
    note: 'Ici, l’édition passe un chapitre, le XXIII de l’ouvrage entier : l’abbé du mont de Préneste et son prêtre.',
  },
  {
    ...{ chapter: '3.29', after: 'été le témoin.' },
    note: 'Ici, l’édition passe un chapitre, le XXXIV de l’ouvrage entier : les diverses sortes de componction.',
  },
  {
    ...{ chapter: '3.32', after: 'en apprécier l’arome.' },
    note: 'La fin du livre manque à cette édition : pourquoi Dieu retire les bons de ce monde, puis le chapitre XXXVIII, la vision de Rédemptus, évêque de Férentino, sur la fin du monde.',
  },
];

const PLAN: ChapterPlan = {
  parts: [
    { heading: 'LIVRE PREMIER', name: 'Livre premier', opening: 'PRÉFACE.', count: 12 },
    { heading: 'LIVRE DEUXIÈME', name: 'Livre deuxième', opening: 'PRÉFACE.', count: 38 },
    { heading: 'LIVRE TROISIÈME', name: 'Livre troisième', opening: 'PRÉFACE.', count: 32 },
    {
      name: 'Livre quatrième',
      absent:
        'L’édition n’a pas ce livre, le dernier de l’ouvrage : saint Grégoire y parle de l’âme après la mort, et de la prière pour les morts. Le traducteur l’a laissé, et le dit dans son introduction.',
    },
  ],
  gaps: GAPS,
  cutWords: [],
};

/** Le livre écrit « CHAPITRE I », sans point. */
const arrange = (block: SourceBlock): SourceBlock => {
  if (block.kind !== 'heading' || block.text.startsWith('LIVRE')) return block;
  return { ...block, text: block.text === 'CHAPITRE I' ? 'CHAPITRE PREMIER.' : `${block.text}.` };
};

export const GREGORY_DIALOGUES: BookRecipe = {
  source: 'livre-dialogues',
  id: 'dialogues',
  pages: [TEXT],
  digest: '3144881190b1f670b75354332a7186bc2b4c27482ef203fde1a691561b57b0ed',
  about: {
    title: 'Les Dialogues',
    author: 'Saint Grégoire le Grand',
    father: GREGORY_THE_GREAT,
    translator: 'L’abbé Henry',
    edition:
      'Les Dialogues de S. Grégoire le Grand sur la vie et les miracles des Pères d’Italie, Mame, Tours, 1855, pages 25 à 283',
    url: 'https://archive.org/details/les-dialogues-de-saint-gregoire-le-grand-000000165',
    histories: [],
    notices: [
      'Cette édition est abrégée. Il y manque tout le livre quatrième, six chapitres du livre troisième et plusieurs récits. L’app le dit à la place de chacun.',
      'Le traducteur le dit dans son introduction : il laisse ce qui lui paraît trop abstrait, ou moins utile à ses lecteurs, et des détails de morale qu’il juge prudent de taire. Ainsi, au livre deuxième, chapitre VIII, il ne raconte pas le piège que le prêtre Florent tend aux moines : il écrit « une occasion prochaine de péché ».',
      'Au livre troisième, les chapitres sont donc décalés : les chapitres VI à XIX sont les chapitres IX à XXII des autres éditions, les chapitres XX à XXIX leurs chapitres XXIV à XXXIII, et les chapitres XXX à XXXII leurs chapitres XXXV à XXXVII.',
      'Les titres des chapitres et les dates entre parenthèses sont dans le livre imprimé. Ils ne sont pas de saint Grégoire.',
      'Le texte vient d’une lecture automatique des images du livre, relue en entier face aux pages, et comparée mot à mot à deux autres lectures.',
      'Le livre imprimé met en italique des paroles de la Bible. L’app ne montre pas ces italiques.',
      'Le livre imprimé ouvre des guillemets qu’il ne ferme pas, met parfois un point pour une virgule, et écrit « Intérorine » et « Intérocrine » pour le même lieu. L’app le laisse ainsi.',
    ],
    leftOut: [
      'Les notes de bas de page, et leurs appels.',
      'L’introduction du traducteur, les approbations des évêques et la table.',
    ],
  },
  split: (blocks) => splitChapters(blocks.map(arrange), PLAN),
};
