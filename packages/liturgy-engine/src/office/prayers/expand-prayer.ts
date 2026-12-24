/**
 * Appels de l'office développés à leur place, comme `resolve_refs` de Divinum Officium, qui recommence sur le
 * texte rendu (`docs/office.md`, section 4.5). Rien n'est réécrit : un texte est coupé à chaque appel, et les
 * seules lignes vides du bord d'un morceau sont ôtées.
 */
import { readCallToken } from '../../mass/ordinary/ordinary-script.ts';
import type { HourItem, HourTextPiece } from '../office-types.ts';
import { parsePsalmCall } from '../psalms/psalm-reference.ts';
import { listPsalmItems, readPsalm } from '../psalms/read-psalm.ts';
import { readPrayerCall, type PrayerCircumstances } from './prayer-calls.ts';
import type { PrayerContext } from './prayer-context.ts';

/** Ce que tous les morceaux d'un texte ont en commun. */
export type HourTextOrigin = Pick<HourTextPiece, 'token' | 'parentheses' | 'sources'>;

/** Profondeur des appels imbriqués (« $Pater totum secreto », puis « $Pater noster ») ; au-delà, l'appel reste. */
const MAX_CALL_DEPTH = 5;

const isBlank = (line: string): boolean => /^\s*$/.test(line);

/** Morceau de texte, sans les lignes vides du bord ; aucun s'il ne reste rien. */
function buildPiece(lines: readonly string[], origin: HourTextOrigin): readonly HourTextPiece[] {
  const first = lines.findIndex((line) => !isBlank(line));
  if (first === -1) return [];
  const text = lines.slice(first, lines.findLastIndex((line) => !isBlank(line)) + 1).join('\n');
  return [{ kind: 'text', ...origin, text }];
}

function expandAtDepth(
  context: PrayerContext,
  token: string,
  circumstances: PrayerCircumstances,
  depth: number,
): readonly HourItem[] {
  const psalm = parsePsalmCall(token);
  if (psalm !== null) return listPsalmItems(readPsalm(psalm.reference, context, psalm));
  const value = readPrayerCall(context, token, circumstances);
  if (value.kind !== 'text') return [value];
  const origin: HourTextOrigin = { token, parentheses: 'rubric', sources: value.sources };
  return splitAtDepth(context, value.text, origin, circumstances, depth + 1);
}

function splitAtDepth(
  context: PrayerContext,
  text: string,
  origin: HourTextOrigin,
  circumstances: PrayerCircumstances,
  depth: number,
): readonly HourItem[] {
  const items: HourItem[] = [];
  let pending: string[] = [];
  for (const line of text.split('\n')) {
    const token = depth > MAX_CALL_DEPTH ? null : readCallToken(line);
    if (token === null) {
      pending.push(line);
      continue;
    }
    items.push(...buildPiece(pending, origin), ...expandAtDepth(context, token, circumstances, depth));
    pending = [];
  }
  return [...items, ...buildPiece(pending, origin)];
}

/**
 * Appel développé : « $Per Dominum », « &Gloria », « &psalm(69) ».
 * @param context Contexte de l'heure.
 * @param token Appel, points ôtés (`readCallToken`).
 * @param circumstances Récitant, preces dites.
 */
export function expandPrayer(
  context: PrayerContext,
  token: string,
  circumstances: PrayerCircumstances = {},
): readonly HourItem[] {
  return expandAtDepth(context, token, circumstances, 0);
}

/**
 * Morceaux d'un texte, appels développés.
 * @param context Contexte de l'heure.
 * @param text Texte de la base.
 * @param origin Jeton, sens des parenthèses et sources du texte.
 * @param circumstances Récitant, preces dites.
 */
export function splitHourText(
  context: PrayerContext,
  text: string,
  origin: HourTextOrigin,
  circumstances: PrayerCircumstances = {},
): readonly HourItem[] {
  return splitAtDepth(context, text, origin, circumstances, 0);
}
