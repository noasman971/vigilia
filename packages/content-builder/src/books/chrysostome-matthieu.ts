/**
 * Les *Homélies sur saint Matthieu* de saint Jean Chrysostome, dans la traduction que J.-B. Jeannin a revue. La source de Fribourg l'a lue à la
 * machine, sans la relire : Vigilia l'a comparée, mot à mot, aux pages imprimées (`docs/livres.md`).
 */
import { listDivisions } from './book-page.ts';
import type { BookRecipe } from './build-book.ts';
import { MATTHEW_CORRECTIONS } from './chrysostome-matthieu-corrections.ts';
import { MATTHEW_CUT_PARAGRAPHS } from './chrysostome-matthieu-cuts.ts';
import { MATTHEW_VERSE_WORDS } from './chrysostome-matthieu-verses.ts';
import { JOHN_CHRYSOSTOM } from './fathers.ts';
import { readGospelVerse } from './gospel-verses.ts';
import { freeParagraphs, takeHomilyHeads } from './homily-heads.ts';
import { dropLineQuotes, dropNotes, repairSigns, repairSpaces, type StrayNote } from './machine-copy.ts';
import { dropPageNumbers, dropPageRuns, joinParagraphs, type PageRun } from './printed-page.ts';
import { splitHomilies } from './split-homilies.ts';
import type { SourceBlock } from './wikisource-html.ts';

const WORK = 'cpg-4424/versions/commentaire-sur-levangile-selon-saint-matthieu';

/** Nombre de passages de chaque homélie. */
const COUNTS = [
  8, 6, 5, 12, 5, 8, 7, 5, 6, 7, 8, 5, 5, 4, 11, 11, 7, 6, 9, 6, 4, 6, 10, 4, 4, 8, 4, 5, 3, 6, 5, 8, 7, 5, 5,
  4, 7, 4, 4, 5, 5, 4, 5, 5, 3, 4, 4, 7, 6, 4, 6, 5, 5, 6, 6, 6, 5, 5, 7, 3, 5, 5, 4, 5, 6, 5, 5, 5, 4, 5, 4,
  4, 4, 5, 5, 5, 6, 4, 5, 4, 5, 6, 4, 4, 4, 4, 4, 4, 4, 4,
];

/** Les pages des tomes VII et VIII : la copie en garde le numéro au milieu du texte, sauf ceux-ci. */
const PAGE_RUNS: readonly PageRun[] = [
  {
    first: 5,
    last: 605,
    missing: [
      15, 34, 40, 41, 55, 79, 80, 81, 96, 110, 140, 156, 166, 196, 198, 201, 212, 213, 215, 251, 258, 269,
      301, 310, 327, 332, 338, 347, 412, 501, 557, 605,
    ],
  },
  { first: 1, last: 89, missing: [5, 43, 44, 45, 46, 47, 48, 49, 50, 58, 64, 87] },
];

/** Notes de bas de page du traducteur. */
const NOTES: readonly StrayNote[] = [
  { from: ' (Le mot pauvres ne traduit', to: 'tremblante.)' },
  { from: ' (Voyez la note de la page', to: '1er.)' },
];

/** La copie perd parfois le point qui suit le dernier mot d'une homélie. */
const closeAmen = (text: string): string => text.replace(/Ainsi soit-il$/u, '$&.');

/** Quatre citations qui en suivent une autre, que le livre n'a pas fermée. */
const KEPT_QUOTES = ['L’homme, » lui dit', 'mauvais » pour', 'Car plusieurs me', 'des vierges folles'];

/** Ce que l'imprimeur met sous la dernière homélie. */
const PRINTED_END = 'FIN DU COMMENTAIRE';

function arrange(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  const whole = dropNotes(joinParagraphs(blocks, MATTHEW_CUT_PARAGRAPHS), NOTES);
  return dropPageNumbers(dropPageRuns(whole, PAGE_RUNS))
    .map((block) => ({
      ...block,
      text: closeAmen(repairSpaces(dropLineQuotes(repairSigns(block.text), KEPT_QUOTES)).trim()),
    }))
    .filter(({ text }) => text !== '' && !text.startsWith(PRINTED_END));
}

export const CHRYSOSTOM_MATTHEW: BookRecipe = {
  source: 'livre-homelies-sur-matthieu',
  id: 'homelies-sur-matthieu',
  pages: listDivisions(WORK, 2, 579),
  corrections: MATTHEW_CORRECTIONS,
  digest: '42635a2dd2b524771dd8e44ae55940baf1fbdc6ffab1e0d32f58880440c0a353',
  about: {
    title: 'Homélies sur saint Matthieu',
    author: JOHN_CHRYSOSTOM.name,
    father: JOHN_CHRYSOSTOM,
    translator: 'Jean-Baptiste Jeannin, d’après une traduction de 1665',
    edition:
      'Œuvres complètes de saint Jean Chrysostome, sous la direction de M. Jeannin, tome septième, pages 5 à 606, et tome huitième, pages 1 à 89, L. Guérin et Cie, Bar-le-Duc, 1865, d’après la Bibliothek der Kirchenväter, université de Fribourg',
    url: `https://bkv.unifr.ch/fr/works/${WORK}`,
    histories: [],
    notices: [
      'La source avait lu le livre à la machine, sans le relire. Vigilia l’a comparé, mot à mot, aux pages imprimées : aucun passage ne manque.',
      'Le traducteur dit avoir suivi souvent la traduction de 1665, parue sous le nom d’Antoine de Marsilly, qu’il attribue à Le Maistre de Sacy. La sienne est libre, mais suit chaque homélie d’un bout à l’autre.',
      'Le livre imprime en capitales les versets qui ouvrent les homélies, souvent sans accents. L’app les écrit en minuscules, et y remet les accents.',
      'Les numéros entre parenthèses, au milieu du texte, sont ceux des versets expliqués. Les renvois à la Bible sont aussi entre parenthèses.',
      'Les fautes de l’imprimeur restent, surtout dans les renvois à la Bible. Les versets des homélies XXXVIII et XXXIX sont dans l’ordre du livre.',
      'La source a rajeuni quelques mots, et n’a pas gardé l’italique du livre.',
    ],
    leftOut: [
      'L’avertissement du traducteur.',
      'L’analyse qu’il met en tête de chaque homélie.',
      'Ses notes de bas de page.',
    ],
  },
  split: (blocks) => {
    const { verses, passages } = takeHomilyHeads(freeParagraphs(blocks));
    return splitHomilies(arrange(passages), {
      name: 'Homélies',
      homilies: COUNTS.map((count, index) => {
        const head = verses[index];
        const read = head === undefined ? undefined : readGospelVerse(head, MATTHEW_VERSE_WORDS);
        return { title: read?.place ?? '', verse: read?.verse, count };
      }),
      cutWords: [],
    });
  },
};
