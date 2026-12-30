/**
 * L'*Hexaéméron* de saint Basile, traduit par l'abbé Auger. La source a lu l'édition de 1827 à la machine, sans la relire : Vigilia l'a comparée, mot à
 * mot, aux images de cette même édition (archive.org, « homliesdiscour00basi »).
 */
import { HEXAEMERON_CORRECTIONS } from './basile-corrections.ts';
import { listDivisions } from './book-page.ts';
import type { BookRecipe } from './build-book.ts';
import { BASIL_OF_CAESAREA } from './fathers.ts';
import { splitHomilies } from './split-homilies.ts';

const WORK = 'cpg-2835/versions/homelies-sur-lhexaemeron';

/** Le titre de chaque homélie, et les pages de la source qui la portent : une par passage. Les pages sautées sont le « Sommaire » du traducteur. */
const HOMILIES = [
  { title: '« Au commencement Dieu créa le ciel et la terre »', first: 4, last: 14 },
  { title: '« La terre était invisible et informe »', first: 17, last: 24 },
  { title: '« Et Dieu dit : Que le firmament soit fait »', first: 27, last: 36 },
  { title: 'Sur l’assemblage des eaux', first: 39, last: 45 },
  { title: 'Sur les productions de la terre', first: 48, last: 57 },
  { title: 'Sur la création des corps lumineux', first: 60, last: 70 },
  { title: 'Sur les reptiles', first: 73, last: 78 },
  { title: 'Des oiseaux', first: 81, last: 88 },
  { title: 'Sur les animaux terrestres', first: 91, last: 96 },
] as const;

export const BASIL_ON_SIX_DAYS: BookRecipe = {
  source: 'livre-hexaemeron',
  id: 'hexaemeron',
  pages: HOMILIES.flatMap(({ first, last }) => listDivisions(WORK, first, last)),
  corrections: HEXAEMERON_CORRECTIONS,
  digest: 'f80a5831201cbb475ba04dda2a20cce73bc7f6b85ab5186716e4092393cdd757',
  about: {
    title: 'Homélies sur l’Hexaéméron',
    author: BASIL_OF_CAESAREA.name,
    father: BASIL_OF_CAESAREA,
    translator: 'l’abbé Athanase Auger',
    edition:
      'Homélies, discours et lettres choisis de saint Basile le Grand, nouvelle édition, F. Guyot, Lyon, 1827, d’après la Bibliothek der Kirchenväter, université de Fribourg',
    url: `https://bkv.unifr.ch/fr/works/${WORK}`,
    histories: [],
    notices: [
      'L’Hexaéméron, ce sont les six jours de la création. Saint Basile y parle du ciel et des animaux comme les savants de son temps ; le traducteur, dans ses notes, y relève plusieurs erreurs.',
      'La source avait lu le livre à la machine, sans le relire. Vigilia l’a comparé, mot à mot, aux images de la même édition : aucun passage de ces neuf homélies ne manque.',
      'La source a modernisé l’orthographe (« étoit » est devenu « était »). Elle n’a pas gardé l’italique du livre imprimé, qui montrait les mots de la Bible.',
      'Les numéros des passages, et les renvois à la Bible entre parenthèses, sont ceux de la source ; Vigilia n’a pas contrôlé les renvois.',
    ],
    leftOut: [
      'La dixième homélie du livre imprimé, sur la création de l’homme : la source ne l’a pas.',
      'Les sommaires et les notes du traducteur.',
      'Deux passages que le traducteur dit avoir laissés : dans la troisième homélie, quelques exemples tirés du grec ; dans la huitième, une petite phrase sur l’hirondelle.',
    ],
  },
  split: (blocks) =>
    splitHomilies(blocks, {
      name: 'Hexaéméron',
      homilies: HOMILIES.map(({ title, first, last }) => ({ title, count: last - first + 1 })),
      cutWords: [],
    }),
};
