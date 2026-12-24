// Références de psaumes, d'après specials/psalmi.pl (`antetpsalm` l. 698-707), horasscripts.pl (`psalm`
// l. 470-489) et Scripting.pm (`parse_script_arguments`) de Divinum Officium (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Lecture d'une référence de psaume (`docs/office.md`, section 4.4), sous ses deux écritures :
 *
 * - dans un tableau du psautier : « 109 », « 9(2-11) », « 144('13b'-21) », en liste « 53, 54(2-16) » ou
 *   « 109;110 », avec des espaces en trop ;
 * - dans un appel : « &psalm(109) », « &psalm(144,'13b',21) ».
 */
import type { PsalmReference, PsalmVerseReference } from '../office-types.ts';

/** Appel « &psalm(…) » lu dans un texte. */
export type PsalmCall = {
  readonly reference: PsalmReference;
  /** Faux si le second argument vaut 1 (« &psalm(129,1) ») : DO n'y met pas de doxologie. */
  readonly hasDoxology: boolean;
};

/** Borne : verset, puis sa lettre s'il en a une. Apostrophes de DO déjà ôtées. */
function parseVerseReference(text: string): PsalmVerseReference | null {
  const match = /^(\d+)([a-z])?$/.exec(text);
  return match === null ? null : { verse: Number(match[1]), letter: match[2] ?? null };
}

const removeQuotes = (text: string): string => text.trim().replace(/^'(.*)'$/, '$1');

/** Psaume et bornes ; `null` si le numéro ou une borne ne se lit pas. */
function buildReference(number: string, bounds: readonly [from: string, to: string] | null) {
  // Le « - » de tête joint deux psaumes sous un seul Gloria, dans les seules rubriques d'avant 1960 ; une espace le
  // suit quand la liste en a une (« &psalm(- 26,7,14) »). Le « _ » de fin (« 138_ », `Sancti/08-01`) n'est pas lu par DO.
  const digits = /^-?\s*(\d+)_?$/.exec(number.trim())?.[1];
  if (digits === undefined) return null;
  if (bounds === null) return { number: Number(digits), from: null, to: null };
  const [from, to] = bounds.map((bound) => parseVerseReference(removeQuotes(bound)));
  return from == null || to == null ? null : { number: Number(digits), from, to };
}

/**
 * Référence d'un tableau du psautier : « 109 », « 9(2-11) », « 17('36a'-51) ».
 * @param text Référence ; espaces de bord admis.
 * @returns La référence, ou `null` si elle ne se lit pas.
 */
export function parsePsalmReference(text: string): PsalmReference | null {
  const match = /^([^(]+)(?:\(([^-)]+)-([^-)]+)\))?$/.exec(text.trim());
  if (match === null) return null;
  const [, number = '', from, to] = match;
  return buildReference(number, from === undefined || to === undefined ? null : [from, to]);
}

/**
 * Références d'une liste, dans l'ordre : « 26(1-6), 26(7-14), 27 » (petites heures) ou « 109;110;111 »
 * (antiennes et psaumes, après « ;; »). Un psaume entre crochets (« [46] », Prime) n'en est pas une : l'appelant
 * décide d'abord s'il se dit.
 *
 * Un séparateur en fin de liste ne compte pas (« 46; », `Tempora/Pent02-5 [Ant Matutinum]`) : le `split` de Perl jette
 * les champs vides de la fin. Un champ vide ailleurs, ou une liste vide, ne se lit pas.
 * @param list Liste.
 * @returns Les références, ou `null` si une seule ne se lit pas.
 */
export function parsePsalmList(list: string): readonly PsalmReference[] | null {
  const references = list
    .replace(/[;,]+$/, '')
    .split(/[;,]/)
    .map(parsePsalmReference);
  return references.includes(null) ? null : (references as PsalmReference[]);
}

/**
 * Appel d'un psaume : « &psalm(109) », « &psalm(-118,33,48) », « &psalm(144,'13b',21) », « &psalm(129,1) ».
 * @param token Appel, sans espace de bord.
 * @returns L'appel lu, ou `null` si ce n'en est pas un.
 */
export function parsePsalmCall(token: string): PsalmCall | null {
  const list = /^&psalm\(([^)]*)\)$/.exec(token.trim())?.[1];
  if (list === undefined) return null;
  const [number = '', from, to, ...others] = list.split(',');
  if (others.length > 0) return null;
  const hasDoxology = !(to === undefined && from?.trim() === '1');
  if (to === undefined && from !== undefined && hasDoxology) return null;
  const bounds = from === undefined || to === undefined ? null : ([from, to] as const);
  const reference = buildReference(number, bounds);
  return reference === null ? null : { reference, hasDoxology };
}
