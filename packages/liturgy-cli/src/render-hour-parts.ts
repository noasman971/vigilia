/**
 * Rendu des parties d'une heure (`liturgy-cli hour` ; ADR 0010, lot L17) : pour chacune, son titre, ses sources, ses
 * textes. Les textes sont ceux que le moteur rend, jamais réécrits. Viennent de l'outil la ligne « [clé] titre », la ligne
 * « Sources : … », et toute ligne qui commence par « > », comme aucune ligne de la base : psaume annoncé, omission, texte
 * absent, partie pas encore composée.
 */
import type {
  HourBlock,
  HourItem,
  HourOmission,
  HourOmissionReason,
  HourPart,
  HourPsalmPiece,
  HourTextSource,
  PsalmReference,
} from '@vigilia/liturgy-engine';
import { formatTextSource } from './render-common.ts';

/** Début d'une ligne de l'outil dans une partie. */
export const TOOL_LINE_MARK = '> ';

/** Dernier psaume du psautier : au-delà, les numéros de Divinum Officium sont ceux des cantiques. */
const LAST_PSALM = 150;

/** Raison d'une omission, en français. */
const OMISSION_REASONS: Readonly<Record<HourOmissionReason, string>> = {
  rule: "règle de l'office ([Rule])",
  season: 'temps liturgique',
  office: "nature de l'office (triduum, défunts, samedi de la Vierge, Petit Office)",
  class: 'classe du jour',
  replaced: 'une autre partie en tient lieu',
  follows: "dite par l'heure ou la prière qui suit",
  'empty-text': "la base a ce texte, mais rien n'en reste ce jour-là",
};

/** Ligne d'une partie que le moteur ne compose pas encore. */
const UNASSEMBLED_LINE = `${TOOL_LINE_MARK}PAS ENCORE COMPOSÉE par le moteur : ni omise, ni absente de la base.`;

/** Ligne en tête d'une partie que le moteur ne compose pas encore en entier. */
const PARTIAL_LINE = `${TOOL_LINE_MARK}INCOMPLÈTE : le moteur ne la compose pas encore en entier ; ce qui suit n'en est qu'une part.`;

/** Versets dits : « , versets 2 à 16 », ou rien pour un psaume entier. */
function describeVerses({ from, to }: PsalmReference): string {
  const format = (reference: PsalmReference['from']) =>
    reference === null ? '' : `${reference.verse}${reference.letter ?? ''}`;
  if (from !== null && to !== null) return `, versets ${format(from)} à ${format(to)}`;
  if (from !== null) return `, à partir du verset ${format(from)}`;
  return to === null ? '' : `, jusqu'au verset ${format(to)}`;
}

/** Psaume ou cantique annoncé, avant son texte. Le lieu d'un cantique dit déjà ses versets. */
function describePsalm({ psalm, heading }: HourPsalmPiece): string {
  if (heading !== null) return `${heading.title} (${heading.place})`;
  if (psalm.number <= LAST_PSALM) return `Psaume ${psalm.number}${describeVerses(psalm)}`;
  return `Cantique ${psalm.number} (numéro de Divinum Officium)${describeVerses(psalm)}`;
}

/** Raison d'une omission, numéros du Code et avis de la base. */
function describeOmissionReason({ reason, codeNumbers, notice }: HourOmission): string {
  const numbers = codeNumbers.map((number) => `CR n. ${number}`).join(', ');
  const cited = numbers === '' ? '' : ` ; ${numbers}`;
  return `${OMISSION_REASONS[reason]}${cited}${notice === null ? '' : ` ; avis de la base : « ${notice} »`}.`;
}

/** Appel ou partie omis à l'intérieur d'une partie. */
function describeOmittedItem(omission: HourOmission, part: HourPart): string {
  const place = omission.part === part.key ? '' : ` (${omission.part})`;
  const omitted = omission.token === null ? 'texte' : omission.token;
  return `Omis${place} : ${omitted}. Raison : ${describeOmissionReason(omission)}`;
}

/** Lignes d'un morceau : le texte tel quel (sauf `--structure`), ou la ligne qui dit ce qui en tient lieu. */
function renderItem(item: HourItem, part: HourPart, structure: boolean): string[] {
  if (item.kind === 'omission') return [`${TOOL_LINE_MARK}${describeOmittedItem(item, part)}`];
  if (item.kind === 'absence')
    return [`${TOOL_LINE_MARK}ABSENT DE LA BASE : ${item.file} [${item.section}].`];
  const text = structure ? [] : [item.text];
  return item.kind === 'psalm' ? [`${TOOL_LINE_MARK}${describePsalm(item)}`, ...text] : text;
}

/** Un paragraphe : son titre latin s'il en a un, puis ses morceaux. */
function renderBlock({ title, items }: HourBlock, part: HourPart, structure: boolean): string[] {
  const heading = title === null ? [] : [`${TOOL_LINE_MARK}Titre : ${title}`];
  return [...heading, ...items.flatMap((item) => renderItem(item, part, structure))];
}

/** Source d'un morceau, avec les lignes lues si le moteur les compte. */
function formatHourSource(source: HourTextSource): string {
  if (source.lines === null) return formatTextSource(source);
  const [first, last] = source.lines;
  return `${formatTextSource(source)}, ${first === last ? `ligne ${first}` : `lignes ${first} à ${last}`}`;
}

/** Sources distinctes d'une partie, dans l'ordre où elles servent ; rien si elle n'a pas de texte. */
function describeSources({ blocks }: HourPart): string[] {
  const texts = blocks.flatMap(({ items }) => items.filter((item) => 'text' in item));
  if (texts.length === 0) return [];
  const sources = new Set(texts.flatMap((item) => item.sources.map(formatHourSource)));
  return [`Sources : ${sources.size === 0 ? 'aucune' : [...sources].join(' ; ')}`];
}

/** Ce qu'il faut dire d'une partie avant ses textes : omise, pas encore composée, en partie seulement, vide. */
function describePartState({ blocks, omission, isAssembled }: HourPart): string[] {
  if (!isAssembled) return [blocks.length === 0 ? UNASSEMBLED_LINE : PARTIAL_LINE];
  if (omission !== null)
    return [`${TOOL_LINE_MARK}Partie omise. Raison : ${describeOmissionReason(omission)}`];
  return blocks.length === 0 ? [`${TOOL_LINE_MARK}Vide : le moteur n'a rendu ni texte ni omission.`] : [];
}

/**
 * Nom d'une partie : sa clé dans le moteur, et son titre latin s'il est dans la base (« [psalmody] Psalmi »).
 * @param part Partie.
 */
export function describePartName({ key, title }: Pick<HourPart, 'key' | 'title'>): string {
  return title === null ? `[${key}]` : `[${key}] ${title}`;
}

/**
 * Lignes d'une partie, précédées d'une ligne vide : nom, état, sources, textes.
 * @param part Partie de l'heure composée.
 * @param structure Vrai : psaumes, omissions et sources, sans les textes.
 */
export function renderHourPart(part: HourPart, structure: boolean): string[] {
  return [
    '',
    describePartName(part),
    ...describePartState(part),
    ...describeSources(part),
    ...part.blocks.flatMap((block) => renderBlock(block, part, structure)),
  ];
}
