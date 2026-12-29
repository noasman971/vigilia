/**
 * Repli d'un texte latin : ce qui fait que « rorate caeli » trouve « Roráte, cœli ». La base écrit « cœli »
 * à la messe et « cæli » à l'office, et l'index de SQLite (`remove_diacritics`) ne défait ni « æ » ni « œ ».
 *
 * La même table sert deux fois : en SQL pour l'index, en JavaScript pour la requête et l'extrait. Le texte
 * replié ne s'affiche jamais.
 */

/** Accent aigu combinant : « ǽ » et « œ́ » s'écrivent aussi en deux caractères. */
const COMBINING_ACUTE = String.fromCharCode(0x301);

/** Lettres remplacées, majuscules comprises : `lower` de SQLite ne connaît que l'ASCII. */
const LETTERS: ReadonlyMap<string, string> = new Map([
  ...Array.from('áÁàÀâÂäÄ', (letter) => [letter, 'a'] as const),
  ...Array.from('óÓöÖ', (letter) => [letter, 'o'] as const),
  ...Array.from('éÉèÈêÊëËæÆǽǼœŒ', (letter) => [letter, 'e'] as const),
  [COMBINING_ACUTE, ''],
]);

/**
 * Suites remplacées ensuite, dans cet ordre : « ae » se tape pour « æ », « i » pour « j ». La base écrit une
 * fois « ǽ » par son entité HTML, que la page montre en lettre.
 */
const SEQUENCES = [
  ['&#509;', 'e'],
  ['ae', 'e'],
  ['oe', 'e'],
  ['j', 'i'],
] as const;

const LETTER_PATTERN = new RegExp(`[A-Z${[...LETTERS.keys()].join('')}]`, 'g');

/** Texte replié, comme `foldSql` le fait dans l'index. */
export function foldText(text: string): string {
  const letters = text.replace(LETTER_PATTERN, (letter) => LETTERS.get(letter) ?? letter.toLowerCase());
  return SEQUENCES.reduce((folded, [from, to]) => folded.replaceAll(from, to), letters);
}

/**
 * Expression SQL qui replie une colonne, comme `foldText`.
 * @param expression Expression SQL qui rend un texte (`content`).
 */
export function foldSql(expression: string): string {
  return [...LETTERS, ...SEQUENCES].reduce(
    (sql, [from, to]) => `replace(${sql}, '${from}', '${to}')`,
    `lower(${expression})`,
  );
}

/**
 * Texte réduit à ce que l'index compare : replié, puis sans les accents et les majuscules qui restent
 * (« í », « Ú »), comme l'analyseur `unicode61` de SQLite.
 */
export function normalizeForMatch(text: string): string {
  return foldText(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
