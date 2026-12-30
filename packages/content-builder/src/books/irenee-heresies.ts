/**
 * *Contre les hérésies* de saint Irénée, traduit par Genoude, qui saute des passages : les plus longs se disent à leur place (`docs/livres.md`).
 * Wikisource donne une page à chaque chapitre : la recette demande plutôt les pages du volume, un livre à la fois.
 */
import type { BookGap } from './book-gaps.ts';
import type { BookRecipe } from './build-book.ts';
import { IRENAEUS_OF_LYONS } from './fathers.ts';
import { HERESIES_CORRECTIONS } from './irenee-corrections.ts';
import { splitChapters, type ChapteredPart } from './split-chapters.ts';
import { describeAddresses } from './wikisource-address.ts';

const TOME = 'Les Pères de l’Église/Tome 3';

type VolumePart = ChapteredPart & {
  readonly heading: string;
  readonly page: string;
  readonly from: number;
  readonly to: number;
};

const PARTS: readonly VolumePart[] = [
  {
    ...{ heading: 'LIVRE PREMIER.', name: 'Livre premier', count: 31, untitled: [2] },
    ...{ opening: 'AVANT-PROPOS DU PREMIER LIVRE.', page: `${TOME}/Livre I`, from: 63, to: 149 },
  },
  {
    ...{ heading: 'LIVRE SECOND.', name: 'Livre second', count: 35 },
    opening: { missing: 'L’avant-propos de ce livre manque à cette traduction.' },
    ...{ page: `${TOME}/Livre II`, from: 151, to: 269 },
  },
  {
    ...{ heading: 'LIVRE TROISIÈME.', name: 'Livre troisième', count: 25 },
    ...{ opening: 'AVANT-PROPOS.', page: `${TOME}/Livre III`, from: 271, to: 386 },
  },
  {
    ...{ heading: 'LIVRE QUATRIÈME.', name: 'Livre quatrième', count: 41 },
    ...{ opening: 'AVANT-PROPOS.', page: `${TOME}/Livre IV`, from: 387, to: 548 },
  },
  {
    ...{ heading: 'LIVRE CINQUIÈME.', name: 'Livre cinquième', count: 36 },
    ...{ opening: 'AVANT-PROPOS.', page: `${TOME}/Livre V`, from: 549, to: 657 },
  },
];

const GAPS: readonly BookGap[] = [
  {
    ...{ chapter: '1.30', after: 'nature aqueuse.' },
    note: 'Ici, cette traduction saute onze paragraphes sur quinze : ce que ces sectes disent de la création, d’Adam et Ève, des prophètes et de Jésus.',
  },
  {
    ...{ chapter: '1.31', after: 'la science parfaite.' },
    note: 'Un paragraphe manque ici à cette traduction : saint Irénée y espère que ces hérétiques reviendront à Dieu.',
  },
  {
    ...{ chapter: '2.17', after: 'en son pouvoir.' },
    note: 'La fin du chapitre manque à cette traduction : un paragraphe, sur la même ignorance.',
  },
  {
    ...{ chapter: '2.19', after: 'ce qui est contradictoire.' },
    note: 'Un court paragraphe manque ici à cette traduction, sur la naissance de cette semence.',
  },
  {
    ...{ chapter: '2.22', after: 'en avant de tous.' },
    note: 'La fin du chapitre manque à cette traduction : deux paragraphes sur l’âge du Christ quand il enseignait.',
  },
  {
    ...{ chapter: '2.23', after: null },
    note: 'Un chapitre entier manque ici à cette traduction, le vingt-troisième des autres éditions, sur la femme guérie d’une perte de sang.',
  },
  {
    ...{ chapter: '4.20', after: 'et l’homme à Dieu.' },
    note: 'La fin de ce paragraphe manque à cette traduction : des lignes célèbres sur la gloire de Dieu et la vie de l’homme.',
  },
];

export const IRENAEUS_HERESIES: BookRecipe = {
  source: 'livre-contre-les-heresies',
  id: 'contre-les-heresies',
  pages: PARTS.map(({ heading, from, to }) => ({
    volume: "Genoude - Les Pères de l'Eglise, vol. 3.djvu",
    ...{ from, to, start: heading.replaceAll(' ', '_') },
  })),
  corrections: HERESIES_CORRECTIONS,
  digest: '117da52f4bb7130832d5233087fc18bafa32c2c40c32a98a57d28b6442932d74',
  about: {
    title: 'Contre les hérésies',
    author: IRENAEUS_OF_LYONS.name,
    father: IRENAEUS_OF_LYONS,
    translator: 'Antoine-Eugène de Genoude',
    edition: 'Les Pères de l’Église, tome troisième, Sapia, Paris, 1838, pages 7 à 601',
    ...describeAddresses(
      TOME,
      PARTS.map(({ name, page }) => ({ title: name, page })),
    ),
    notices: [
      'Genoude traduit librement. Aux livres I et II, il resserre souvent le texte, et il saute des paragraphes entiers. L’app les dit à leur place, d’après une traduction anglaise entière (Roberts et Rambaut). Des phrases manquent aussi, qu’elle ne dit pas.',
      'Au livre II, les chapitres XXIII à XXVI sont les chapitres XXIV à XXVII des autres éditions. Les chapitres XXVI et XXVII traduisent deux fois le même.',
      'À la fin du livre V, dès le chapitre XXXII, saint Irénée attend un règne du Christ de mille ans sur la terre. Le traducteur le dit en note : c’est « l’erreur des millénaires, qui n’avait pas encore été condamnée par l’Église du temps où vivait ce saint ».',
      'Le traducteur écrit « Plerum » pour Plérôme, et « Æons » pour Éons. « Lacune », entre parenthèses, est de lui.',
    ],
    leftOut: [
      'L’introduction du tome, l’étude « De la tradition, d’après saint Irénée » et la notice sur sa vie, qui ne sont pas de saint Irénée.',
      'L’unique note du traducteur, au livre V, citée plus haut dans « À savoir ».',
    ],
  },
  split: (blocks) => splitChapters(blocks, { parts: PARTS, gaps: GAPS, cutWords: [] }),
};
