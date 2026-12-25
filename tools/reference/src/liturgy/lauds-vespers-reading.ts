/**
 * Laudes et Vêpres telles que l'oracle des heures les donne (`content`), lues dans le script du moteur (phase 5, lot
 * L10). Clés : `psalmody`, `chapter`, `hymn`, `versicle`, `versicleInPlaceOfChapter`, `canticle` et `preces`.
 *
 * Tout vient de `buildHourScript` : ce que l'assembleur décide avant d'appeler une partie (« Omit », verset à la place du
 * capitule, heure écrite en entier) est donc comparé aussi.
 */
import {
  buildHourScript,
  type HourContext,
  type HourPartKey,
  type HourProviders,
  type HourScriptBlock,
  type HourScriptItem,
  type HourScriptPart,
} from '@vigilia/liturgy-engine';
import type { HourTextPart } from './hours-line.ts';

/** Clés de texte que ce lot rend. */
export const LAUDS_VESPERS_TEXT_PARTS = [
  'psalmody',
  'chapter',
  'hymn',
  'versicle',
  'versicleInPlaceOfChapter',
  'canticle',
] as const satisfies readonly HourTextPart[];

/** Clé de texte que ce lot rend. */
export type LaudsVespersTextPart = (typeof LAUDS_VESPERS_TEXT_PARTS)[number];

/** Textes de Laudes ou de Vêpres, sous leur clé ; `null` si la partie ne se dit pas. */
export type LaudsVespersContent = Readonly<Record<LaudsVespersTextPart, string | null>> & {
  /** Vide si les preces ne se disent pas. */
  readonly preces: readonly string[];
};

/** Ligne que l'assembleur met avant l'hymne et le verset, et que l'oracle ne garde pas dans leur clé. */
const LEADING_SEPARATOR = /^_\n/u;

/** Lignes d'un morceau. Une absence s'écrit : elle ne peut pas passer pour une partie qui ne se dit pas. */
function describeItem(item: HourScriptItem): readonly string[] {
  if (item.kind === 'script') return [item.text];
  return item.kind === 'absence' ? [`<absence : ${item.file} [${item.section}]>`] : [];
}

/** Lignes de quelques paragraphes, sans leurs titres. */
const describeBlocks = (blocks: readonly HourScriptBlock[]): string =>
  blocks.flatMap(({ items }) => items.flatMap(describeItem)).join('\n');

/** Texte d'une partie dite, ou `null`. */
function formatSaidPart(part: HourScriptPart | undefined): string | null {
  if (part === undefined || part.omission !== null) return null;
  return describeBlocks(part.blocks).replace(LEADING_SEPARATOR, '');
}

/**
 * Textes de Laudes ou de Vêpres, dans la forme de l'oracle avant `normalizeHourText`.
 * @param context Contexte de l'heure, neuf.
 * @param providers Fournisseurs ; ceux du registre par défaut.
 */
export function readLaudsVespersContent(
  context: HourContext,
  providers?: HourProviders,
): LaudsVespersContent {
  const parts = buildHourScript(context, providers).sections.flatMap((section) => section.parts);
  const find = (key: HourPartKey) => parts.find((part) => part.key === key);
  const versicle = formatSaidPart(find('versicle'));
  const isChapterReplaced = find('chapter')?.omission?.reason === 'replaced';
  const preces = formatSaidPart(find('preces'));
  return {
    psalmody: formatSaidPart(find('psalmody')),
    chapter: formatSaidPart(find('chapter')),
    hymn: formatSaidPart(find('hymn')),
    versicle: isChapterReplaced ? null : versicle,
    versicleInPlaceOfChapter: isChapterReplaced ? versicle : null,
    canticle: formatSaidPart(find('gospel-canticle')),
    preces: preces === null ? [] : [preces],
  };
}
