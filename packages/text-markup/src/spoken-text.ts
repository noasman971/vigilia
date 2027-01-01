/**
 * Phrase à dire au lecteur d'écran. Aucun mot prié n'est changé : les signes sont dits par leur nom, et une
 * rubrique s'annonce, pour ne pas s'entendre comme une prière. Ces mots sont en français, langue de l'interface.
 */
import type { Block, BlockKind, Piece } from './markup-types.ts';
import { readPieceText, type PrayerNames } from './read-blocks.ts';

/** Dit à la place d'un texte que la base n'a pas. */
export const MISSING_TEXT_WORDS = 'Texte absent';

const CROSS_WORDS = 'signe de croix';

const KIND_WORDS: Partial<Readonly<Record<BlockKind, string>>> = {
  versicle: 'Verset',
  response: 'Répons',
  shortResponse: 'Répons',
  antiphon: 'Antienne',
  rubric: 'Rubrique',
  omittedRubric: 'Rubrique',
};

const ROLE_WORDS: Readonly<Record<string, string>> = {
  S: 'Prêtre',
  M: 'Servant',
  D: 'Diacre',
  O: 'Tous',
};

/** Natures dont le préfixe se voit à l'écran : sans nom français, on dit la lettre du livre. */
const VISIBLE_PREFIX_KINDS: ReadonlySet<BlockKind> = new Set([
  'dialogue',
  'psalmIncipit',
  'blessing',
  'absolution',
]);

/**
 * Mots que la croix coupe en deux (« bene ✠ díctam »), en minuscules. Seuls ceux-ci se rejoignent :
 * « Hóstiam ✠ puram » ou « Deum ✠ vivum » sont deux mots. Liste relevée dans toute la base latine ;
 * `liturgy-cli/test-content/text-markup.test.ts` échoue si la base en apporte un nouveau.
 */
const CROSSED_WORDS: ReadonlyMap<string, readonly string[]> = new Map([
  ['adscríp', ['tam']],
  ['be', ['nedíco']],
  [
    'bene',
    [
      'dic',
      'dicántur',
      'dicáris',
      'dico',
      'dictióne',
      'dictiónem',
      'dictiónis',
      'dictum',
      'dixit',
      'dícat',
      'dícere',
      'dícis',
      'díctam',
      'díctum',
      'díxit',
    ],
  ],
  ['béne', ['dic']],
  ['cor', ['pus']],
  ['fí', ['lii']],
  ['ip', ['so', 'sum']],
  ['pa', ['tris']],
  ['ra', ['tam']],
  ['san', ['guis']],
  ['sancti', ['fica', 'ficáre']],
  ['sanctí', ['fica', 'ficas', 'ficet']],
  ['sán', ['guinem']],
  ['viví', ['ficas']],
]);

/** Vrai si la croix coupe un mot, et que le mot joint est sûr. */
export const isCrossedWord = (left: string, right: string): boolean =>
  CROSSED_WORDS.get(left.toLowerCase())?.includes(right.toLowerCase()) ?? false;

/** Dit chaque croix ; devant le mot entier si elle le coupe, sinon à sa place. */
function sayCrosses(text: string): string {
  // Presque aucun bloc n'a de croix, et le motif ci-dessous coûterait plus que toute l'analyse.
  if (!text.includes('✠')) return text;
  const joined = text.replace(
    /([\p{L}\p{M}]+) ✠ (?=([\p{L}\p{M}]+))/gu,
    (raw: string, left: string, right: string) =>
      isCrossedWord(left, right) ? `${CROSS_WORDS} ${left}` : raw,
  );
  return joined.replaceAll('✠', CROSS_WORDS);
}

/** Numéro, astérisque, flexe, médiante et reprise guident l'œil ou le chant : ils ne se disent pas. */
const SILENT_KINDS: ReadonlySet<Piece['kind']> = new Set([
  'verseNumber',
  'asterisk',
  'flexa',
  'mediant',
  'resumption',
]);

function sayPiece(piece: Piece, names: PrayerNames): string {
  if (SILENT_KINDS.has(piece.kind)) return '';
  if (piece.kind === 'sign') return piece.sign === 'versicle' ? 'Verset : ' : 'Répons : ';
  return readPieceText(piece, names);
}

/** Une rubrique au milieu d'un texte, ou ce qui se prie entre deux rubriques. */
interface Passage {
  readonly isRubric: boolean;
  text: string;
}

/** Un mot, un nombre ou une croix. Une espace, une virgule ou une parenthèse seule ne sépare rien. */
const SAID_PATTERN = /[\p{L}\p{N}✠]/u;

/** Prière et rubriques en alternance : les morceaux d'une même rubrique n'en font qu'une. */
function listPassages(pieces: readonly Piece[], names: PrayerNames): Passage[] {
  const passages: Passage[] = [];
  for (const piece of pieces) {
    const text = sayPiece(piece, names);
    const isSaid = SAID_PATTERN.test(text);
    const isRubric = isSaid && piece.kind === 'rubric';
    const last = passages.at(-1);
    if (last === undefined || (isSaid && last.isRubric !== isRubric)) passages.push({ isRubric, text });
    else last.text += text;
  }
  return passages;
}

/**
 * À l'œil, le rouge et l'italique distinguent une rubrique de la prière ; à l'oreille, un mot à chaque bout.
 * La ponctuation des bords laisse sa place à un point : c'est là que la voix s'arrête.
 */
function sayPassage({ isRubric, text }: Passage, index: number): string {
  if (isRubric) return ` Rubrique : ${text.replace(/[\s.,;:]+$/, '')}. `;
  return index === 0 ? text : `Texte : ${text.replace(/^[\s.,;:]+/, '')}`;
}

/** Texte à dire, sans ce qui l'annonce. Une rubrique seule l'est déjà par son préfixe. */
function sayPieces({ kind, pieces }: Block, names: PrayerNames): string {
  if (kind === 'rubric' || kind === 'omittedRubric')
    return pieces.map((piece) => sayPiece(piece, names)).join('');
  return listPassages(pieces, names).map(sayPassage).join('');
}

/** Ce qui se dit avant le texte : « Prêtre : ». Vide pour un texte nu. */
function sayPrefix(block: Block): string {
  const words = KIND_WORDS[block.kind] ?? (block.kind === 'dialogue' && ROLE_WORDS[block.role ?? '']);
  if (words) return `${words} : `;
  if (!VISIBLE_PREFIX_KINDS.has(block.kind)) return '';
  const prefix = block.pieces.find((piece) => piece.kind === 'mark' && piece.mark === 'prefix');
  return `${prefix?.raw.trim() ?? ''} `;
}

/** Blanc à changer en une espace simple. Celles qui le sont déjà, entre presque tous les mots, ne se touchent pas. */
const UNEVEN_SPACE = /\s{2,}|[^\S ]/g;

/**
 * Phrase à dire pour un bloc, tel qu'il est affiché : ôter d'abord les pièces masquées (rubriques,
 * alléluia hors du temps pascal).
 * @param block Bloc affiché.
 * @param names Noms du pape et de l'évêque ; sans eux, « N. ».
 * @returns Phrase, ou chaîne vide s'il n'y a rien à dire (séparation, ligne vide).
 */
export function spokenTextOf(block: Block, names: PrayerNames = {}): string {
  if (block.kind === 'missing' || block.kind === 'token') return MISSING_TEXT_WORDS;
  const text = sayCrosses(sayPieces(block, names));
  return `${sayPrefix(block)}${text}`.replace(UNEVEN_SPACE, ' ').trim();
}
