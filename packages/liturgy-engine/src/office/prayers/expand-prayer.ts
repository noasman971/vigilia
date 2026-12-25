// Appels développés à leur place, d'après horas.pl (`resolve_refs` l. 89-140) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Appels de l'office développés à leur place, comme `resolve_refs` de Divinum Officium, qui recommence sur le
 * texte rendu (`docs/office.md`, section 4.5). Un texte est coupé à chaque appel, et les seules lignes vides du
 * bord d'un morceau sont ôtées. Aucun mot ne change ; un seul ajout, celui de DO : la marque « /:‡:/ », au psaume et
 * à la fin de l'antienne, quand la ligne juste avant « &psalm(…) » est une antienne que le psaume reprend.
 *
 * Plusieurs textes de sources différentes se développent ensemble (`splitHourTexts`) : une antienne lue dans un propre
 * passe au psaume que le psautier appelle juste après. Chaque ligne garde l'origine de son texte.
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

/** Texte à développer, et son origine. */
export type HourTextToExpand = { readonly text: string; readonly origin: HourTextOrigin };

/** Ligne d'un texte, avec l'origine de ce texte. */
type OriginLine = { readonly line: string; readonly origin: HourTextOrigin };

/** Profondeur des appels imbriqués (« $Pater totum secreto », puis « $Pater noster ») ; au-delà, l'appel reste. */
const MAX_CALL_DEPTH = 5;

const isBlank = ({ line }: OriginLine): boolean => /^\s*$/.test(line);

/** Ligne d'une antienne : « Ant. », puis son texte. */
const ANTIPHON_LINE = /^\s*Ant\. (.*)$/iu;

const listLines = ({ text, origin }: HourTextToExpand): OriginLine[] =>
  text.split('\n').map((line) => ({ line, origin }));

/** Morceau de lignes de même origine, sans les lignes vides du bord ; aucun s'il ne reste rien. */
function buildPiece(lines: readonly OriginLine[]): readonly HourTextPiece[] {
  const first = lines.findIndex((line) => !isBlank(line));
  if (first === -1) return [];
  const said = lines.slice(first, lines.findLastIndex((line) => !isBlank(line)) + 1);
  return [{ kind: 'text', ...said[0]!.origin, text: said.map(({ line }) => line).join('\n') }];
}

/** Un morceau par suite de lignes de même origine. */
function buildPieces(lines: readonly OriginLine[]): readonly HourTextPiece[] {
  const end = lines.findIndex(({ origin }) => origin !== lines[0]!.origin);
  if (end === -1) return buildPiece(lines);
  return [...buildPiece(lines.slice(0, end)), ...buildPieces(lines.slice(end))];
}

/** Appel développé dans un texte : les lignes d'avant, telles qu'elles se disent, et ses morceaux. */
type ExpandedCall = { readonly before: readonly OriginLine[]; readonly items: readonly HourItem[] };

/**
 * Lit un psaume avec l'antienne de la ligne juste avant lui, s'il y en a une (`ho` l. 123-128). Si le psaume la
 * reprend, elle finit par la même marque que lui.
 */
function readCalledPsalm(
  context: PrayerContext,
  call: PsalmCall,
  before: readonly OriginLine[],
): ExpandedCall {
  const last = before.at(-1);
  const antiphon = ANTIPHON_LINE.exec(last?.line ?? '')?.[1] ?? null;
  const reading = readPsalm(call.reference, context, { antiphon, hasDoxology: call.hasDoxology });
  const items = listPsalmItems(reading);
  if (last === undefined || 'kind' in reading || !reading.psalm.resumesAntiphon) return { before, items };
  const marked = { ...last, line: `${last.line.trimEnd()} ${ANTIPHON_RESUMPTION_MARK}` };
  return { before: [...before.slice(0, -1), marked], items };
}

function expandAtDepth(
  context: PrayerContext,
  token: string,
  before: readonly OriginLine[],
  circumstances: PrayerCircumstances,
  depth: number,
): ExpandedCall {
  const call = parsePsalmCall(token);
  if (call !== null) return readCalledPsalm(context, call, before);
  const value = readPrayerCall(context, token, circumstances);
  if (value.kind !== 'text') return { before, items: [value] };
  const origin: HourTextOrigin = { token, parentheses: 'rubric', sources: value.sources };
  const lines = listLines({ text: value.text, origin });
  return { before, items: splitAtDepth(context, lines, circumstances, depth + 1) };
}

function splitAtDepth(
  context: PrayerContext,
  lines: readonly OriginLine[],
  circumstances: PrayerCircumstances,
  depth: number,
): readonly HourItem[] {
  const items: HourItem[] = [];
  let pending: OriginLine[] = [];
  for (const line of lines) {
    const token = depth > MAX_CALL_DEPTH ? null : readCallToken(line.line);
    if (token === null) {
      pending.push(line);
      continue;
    }
    const call = expandAtDepth(context, token, pending, circumstances, depth);
    items.push(...buildPieces(call.before), ...call.items);
    pending = [];
  }
  return [...items, ...buildPieces(pending)];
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
 * Morceaux de textes qui se suivent, appels développés. Une ligne « Ant. … » juste avant « &psalm(…) » est l'antienne de
 * ce psaume, même lue dans un autre texte ; une ligne vide entre les deux les sépare, comme chez DO.
 * @param context Contexte de l'heure.
 * @param texts Textes de la base, dans l'ordre ; DO les joint par un saut de ligne.
 * @param circumstances Récitant, preces dites.
 */
export function splitHourTexts(
  context: PrayerContext,
  texts: readonly HourTextToExpand[],
  circumstances: PrayerCircumstances = {},
): readonly HourItem[] {
  return splitAtDepth(context, texts.flatMap(listLines), circumstances, 0);
}

/**
 * Morceaux d'un seul texte, appels développés (`splitHourTexts`).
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
  return splitHourTexts(context, [{ text, origin }], circumstances);
}
