/**
 * Échappement « ~ » des lignes de Divinum Officium (ADR 0008, section 4.5, point 3).
 *
 * Divinum Officium écrit « ~(Tunc, detecto Calice, dicit:)~ » pour une parenthèse qui n'est pas une
 * condition (`missa/Latin/Tempora/Quad6-6.txt`, l. 436). Ses conditions (`process_conditional_lines`,
 * SetupString.pl l. 378-470) lisent comme condition toute ligne qui commence par une parenthèse
 * (l. 393 : `/^\s*$conditional_regex\s*(.*)$/`), et ôtent un « ~ » de tête à chaque ligne gardée
 * (l. 464 : `s/^~//`). Elles ne passent qu'une fois sur les lignes d'un fichier.
 *
 * La base garde, dans un texte dépendant du jour, des lignes déjà traitées (section sans condition
 * propre, devenue dépendante du jour par un renvoi gardé) : leur « ~ » est déjà ôté. Le moteur, qui
 * applique `processConditionalLines` à tout texte dépendant du jour, les lirait une seconde fois. La
 * construction les échappe donc de nouveau (`escapeFixedLine`) ; le moteur les rend telles que
 * Divinum Officium les montre par ses conditions mêmes (`processConditionalLines` ôte le « ~ »), sans
 * autre étape. Un « ~ » ôté deux fois effacerait le « ~ » d'une ligne « ~~ ».
 *
 * Code de Vigilia (MPL-2.0) : rien n'est porté ; le motif des conditions vient de `conditions.ts`.
 */
import { CONDITIONAL_PATTERN } from '../conditions.ts';

/** Marque d'échappement de Divinum Officium, en tête de ligne. */
export const LINE_ESCAPE = '~';

/** Début d'une ligne de condition (Perl : `/^\s*$conditional_regex/`, SetupString.pl l. 393). */
const CONDITIONAL_LINE_START = new RegExp(String.raw`^\s*${CONDITIONAL_PATTERN}`, 'i');

/**
 * La ligne changerait-elle en passant par `processConditionalLines` ? Oui si elle commence par une
 * condition (même entourée d'espaces) ou par « ~ ».
 * @param line Ligne d'un texte, sans saut de ligne.
 */
export function isAlteredByConditions(line: string): boolean {
  return line.startsWith(LINE_ESCAPE) || CONDITIONAL_LINE_START.test(line);
}

/**
 * Échappe une ligne déjà traitée pour qu'elle traverse `processConditionalLines` intacte : « ~ » en
 * tête si elle commence par une condition ou par « ~ », la ligne telle quelle sinon. Pour toute
 * ligne et tout contexte, `processConditionalLines([escapeFixedLine(line)], context).lines` vaut
 * `[line]`.
 * @param line Ligne d'un texte, sans saut de ligne.
 * @returns La ligne, échappée si besoin.
 */
export function escapeFixedLine(line: string): string {
  return isAlteredByConditions(line) ? `${LINE_ESCAPE}${line}` : line;
}

/**
 * Échappe chaque ligne d'un texte déjà traité (`escapeFixedLine`). Les lignes de renvoi gardé
 * (« @Fichier:Section ») ne changent pas : elles ne commencent ni par « ( » ni par « ~ ».
 * @param text Texte, lignes séparées par « \n ».
 * @returns Le texte, lignes échappées si besoin.
 */
export function escapeFixedText(text: string): string {
  return text.split('\n').map(escapeFixedLine).join('\n');
}
