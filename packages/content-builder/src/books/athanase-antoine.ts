/**
 * La *Vie de saint Antoine* de saint Athanase, traduite par Arnauld d'Andilly, dans une langue que quelqu'un a rajeunie sans se nommer. Vigilia
 * l'a comparée, mot à mot, aux images de l'édition de 1736 (archive.org, « LesViesDesSaintsPeresDesDeeserts »).
 */
import { ANTONY_CORRECTIONS } from './athanase-corrections.ts';
import type { BookRecipe } from './build-book.ts';
import { listDivisions } from './book-page.ts';
import { ATHANASIUS_OF_ALEXANDRIA } from './fathers.ts';
import { splitHeaded, type HeadedPlan } from './split-headed.ts';

const WORK = 'cpg-2101/versions/la-vie-de-sainte-antoine';

const PLAN: HeadedPlan = {
  name: 'Vie de saint Antoine',
  opening: 'Préface',
  count: 94,
  misnumbered: { 39: 'IXL', 49: 'IL', 89: 'IXC' },
  cutWords: [],
};

export const ATHANASIUS_ON_ANTONY: BookRecipe = {
  source: 'livre-vie-de-saint-antoine',
  id: 'vie-de-saint-antoine',
  pages: listDivisions(WORK, 2, 96),
  corrections: ANTONY_CORRECTIONS,
  digest: '26383e526037549dcf68e962aa412abd2a4ae52dfb2768f08c2b40ea2960d2a2',
  about: {
    title: 'Vie de saint Antoine',
    author: ATHANASIUS_OF_ALEXANDRIA.name,
    father: ATHANASIUS_OF_ALEXANDRIA,
    translator: 'Robert Arnauld d’Andilly',
    edition:
      'Les Vies des saints Pères des déserts, Louis Josse, Paris, 1733, d’après la Bibliothek der Kirchenväter, université de Fribourg',
    url: `https://bkv.unifr.ch/fr/works/${WORK}`,
    histories: [],
    notices: [
      'La langue a été rajeunie : quelqu’un, qui ne se nomme pas, a changé des mots d’Arnauld d’Andilly. Ce n’est donc pas, mot pour mot, le livre imprimé.',
      'Vigilia l’a comparé aux images de l’édition de 1736 : aucun passage ne manque. Les pages citées plus bas sont celles de cette édition.',
      'Quelques fautes d’accord ou d’accent restent : le livre imprimé ne permettait pas de les trancher. Les renvois à la Bible, entre parenthèses, sont ceux de la source ; Vigilia ne les a pas contrôlés.',
    ],
    leftOut: [
      'Les titres des trente-trois chapitres du livre imprimé. La source en compte quatre-vingt-quatorze, sans titre.',
      'La seule note de la source, au chapitre LXVII.',
    ],
  },
  split: (blocks) => splitHeaded(blocks, PLAN),
};
