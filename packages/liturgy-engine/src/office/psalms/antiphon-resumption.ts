// Reprise de l'antienne au début du psaume, d'après horas.pl (`getantcross` et `depunct`, l. 240-299) et
// horasscripts.pl (`psalm` l. 652-656) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * CR n. 198 (à vérifier) : un psaume ou un cantique qui commence par les mots de son antienne se prend au mot où
 * elle finit. Divinum Officium garde ces mots et marque l'endroit d'un « ‡ » rouge ; le moteur aussi
 * (`docs/office.md`, section 4.4). La marque s'écrit « /:‡:/ », comme chez lui : le « ‡ » nu d'un verset est
 * autre chose (sa médiante).
 *
 * Seule la marque est insérée : aucun mot, aucune espace du verset ne change.
 */

/** Marque mise dans le psaume là où finit l'antienne, et à la fin de l'antienne dite avant lui. */
export const ANTIPHON_RESUMPTION_MARK = '/:‡:/';

/** Numéro qui ouvre un verset (« 144:13b »), et l'espace qui le suit. */
const VERSE_NUMBER = /^\d+:\d+[a-z]? /;

/**
 * Lettres que DO ramène à une autre (`depunct`), et elles seules : « ǽ » reste « ǽ », et « Í » garde son accent
 * (sa classe répète « í » ; l. 292). Un « Í » d'un seul côté empêcherait donc la marque.
 */
const PLAIN_LETTERS: readonly (readonly [pattern: RegExp, letter: string])[] = [
  [/[.,:?!"';*()]/gu, ''],
  [/[áÁ]/gu, 'a'],
  [/[éÉ]/gu, 'e'],
  [/í/gu, 'i'],
  [/J/gu, 'I'],
  [/j/gu, 'i'],
  [/[óöõÓÖÔ]/gu, 'o'],
  [/[úüûÚÜÛ]/gu, 'u'],
  [/æ/gu, 'ae'],
  [/œ/gu, 'oe'],
];

/** Mots sans ponctuation, sans accent et en minuscules. */
function simplify(text: string): string {
  return PLAIN_LETTERS.reduce(
    (plain, [pattern, letter]) => plain.replace(pattern, letter),
    text,
  ).toLowerCase();
}

/**
 * Place où finit l'antienne dans un verset : l'indice du premier mot qu'elle ne dit pas, la longueur du verset
 * si elle le couvre, ou `null` si le verset ne commence pas par elle. Mot à mot : celui du verset doit contenir
 * celui de l'antienne ; un mot fait de seule ponctuation (« * ») ne compte pas.
 * @param verse Verset, numéro ôté.
 * @param antiphon Antienne, sans « Ant. ».
 */
export function findAntiphonEnd(verse: string, antiphon: string): number | null {
  const expected = simplify(antiphon).split(/\s+/u).filter(Boolean);
  if (expected.length === 0) return null;
  let found = 0;
  for (const { 0: word, index } of verse.matchAll(/\S+/gu)) {
    const plain = simplify(word);
    if (plain === '') continue;
    if (found === expected.length) return index;
    if (!plain.includes(expected[found]!)) return null;
    found += 1;
  }
  return found === expected.length ? verse.length : null;
}

/** Ligne avec la marque à l'indice donné, qui compte depuis le début de la ligne. */
const insertMark = (line: string, index: number): string =>
  `${line.slice(0, index)}${ANTIPHON_RESUMPTION_MARK} ${line.slice(index)}`;

/**
 * Lignes d'un psaume, avec la marque si l'antienne en est le début. Une antienne qui couvre tout le premier
 * verset met la marque en tête du second.
 * @param lines Lignes du psaume, la première étant le premier verset dit.
 * @param antiphon Antienne dite juste avant, sans « Ant. ».
 * @returns Les lignes marquées, ou `null` si l'antienne n'est pas reprise.
 */
export function markAntiphonResumption(lines: readonly string[], antiphon: string): readonly string[] | null {
  const [first = '', second = ''] = lines;
  const start = VERSE_NUMBER.exec(first)?.[0].length;
  if (start === undefined) return null;
  const end = findAntiphonEnd(first.slice(start), antiphon);
  if (end === null) return null;
  if (start + end < first.length) return [insertMark(first, start + end), ...lines.slice(1)];
  const secondStart = VERSE_NUMBER.exec(second)?.[0].length;
  return secondStart === undefined ? null : [first, insertMark(second, secondStart), ...lines.slice(2)];
}
