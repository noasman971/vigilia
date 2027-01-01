/**
 * Phrases d'un alinéa : ce qu'on touche pour surligner, et ce que la voix lit. Une coupe ne tombe jamais dans une abréviation
 * (« S. Paul »), ni dans une référence ; dans le doute, deux phrases restent ensemble. Pur ; aucun caractère ne se perd.
 */

/** Places dans l'alinéa, espaces du bout exclus. */
export type Sentence = { readonly start: number; readonly end: number };

/** Fin possible : la ponctuation, puis ce qui ferme. */
const END = /[.!?…]+(?:\s?[»”")\]’]+)*/gu;
/** Ce qui ouvre une phrase, avant sa première lettre. */
const OPENING = /^(?:[—–-]\s*)?(?:[«“"‘(\[]\s*)*/u;
/** Référence ou renvoi, entre parenthèses, après la phrase : elle en est. */
const REFERENCE = /^\s*\((?=[^)]*\d|[^)]*[IVXL]{2,}|[^)]*\b(?:Ibid|Id)\b)[^()]{1,80}\)[.]?/u;
/** « 12. », « XII. » ou « [12] » en tête d'une phrase : le numéro d'un paragraphe, hors de la phrase. */
const PARAGRAPH_NUMBER = /^(?:\[\d{1,3}\]|(?:\d{1,3}|[IVXLC]{1,6})[.])\s(?=[—–-]?\s*[«“"‘(]?\s*\p{Lu})/u;
/** Un numéro seul sur sa ligne n'est pas une phrase. */
const LONE_NUMBER = /^(?:\d+|[IVXLC]+)[.]?$/u;
/** Abréviations qu'un nom, un chiffre ou une capitale peut suivre. */
const ABBREVIATIONS = new Set(
  [
    'S SS St Ste Sts MM M Mgr Mme N B P D V J C',
    'ch Ch chap Chap v vers verset verse Vers s suiv sq seq p pag pp liv Liv l t tom lib cap c n no art q',
    'Ibid ibid Id id etc cf Cf Conf conf Epist Epît Épît épît hom Hom',
    'Gen Gén Genès Ex Exo Exod Lévit Lev Nomb Num Deut Deutér Jos Josué Jug Judic Jud Judith Reg Rois Paral Par',
    'Esdr Tob Esth Job Ps ps psal Psal psaum Psaum Prov Eccl Eccle Ecclé Ecclés Eccli Cant Sag Sap',
    'Is Isa Isaï Isaïe Jer Jér Jerem Jérém Lament Thren Bar Baruch Ez Éz Ezech Ezéch Ézéch Dan Os Osée Joel Joël Amos',
    'Abd Jon Mich Nah Hab Habac Soph Sophon Agg Zac Zach Zachar Mal Malach Mach Machab',
    'Mt Mat Matth Mc Marc Lc Luc Jo Jn Joan Jean Act Actes Rom Cor Corinth Gal Galat Eph Éph Ephes Ephés Éphés',
    'Phil Philip Philipp Col Coloss Thess Thessal Tim Timoth Tit Philém Heb Héb Hebr Hébr Jac Jacq',
    'Pet Petr Pier Pierr Pierre Ap Apoc I II III',
  ].flatMap((line) => line.split(' ')),
);
const STARTS = /^[\p{Lu}\d]/u;
/** Plus longue que toutes ces abréviations : chercher le dernier mot dans la phrase entière coûterait dix fois plus. */
const WORD_REACH = 24;

/** Vrai si ce point ne ferme pas la phrase. @param rest Ce qui suit, sans espace. */
function isInside(before: string, rest: string): boolean {
  const word = /[\p{L}\d]+$/u.exec(before.slice(-WORD_REACH))?.[0] ?? '';
  const next = rest.replace(OPENING, '');
  const isNumeral = /^(?:\d+|[IVXLC]+)(?![\p{L}])/u.test(next) && !/^[ILCD] /u.test(next);
  if (/^\p{Lu}$/u.test(word)) return true;
  if (ABBREVIATIONS.has(word)) return true;
  // Un nombre après un point est une référence, sauf s'il numérote un paragraphe.
  return isNumeral && !PARAGRAPH_NUMBER.test(rest);
}

const SPACES = /\s*/uy;
function countSpaces(text: string, place: number): number {
  SPACES.lastIndex = place;
  return SPACES.exec(text)?.[0].length ?? 0;
}

const countNumber = (text: string): number => PARAGRAPH_NUMBER.exec(text)?.[0].length ?? 0;

/** Phrases d'un alinéa. Un alinéa sans ponctuation n'en fait qu'une ; vide, aucune. */
export function listSentences(text: string): readonly Sentence[] {
  const sentences: Sentence[] = [];
  if (LONE_NUMBER.test(text.trim())) return [];
  const first = countSpaces(text, 0);
  let start = first + countNumber(text.slice(first));
  END.lastIndex = start;
  for (let found = END.exec(text); found !== null; found = END.exec(text)) {
    let end = found.index + found[0].length;
    const reference = REFERENCE.exec(text.slice(end))?.[0].length ?? 0;
    end += reference;
    const next = end + countSpaces(text, end);
    if (next >= text.length) break;
    if (next === end) continue;
    const rest = text.slice(next);
    if (!STARTS.test(rest.replace(OPENING, ''))) continue;
    const isPeriod = found[0].startsWith('.') && !found[0].startsWith('..');
    if (isPeriod && reference === 0 && isInside(text.slice(start, found.index), rest)) continue;
    sentences.push({ start, end });
    start = next + countNumber(rest);
    END.lastIndex = start;
  }
  const end = text.trimEnd().length;
  return end > start ? [...sentences, { start, end }] : sentences;
}
