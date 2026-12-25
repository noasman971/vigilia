// « Allelúja » ajouté ou ôté, d'après LanguageTextTools.pm (`suppress_alleluia` l. 38-51,
// `process_inline_alleluias` l. 54-72, `ensure_single_alleluia` l. 77-95, `ensure_double_alleluia` l. 102-118,
// `alleluia_ant` l. 121-128) et horas.pl (`postprocess_vr` l. 688-701, `postprocess_short_resp` l. 705-734) de
// Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * « Allelúja » des antiennes, des versets et des répons brefs (`docs/office.md`, section 4.3). Fonctions sur le
 * texte seul ; `seasonal-alleluia.ts` les applique selon le jour. Le mot vient de la base (`readAlleluiaWord`) : il
 * n'est jamais écrit dans le code.
 *
 * Ordre de DO, à garder : l'ajout d'abord ; puis la comparaison de l'antienne au début du psaume ; le retrait en
 * dernier, à l'affichage. Une antienne à « Allelúja » n'est donc jamais « reprise » par son psaume, même au temps
 * qui ôte cet « Allelúja ».
 */
import { endsWithMissingMark } from '../../text/kept-references.ts';

/** Une forme du mot, comme `$alleluia_regexp` (`allelúja`, `alleluia`…). */
const ALLELUIA = 'allel[uú][ij]a';

const ENDS_WITH_ALLELUIA = new RegExp(`${ALLELUIA}\\p{P}?\\)?\\s*$`, 'iu');
const ENDS_WITH_TWO_ALLELUIAS = new RegExp(`${ALLELUIA}[,.] ${ALLELUIA}\\p{P}?\\s*$`, 'iu');
const ANY_ALLELUIA = new RegExp(`[,.]?\\s*${ALLELUIA}`, 'giu');
const INLINE_ALLELUIA = new RegExp(`\\((${ALLELUIA}.*?)\\)`, 'gisu');

/** Chaque ligne d'antienne d'un texte. */
const ANTIPHON_LINES = /^[^\S\n]*Ant\. .*$/gmu;

/** Ponctuation et blancs de la fin, que l'ajout remplace. */
const FINAL_PUNCTUATION = /\p{P}?\s*$/u;

/**
 * Texte qui finit par « allelúja » : ajouté s'il n'y en a pas (« …verbis suis, allelúja. »). Un texte vide le
 * reste ; un texte qui finit par la marque d'une cible absente la garde entière.
 * @param text Antienne, verset ou réponse.
 * @param word « Allelúja », tel que la base l'écrit (`readAlleluiaWord`).
 */
export function ensureSingleAlleluia(text: string, word: string): string {
  if (text === '' || ENDS_WITH_ALLELUIA.test(text) || endsWithMissingMark(text)) return text;
  return text.replace(FINAL_PUNCTUATION, () => `, ${word.toLowerCase()}.`);
}

/**
 * Répons bref du temps pascal : il finit par « , * Allelúja, allelúja. », et son ancien astérisque est ôté. Rien
 * ne change s'il a déjà les deux.
 * @param text Ligne du répons.
 * @param word « Allelúja », tel que la base l'écrit.
 */
export function ensureDoubleAlleluia(text: string, word: string): string {
  if (ENDS_WITH_TWO_ALLELUIAS.test(text)) return text;
  return text
    .replace(/\s*\*\s*(.)/u, (_match, next: string) => ` ${next.toLowerCase()}`)
    .replace(FINAL_PUNCTUATION, () => `, * ${word}, ${word.toLowerCase()}.`);
}

/**
 * Antienne « Allelúja, * allelúja, allelúja. » du temps pascal (`alleluia_ant`).
 * @param word « Allelúja », tel que la base l'écrit.
 */
export function buildAlleluiaAntiphon(word: string): string {
  const lower = word.toLowerCase();
  return `${word}, * ${lower}, ${lower}.`;
}

/**
 * Verset et réponse du temps pascal : « allelúja » à la fin de chacun (`postprocess_vr`). DO ne garde que les deux
 * premières parts, et met toujours un saut de ligne entre elles, même sans réponse. Une ligne chacune ici : DO laisse
 * une ligne vide entre elles quand le verset avait déjà le sien.
 * @param text « V. … », puis « R. … ».
 * @param word « Allelúja », tel que la base l'écrit.
 */
export function addAlleluiaToVersicle(text: string, word: string): string {
  const [versicle = '', response = ''] = text.split(/(?=^\s*R\/?\.)/mu);
  return `${ensureSingleAlleluia(versicle, word).trimEnd()}\n${ensureSingleAlleluia(response, word)}`;
}

/** Où en est la lecture d'un répons bref : réponses « R. » passées, verset ouvert, répons fini. */
type ShortResponsoryState = { responses: number; isInVerse: boolean; isOver: boolean };

/** Une ligne du répons bref lui-même, de « R.br. » à la troisième réponse « R. » qui la suit. */
function adaptResponsoryLine(line: string, word: string, state: ShortResponsoryState): string {
  if (/^V\./.test(line)) state.isInVerse = true;
  if (!/^R\./.test(line)) return line;
  if (!/^R\.br\./.test(line)) {
    state.responses += 1;
    state.isOver = state.responses >= 3;
  }
  if (!state.isInVerse) return ensureDoubleAlleluia(line, word);
  state.isInVerse = false;
  return `R. ${word}, ${word.toLowerCase()}.`;
}

/**
 * Répons bref du temps pascal, puis le verset qui le suit (`postprocess_short_resp`) : deux « Allelúja » au
 * répons, qui remplacent aussi la réponse au verset ; un seul au verset d'après.
 * @param lines Lignes, de « R.br. … » au dernier « R. … ».
 * @param word « Allelúja », tel que la base l'écrit.
 */
export function addAlleluiaToShortResponsory(lines: readonly string[], word: string): readonly string[] {
  const state: ShortResponsoryState = { responses: 0, isInVerse: false, isOver: true };
  return lines.map((line) => {
    if (/^R\.br\./.test(line)) state.isOver = false;
    if (!state.isOver) return adaptResponsoryLine(line, word, state);
    return /^[VR]\./.test(line) ? ensureSingleAlleluia(line, word) : line;
  });
}

/**
 * « (Allelúja.) » écrit pour le temps pascal (25 mars) : dit alors, sans ses parenthèses ; ôté le reste de
 * l'année (`process_inline_alleluias`).
 * @param text Texte.
 * @param isPaschaltide Vrai au temps pascal.
 */
export function resolveInlineAlleluias(text: string, isPaschaltide: boolean): string {
  return text.replace(INLINE_ALLELUIA, (_match, inner: string) => (isPaschaltide ? ` ${inner} ` : ''));
}

/**
 * Texte sans aucun « Allelúja », avec la virgule ou le point qui le précède (`suppress_alleluia`).
 * @param text Texte.
 */
export function removeAlleluias(text: string): string {
  return text.replace(ANY_ALLELUIA, '');
}

/**
 * Texte dont les antiennes seules, lignes « Ant. … », n'ont plus d'« Allelúja ».
 * @param text Texte rendu, une ligne par antienne.
 */
export function removeAntiphonAlleluias(text: string): string {
  return text.replace(ANTIPHON_LINES, removeAlleluias);
}
