/**
 * *Les Catéchèses* de saint Cyrille de Jérusalem, traduites par Antoine Faivre. Aucun site n'en donne le texte : il vient des images des deux tomes de 1844,
 * sur Internet Archive, et attend, relu, dans deux fichiers hors de Git (`docs/livres.md`).
 */
import type { BookRecipe } from './build-book.ts';
import { CYRIL_OF_JERUSALEM } from './fathers.ts';
import type { ReviewedText } from './reviewed-text.ts';
import { splitDiscourses, type DiscoursesPlan } from './split-discourses.ts';

const HEADING = /^(?:PROCATÉCHÈSE|[\p{Lu}-]+ CATÉCHÈSE)$/u;

/** Pages imprimées de chaque catéchèse. Entre elles : sommaires, notes et observations du traducteur. */
const FIRST_VOLUME: ReviewedText = {
  reviewed: 'catecheses-1.txt',
  pages: [
    [1, 18],
    [72, 78],
    [82, 100],
    [110, 125],
    [133, 162],
    [177, 189],
    [201, 201],
    [203, 234],
    [256, 268],
    [274, 280],
    [285, 300],
    [304, 326],
    [342, 363],
    [373, 373],
    [375, 406],
  ],
  heading: HEADING,
};

const SECOND_VOLUME: ReviewedText = {
  reviewed: 'catecheses-2.txt',
  pages: [
    [1, 1],
    [3, 46],
    [63, 94],
    [106, 142],
    [159, 191],
    [214, 214],
    [216, 251],
    [261, 293],
    [314, 321],
    [331, 336],
    [341, 346],
    [355, 360],
    [370, 382],
  ],
  heading: HEADING,
};

/** Les alinéas numérotés sont ceux des éditions savantes : aucun ne manque. */
const PLAN: DiscoursesPlan = {
  name: 'Les Catéchèses',
  unit: 'catechesis',
  opening: { name: 'Procatéchèse', count: 17 },
  counts: [6, 20, 16, 37, 13, 36, 16, 8, 16, 20, 24, 34, 41, 30, 33, 32, 38, 35, 11, 8, 7, 9, 23],
  withoutFirstNumber: [12],
};

export const CYRIL_CATECHESES: BookRecipe = {
  source: 'livre-catecheses',
  id: 'catecheses',
  pages: [FIRST_VOLUME, SECOND_VOLUME],
  digest: 'cbc336c4e3986dbe6e3dc41c6f42cb4f24ca9c818b0f101ed95a2d35fe35ae3b',
  about: {
    title: 'Les Catéchèses',
    author: 'Saint Cyrille de Jérusalem',
    father: CYRIL_OF_JERUSALEM,
    translator: 'Antoine Faivre',
    edition: 'Œuvres complètes de saint Cyrille de Jérusalem, Pélagaud, Lyon, 1844, deux tomes',
    url: 'https://archive.org/details/CyrilleDeJerusalemOeuvresCompletes1',
    otherSources: [
      {
        of: 'Catéchèses XIII à XXIII',
        url: 'https://archive.org/details/CyrilleDejerusalemOeuvresCompletes2',
      },
    ],
    histories: [],
    notices: [
      'Saint Cyrille parle à ceux qui vont être baptisés, puis, dans les cinq dernières catéchèses, dites mystagogiques, aux nouveaux baptisés. Des savants donnent ces cinq-là à son successeur, Jean de Jérusalem.',
      'Le traducteur développe souvent le texte au lieu de le suivre mot à mot. Dans la sixième catéchèse, il laisse en latin un passage sur les Manichéens.',
      'Les titres et les passages de la Bible en tête de chaque catéchèse sont dans le livre imprimé, comme les renvois à la Bible. Quelques renvois y sont faux : l’app les laisse. Ainsi « Isaï. LV, 14 » pour le chapitre XLV, ou « 2 Petr. I, 54 » pour le verset 4.',
      'La quatrième catéchèse numérote ses dogmes de travers, comme le livre imprimé. La douzième n’y a pas de numéro I.',
      'Le texte vient d’une lecture automatique des images du livre, relue en entier face aux pages, et comparée mot à mot à deux autres lectures.',
      'Le livre imprimé met en italique les paroles de la Bible. L’app ne montre pas ces italiques.',
      'L’orthographe est celle du livre : « thrône », « abyme », « phantôme », « oingt ».',
    ],
    leftOut: [
      'Les sommaires, les notes et les dissertations du traducteur, et leurs appels.',
      'Un « supplément » qui suit la seizième catéchèse. Le traducteur dit lui-même qu’il n’est pas de saint Cyrille.',
      'La vie du saint, les préfaces, les observations et les tables.',
      'L’homélie sur le paralytique, la lettre à l’empereur Constance et l’homélie sur la Présentation, à la fin du second tome.',
    ],
  },
  split: (blocks) => splitDiscourses(blocks, PLAN),
};
