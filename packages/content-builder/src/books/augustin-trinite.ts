/**
 * Le traité *De la Trinité* de saint Augustin, traduit par deux prêtres, M. Duchassaing et M. Devoille. La source de Fribourg a lu le livre à la
 * machine, sans le relire : Vigilia l'a comparé, mot à mot, à deux lectures des pages imprimées (`docs/livres.md`).
 */
import { arrangeAugustine } from './augustin-blocks.ts';
import { repairCopy } from './augustin-copy.ts';
import { TRINITY_CORRECTIONS } from './augustin-trinite-corrections.ts';
import { TRINITY_TITLE_WORDS } from './augustin-trinite-titles.ts';
import { listDivisions } from './book-page.ts';
import type { BookRecipe } from './build-book.ts';
import { AUGUSTINE_OF_HIPPO } from './fathers.ts';
import { joinParagraphs } from './printed-page.ts';
import { splitChapters, type ChapteredPart } from './split-chapters.ts';
import type { SourceBlock } from './wikisource-html.ts';

const WORK = 'cpl-329/versions/de-la-trinite';

const PARTS: readonly ChapteredPart[] = [
  { heading: 'LIVRE I', name: 'Livre premier', count: 13 },
  { heading: 'LIVRE II', name: 'Livre deuxième', opening: 'PRÉFACE.', count: 18 },
  { heading: 'LIVRE III', name: 'Livre troisième', opening: 'PRÉFACE.', count: 11 },
  { heading: 'LIVRE IV', name: 'Livre quatrième', opening: 'PRÉFACE.', count: 21 },
  { heading: 'LIVRE V', name: 'Livre cinquième', count: 16 },
  { heading: 'LIVRE VI', name: 'Livre sixième', count: 10 },
  { heading: 'LIVRE VII', name: 'Livre septième', count: 6 },
  { heading: 'LIVRE VIII', name: 'Livre huitième', opening: 'PROLOGUE.', count: 10 },
  { heading: 'LIVRE IX', name: 'Livre neuvième', count: 12 },
  { heading: 'LIVRE X', name: 'Livre dixième', count: 12 },
  { heading: 'LIVRE XI', name: 'Livre onzième', count: 11 },
  { heading: 'LIVRE XII', name: 'Livre douzième', count: 15 },
  { heading: 'LIVRE XIII', name: 'Livre treizième', count: 20 },
  { heading: 'LIVRE XIV', name: 'Livre quatorzième', count: 19 },
  { heading: 'LIVRE XV', name: 'Livre quinzième', count: 28 },
];

/** Alinéas que la copie coupe au bout d'une page, devant une capitale ou un tiret : le livre continue. Leurs premiers mots. */
const CUT_PARAGRAPHS = [
  '« Personne ne connaît ce qui est en Dieu',
  '« Je ne jugerai point ». Et en effet',
  'Ne condamnez point mon travail',
  'Dieu, car qui pourrait produire',
  'Connais-toi, ni ce que signifie',
  '— deux choses tellement unies',
  'ÂME.',
  '« Qui sait si l’esprit',
  'Sagesse adresse-t-il',
];

/** Le dernier alinéa nomme les traducteurs : c'est dit dans « À propos ». */
const isPrinterEnd = ({ text }: SourceBlock): boolean =>
  /^(?:Les dix derniers livres|Les cinq premiers livres)/u.test(text);

/**
 * Une seule forme pour les titres : le livre les imprime en capitales, sauf les mots que saint Augustin discute, qui y sont en italique ; et il écrit une
 * fois « CHAPITRE I », au livre II, là où il écrit partout ailleurs « CHAPITRE PREMIER ». La copie met en simple alinéa un titre de chapitre, au livre IX.
 */
function alignTitle(block: SourceBlock): SourceBlock {
  const { kind, text } = block;
  if (text === 'CHAPITRE I.') return { ...block, text: 'CHAPITRE PREMIER.' };
  if (/^CHAPITRE [IVXL]+\.$/u.test(text)) return { ...block, kind: 'heading' };
  const isTitle = (kind === 'heading' && text.startsWith('Livre ')) || text.startsWith('CHICANES DES ARIENS');
  return isTitle ? { ...block, text: text.toUpperCase() } : block;
}

function arrange(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  const kept = blocks.filter((block) => !isPrinterEnd(block)).map(alignTitle);
  return arrangeAugustine(repairCopy(joinParagraphs(kept, CUT_PARAGRAPHS), []), TRINITY_TITLE_WORDS);
}

export const AUGUSTINE_TRINITY: BookRecipe = {
  source: 'livre-de-la-trinite',
  id: 'de-la-trinite',
  pages: listDivisions(WORK, 2, 241),
  corrections: TRINITY_CORRECTIONS,
  digest: '5e50268588ae72dfbfdb7a8e560ade633f4669f5531722ca871474b420c8cf44',
  about: {
    title: 'De la Trinité',
    author: AUGUSTINE_OF_HIPPO.name,
    father: AUGUSTINE_OF_HIPPO,
    translator: 'M. Duchassaing (livres I à V) et Augustin Devoille (livres VI à XV)',
    edition:
      'Œuvres complètes de saint Augustin, sous la direction de M. Raulx, tome douzième, L. Guérin et Cie, Bar-le-Duc, 1868, pages 345 à 573, d’après la Bibliothek der Kirchenväter, université de Fribourg',
    url: `https://bkv.unifr.ch/fr/works/${WORK}`,
    histories: [],
    notices: [
      'La source avait lu le livre à la machine, sans le relire. Vigilia l’a comparé, mot à mot, à deux lectures des pages imprimées, et chaque chapitre à une traduction anglaise entière : aucun passage ne manque.',
      'Le livre imprime les titres des chapitres en capitales, souvent sans accents. L’app les écrit en minuscules, et y remet les accents.',
      'Les renvois à la Bible et les quelques notes du traducteur sont entre parenthèses. Dans le livre imprimé, ils sont au bas des pages.',
      'Les fautes de l’imprimeur restent : au livre XV, « la parole des homme », et un renvoi à l’Ecclésiastique sans chapitre ni verset.',
      'La source a rajeuni quelques mots, et n’a pas gardé l’italique du livre.',
    ],
    leftOut: [
      'L’avertissement du traducteur.',
      'L’argument qu’il met en tête de chaque livre.',
      'Les numéros des paragraphes.',
    ],
  },
  split: (blocks) => splitChapters(arrange(blocks), { parts: PARTS, gaps: [], cutWords: [] }),
};
