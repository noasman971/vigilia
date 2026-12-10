// Mémoires incluses dans un office, d'après orationes.pl de Divinum Officium (`oratio`, l. 270-345 et
// 523-577 ; `getrefs`, l. 954-1145) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Sections `[Commemoratio…]` d'un office, à Laudes (lot P11 ; `docs/calendrier.md`, « Commémoraisons
 * (lot P11) ») : DO développe les renvois (`getrefs`), coupe le texte aux lignes de titre « ! », écarte
 * des pièces et donne une clé à chacune. Le moteur ne lit que l'instantané du calendrier : un renvoi
 * `@Fichier:…Oratio…` devient le titre que DO lui donne (« !Commemoratio » et l'[Officium] du fichier,
 * si aucune ligne ne le précède), suivi de lignes neutres à la place de l'antienne, du verset et de
 * l'oraison. Un renvoi à une section `…Commemoratio…` en lit le texte, sans les replis de DO (`$ita`,
 * `$ita $ind`, l. 997-1002) ni son filtre des octaves déjà dites (`$octavam`, l. 1005-1020). Un renvoi
 * à toute autre section (`Octava`, `Nocturn 1 Versum`…) devient la ligne « <fichier> <élément> missing »,
 * que DO n'écrit que si la section manque (l. 1136-1139) : ses titres sont perdus. Seuls des offices
 * d'autres rubriques (tridentines, Divino Afflatu, cisterciennes) et les propres de Passau ont de tels
 * renvois (relevé de la relecture de P11) : sans effet mesuré en 1960 (comparaison à 0 écart). Les tests
 * de DO portent sur ces titres : **supposé** suffisant, mesuré sur 2020-2050 par la comparaison.
 */
import type { FileId } from '@vigilia/content-schema';
import { readHeaderSection } from '../data/office-header.ts';
import type { OccurrenceInput } from '../precedence/occurrence-state.ts';
import { isOutsideChristmasOctave } from './commemoration.ts';

/** Renvoi de `getrefs` (l. 966-973) : prélude, fichier, élément, substitutions, suite. */
const REFERENCE_PATTERN = /(.*?)@([a-z0-9/-]+?):([a-z0-9 ]*)(?::(.*))?(.*)/is;

/** Lignes neutres qui tiennent la place de l'antienne, du verset et de l'oraison. */
const COMPOSED_BODY = '\nAnt.\n_\nV.\n_\n$Oremus\n_\n';

/** Octave (`$octavestring`, l. 254). */
const OCTAVE_PATTERN = /!.*?(O[ckt]t[aá]|Octava)/i;

/** Octave ou dimanche (`/$octavestring|!.*?$sundaystring/i`, l. 311) ; la dernière branche vaut partout. */
const OCTAVE_OR_SUNDAY_PATTERN = /!.*?(O[ckt]t[aá]|Octava)|!.*?Dominic[aæ]|Dominica/i;

/** Dimanche (`$sundaystring`, l. 255). */
const SUNDAY_PATTERN = /Dominic[aæ]|Dominica/i;

/** Un renvoi développé pour ses titres (l. 976-1141). */
function expandReference(match: RegExpExecArray, input: OccurrenceInput): string {
  const [, before = '', rawFile = '', rawItem = '', , after = ''] = match;
  const item = rawItem.replace(/\s*$/, '');
  if (/^feria$/i.test(rawFile)) return `${before}_\nAnt.\n_\nV.\n_\n${after}`;
  const file = /Pasc/i.test(input.week) ? rawFile.replace(/(C[23])/g, '$1p') : rawFile;
  if (/oratio/i.test(item) && !/commemoratio|Octava/i.test(item)) {
    const where = { domain: input.domain, file, section: 'Officium' };
    const officium = readHeaderSection(input.data, where, input.conditions) ?? '';
    return `${before === '' ? `!Commemoratio ${officium}` : before}${COMPOSED_BODY}${after}`;
  }
  const where = { domain: input.domain, file, section: item };
  const target = /commemoratio/i.test(item) ? readHeaderSection(input.data, where, input.conditions) : null;
  return `${before}${target ?? `${file} ${item} missing\n`}_\n${after}`;
}

/**
 * Texte d'une section `[Commemoratio…]`, renvois développés pour leurs titres (`getrefs`).
 * @param text Section lue (variante du jour, conditions appliquées).
 * @param input Instantané, domaine, jour.
 */
export function expandCommemorationTitles(text: string, input: OccurrenceInput): string {
  let expanded = text;
  for (let depth = 0; depth < 16; depth += 1) {
    const match = REFERENCE_PATTERN.exec(expanded);
    if (match === null) break;
    expanded = expandReference(match, input);
  }
  return expanded.replace(/_\n_/g, '_');
}

/**
 * Pièces d'une section : coupe aux lignes « ! », sauf « !Oratio » (l. 302-305).
 * @param text Texte développé.
 */
export function splitCommemorationPieces(text: string): string[] {
  return text
    .replace(/\n!/g, '\n!!')
    .replace(/!!Oratio/gi, '!Oratio')
    .split('!!');
}

/** Ce qu'une pièce écartée regarde : jour, fichier qui la contient. */
export type PieceContext = { readonly date: OccurrenceInput['date']; readonly file: FileId | null };

/**
 * Vrai si DO écarte la pièce (l. 308-318, 544-559) : vide ; octave ou dimanche hors de l'octave de Noël
 * (`nooctnat`) ; vigile incluse dans un saint, sauf les quatre vigiles de 1960.
 * @param piece Pièce.
 * @param context Jour et fichier qui contient la pièce.
 */
export function isPieceOmitted(piece: string, context: PieceContext): boolean {
  if (piece === '' || /^\s*$/.test(piece)) return true;
  if (OCTAVE_OR_SUNDAY_PATTERN.test(piece) && isOutsideChristmasOctave(context.date)) return true;
  const file = context.file ?? '';
  return /!.*?Vigil/i.test(piece) && /Sancti/i.test(file) && !/08-14|06-23|06-28|08-09/.test(file);
}

/**
 * Clé d'une pièce gardée (l. 321-334, 563-572) : dimanche 3000, octave 7900 + indice, sinon 9900 + indice.
 * @param piece Pièce.
 * @param index Indice de DO après incrément (`$ccind`).
 */
export function computePieceKey(piece: string, index: number): number {
  if (SUNDAY_PATTERN.test(piece)) return 3000;
  return OCTAVE_PATTERN.test(piece) ? index + 7900 : index + 9900;
}
