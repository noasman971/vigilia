// Appels développés à leur place, d'après horas.pl (`resolve_refs` l. 89-140) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Appels de l'office développés à leur place, comme `resolve_refs` de Divinum Officium, qui recommence sur le
 * texte rendu (`docs/office.md`, section 4.5). Un texte est coupé à chaque appel, et les seules lignes vides du
 * bord d'un morceau sont ôtées. Aucun mot ne change ; un seul ajout, celui de DO : la marque « /:‡:/ », au psaume et
 * à la fin de l'antienne, quand la ligne juste avant « &psalm(…) » est une antienne que le psaume reprend.
 */
import { readCallToken } from '../../mass/ordinary/ordinary-script.ts';
import type { HourItem, HourTextPiece } from '../office-types.ts';
import { ANTIPHON_RESUMPTION_MARK } from '../psalms/antiphon-resumption.ts';
import { parsePsalmCall, type PsalmCall } from '../psalms/psalm-reference.ts';
import { listPsalmItems, readPsalm } from '../psalms/read-psalm.ts';
import { readPrayerCall, type PrayerCircumstances } from './prayer-calls.ts';
import type { PrayerContext } from './prayer-context.ts';

/** Ce que tous les morceaux d'un texte ont en commun. */
export type HourTextOrigin = Pick<HourTextPiece, 'token' | 'parentheses' | 'sources'>;

/** Profondeur des appels imbriqués (« $Pater totum secreto », puis « $Pater noster ») ; au-delà, l'appel reste. */
const MAX_CALL_DEPTH = 5;

const isBlank = (line: string): boolean => /^\s*$/.test(line);

/** Ligne d'une antienne : « Ant. », puis son texte. */
const ANTIPHON_LINE = /^\s*Ant\. (.*)$/iu;

/** Morceau de texte, sans les lignes vides du bord ; aucun s'il ne reste rien. */
function buildPiece(lines: readonly string[], origin: HourTextOrigin): readonly HourTextPiece[] {
  const first = lines.findIndex((line) => !isBlank(line));
  if (first === -1) return [];
  const text = lines.slice(first, lines.findLastIndex((line) => !isBlank(line)) + 1).join('\n');
  return [{ kind: 'text', ...origin, text }];
}

/** Appel développé dans un texte : les lignes d'avant, telles qu'elles se disent, et ses morceaux. */
type ExpandedCall = { readonly before: readonly string[]; readonly items: readonly HourItem[] };

/**
 * Lit un psaume avec l'antienne de la ligne juste avant lui, s'il y en a une (`ho` l. 123-128). Si le psaume la
 * reprend, elle finit par la même marque que lui.
 */
function readCalledPsalm(context: PrayerContext, call: PsalmCall, before: readonly string[]): ExpandedCall {
  const line = before.at(-1) ?? '';
  const antiphon = ANTIPHON_LINE.exec(line)?.[1] ?? null;
  const reading = readPsalm(call.reference, context, { antiphon, hasDoxology: call.hasDoxology });
  const items = listPsalmItems(reading);
  if ('kind' in reading || !reading.psalm.resumesAntiphon) return { before, items };
  return { before: [...before.slice(0, -1), `${line.trimEnd()} ${ANTIPHON_RESUMPTION_MARK}`], items };
}

function expandAtDepth(
  context: PrayerContext,
  token: string,
  before: readonly string[],
  circumstances: PrayerCircumstances,
  depth: number,
): ExpandedCall {
  const call = parsePsalmCall(token);
  if (call !== null) return readCalledPsalm(context, call, before);
  const value = readPrayerCall(context, token, circumstances);
  if (value.kind !== 'text') return { before, items: [value] };
  const origin: HourTextOrigin = { token, parentheses: 'rubric', sources: value.sources };
  return { before, items: splitAtDepth(context, value.text, origin, circumstances, depth + 1) };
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
    const call = expandAtDepth(context, token, pending, circumstances, depth);
    items.push(...buildPiece(call.before, origin), ...call.items);
    pending = [];
  }
  return [...items, ...buildPiece(pending, origin)];
}

/**
 * Appel développé : « $Per Dominum », « &Gloria », « &psalm(69) ». Un psaume appelé seul se lit sans antienne : avec la
 * sienne, passer par `splitHourText` ou `readPsalm`.
 * @param context Contexte de l'heure.
 * @param token Appel, points ôtés (`readCallToken`).
 * @param circumstances Récitant, preces dites.
 */
export function expandPrayer(
  context: PrayerContext,
  token: string,
  circumstances: PrayerCircumstances = {},
): readonly HourItem[] {
  return expandAtDepth(context, token, [], circumstances, 0).items;
}

/**
 * Morceaux d'un texte, appels développés. Une ligne « Ant. … » juste avant « &psalm(…) » est l'antienne de ce psaume ;
 * une ligne vide entre les deux les sépare, comme chez DO.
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
