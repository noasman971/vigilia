/**
 * *La Didachè*, d'un auteur inconnu, traduite par l'abbé Auguste Laurent : les seize chapitres seuls. Wikisource en dit les pages validées, et un passage
 * y manque pourtant : le texte a été comparé, page par page, aux images du livre de 1907 (`docs/livres.md`).
 */
import type { BookRecipe, BookRemoval } from './build-book.ts';
import { splitNumbered, type NumberedPlan } from './split-numbered.ts';
import { describeAddresses } from './wikisource-address.ts';
import type { SourceBlock } from './wikisource-html.ts';

const PAGE = 'Doctrine des Apôtres - Épitre de Barnabé/5';

/** Renvois aux notes du livre, que l'app ne prend pas. */
const REMOVED: readonly BookRemoval[] = [
  { after: 'n’aurez pas d’ennemis', removed: ' (⟦Notes critiques⟧)', page: 3 },
  { after: 'à qui tu donnes\u202f»', removed: ' (⟦Notes critiques⟧)', page: 5 },
  { after: 'plus que ta vie', removed: ' (⟦Intr. Notes critiques⟧)', page: 7 },
  { after: 'arrivera ou non', removed: ' (⟦Notes critiques⟧)', page: 9 },
  { after: 'racheter tes péchés', removed: ' (⟦Notes crit⟧.)', page: 11 },
  { after: 'des dieux morts', removed: ' (⟦Notes⟧)', page: 15 },
  { after: 'ont agi de même', removed: ' (⟦Notes⟧)', page: 23 },
  { after: 'et la gauche', removed: ' (⟦Notes⟧)', page: 23 },
];

/** Vieux titre, sous celui du livre : « À savoir » le donne. */
const OLD_TITLE = 'Doctrine du Seigneur enseignée aux nations par les douze Apôtres.';

/** Suite d'une prière que Wikisource coupe là où la page imprimée finit, ou change de retrait. */
const CONTINUED = /^(?:Qu’ainsi ton|Car à toi est|Qui as donné|Mais à nous|Rassemble-la) /u;
/** Versets du chapitre X que Wikisource met à la suite : le livre imprimé les commence à la ligne. */
const VERSE_START = / (?=\[3\] C’est toi|\[5\] Souviens-toi|\[6\] Vienne )/u;
/** Marque de retrait de Wikisource, invisible. */
const INDENT = '\uFEFF';

/** Un seul titre, et les prières en alinéas entiers. Aucun mot ne change. */
function arrange(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  const arranged: SourceBlock[] = [];
  for (const block of blocks) {
    const text = block.text.replaceAll(INDENT, '');
    const last = arranged.at(-1);
    if (text === OLD_TITLE) continue;
    const isHeadingEnd = block.kind === 'heading' && last?.kind === 'heading';
    if (last !== undefined && (isHeadingEnd || CONTINUED.test(text))) {
      arranged[arranged.length - 1] = { ...last, text: `${last.text} ${text}` };
    } else arranged.push({ ...block, text });
  }
  return arranged.flatMap((block) => block.text.split(VERSE_START).map((text) => ({ ...block, text })));
}

const PLAN: NumberedPlan = {
  parts: [{ name: 'La Didachè', heading: 'La Doctrine des douze Apôtres', count: 16 }],
  cutWords: [],
};

export const DIDACHE: BookRecipe = {
  source: 'livre-didache',
  id: 'didache',
  pages: [{ page: PAGE, start: 'LA_DOCTRINE_DES_DOUZE_APÔTRES', progress: 'C' }],
  removed: REMOVED,
  corrections: [
    { copied: 'comme toi-même, et', shown: 'comme toi-même\u202f; et', page: 3 },
    // Dix-neuf mots que Wikisource saute, au passage d'une page à l'autre.
    {
      copied: '[3] Tu ne garderas pas',
      shown:
        '[3] Tu ne te parjureras pas, tu ne diras pas de faux témoignage\u202f», tu ne tiendras pas de propos médisants, tu ne garderas pas',
      page: 7,
    },
    // La page a « (5] » : le crochet qui ferme est bon.
    { copied: '(5) Alors', shown: '[5] Alors', page: 27 },
  ],
  digest: '1cc69e230b86d1aab2735057db607b46e785f5d6ef37f90fb4b186b60f54700e',
  about: {
    title: 'La Didachè',
    author: 'Anonyme',
    ancient: { written: 'écrit au Ier siècle, ou au début du IIe' },
    translator: 'l’abbé Auguste Laurent',
    edition:
      'Les Pères apostoliques, I-II, Doctrine des Apôtres, Épître de Barnabé, A. Picard et fils, Paris, 1907, pages 3 à 29',
    ...describeAddresses(PAGE),
    notices: [
      'L’auteur est inconnu. Le vieux titre, « Doctrine du Seigneur enseignée aux nations par les douze Apôtres », dit d’où vient la doctrine, pas qui a écrit le livre.',
      'Le traducteur était curé-doyen de Bourbonne-les-Bains. L’abbé Hippolyte Hemmer a revu sa traduction : l’avertissement du livre le dit.',
      'Les nombres entre crochets sont les versets, comme dans le livre imprimé. Il ne marque pas le premier de chaque chapitre.',
      'Les prières des chapitres VIII, IX et X sont en lignes courtes dans le livre imprimé. L’app les met à la suite.',
      'Le texte a été comparé, page par page, aux images du livre.',
    ],
    leftOut: [
      'L’introduction, et le texte grec, que le livre donne en face de la traduction.',
      'Le vieux texte latin, au bas des pages 3 à 15.',
      'Les notes, et les huit renvois du texte à ces notes, comme « (Notes critiques) ».',
      'L’Épître de Barnabé, dans le même volume.',
    ],
  },
  split: (blocks) => splitNumbered(arrange(blocks), PLAN),
};
