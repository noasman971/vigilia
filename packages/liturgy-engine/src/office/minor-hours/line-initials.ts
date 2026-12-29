// Lettrines d'une hymne et d'un capitule, d'après horas/specials/hymni.pl (`gethymn` l. 54-56) et
// horas/specials/capitulis.pl (`_format_capitulum` l. 261-269) de Divinum Officium (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Marques de mise en page que Divinum Officium met avant l'affichage, et que la base n'a pas partout : « v. » et « r. »,
 * la lettrine d'un texte et d'une strophe. Aucun mot ne change.
 */

/**
 * Hymne : « v. » en tête, « r. » au début de chaque strophe. L'astérisque de la dernière strophe est ôté : il marque où
 * les rubriques d'avant 1960 changeaient la doxologie ; en 1960, une hymne garde la sienne (CR n. 188, à vérifier).
 * @param text Texte de la base ; les strophes sont séparées par « _ » seul sur sa ligne.
 */
export function markHymnStanzas(text: string): string {
  return text
    .replace(/^(?:v\.\s*)?(\p{Lu})/u, 'v. $1')
    .replace(/\*\s*/gu, '')
    .replace(/_\n(?!!)/gu, '_\nr. ');
}

/** Réponse au capitule, telle que la base l'appelle. */
const CHAPTER_RESPONSE = '$Deo gratias';

/**
 * Capitule : « v. » en tête du texte, sous la ligne de sa source, et « $Deo gratias » à la fin, s'ils n'y sont pas.
 * @param text Texte de la base : la source (« !Mal 3:1 »), puis le texte.
 */
export function completeChapter(text: string): string {
  const lines = text.trimEnd().split('\n');
  const marked = lines.map((line, index) => (index === 1 ? line.replace(/^(?:v\.\s*)?/iu, 'v. ') : line));
  return (lines.at(-1)!.startsWith(CHAPTER_RESPONSE) ? marked : [...marked, CHAPTER_RESPONSE]).join('\n');
}
