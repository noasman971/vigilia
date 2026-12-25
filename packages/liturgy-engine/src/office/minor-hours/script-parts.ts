// Lignes d'une psalmodie, d'après horas/specials/psalmi.pl (`antetpsalm` l. 664-707) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Script d'une partie de l'heure : les lignes que Divinum Officium aurait avant de les développer, avec leurs appels
 * (« &psalm(4) », « $Deo gratias », « &Gloria1 »). C'est ce que `composeHour` (lot L8) demande à un fournisseur ; ces
 * types ont la forme de `HourScriptPart` et `HourSectionContent` (`hour-provider.ts`), et s'y assignent.
 */
import type {
  HourAbsence,
  HourPartKey,
  HourTextSource,
  PsalmAntiphon,
  PsalmAssignment,
  PsalmReference,
  PsalmVerseReference,
} from '../office-types.ts';
import type { OfficeText } from '../texts/office-texts.ts';

/** Lignes du script, et d'où elles viennent. */
export type ScriptText = {
  readonly kind: 'script';
  readonly text: string;
  readonly sources: readonly HourTextSource[];
};

/** Morceau du script, ou une section qui manque à la base. */
export type ScriptItem = ScriptText | HourAbsence;

/** Partie dite, en un paragraphe sans titre. */
export type ScriptPart = {
  readonly key: HourPartKey;
  readonly blocks: readonly [{ readonly title: null; readonly items: readonly ScriptItem[] }];
  readonly omission: null;
};

/** Parties d'une section du gabarit, dans l'ordre. */
export type ScriptSection = { readonly parts: readonly ScriptPart[] };

/** Partie dite. */
export const createScriptPart = (key: HourPartKey, items: readonly ScriptItem[]): ScriptPart => ({
  key,
  blocks: [{ title: null, items }],
  omission: null,
});

/**
 * Morceau du script : un texte, précédé au besoin d'une ligne, ou son absence.
 * @param found Texte lu, ou son absence.
 * @param before Ligne mise avant le texte (« _ »), saut de ligne compris.
 */
export function createScriptText(found: OfficeText | HourAbsence, before = ''): ScriptItem {
  if ('kind' in found) return found;
  return { kind: 'script', text: `${before}${found.text}`, sources: found.sources };
}

/** Antienne : « Ant. … » ; rien si elle ne se dit pas. */
function listAntiphonItems(antiphon: PsalmAntiphon, format: (text: string) => string): readonly ScriptItem[] {
  if (antiphon.kind === 'none') return [];
  if (antiphon.kind === 'absence') return [antiphon];
  return [{ kind: 'script', text: `Ant. ${format(antiphon.text)}`, sources: antiphon.sources }];
}

const formatVerse = ({ verse, letter }: PsalmVerseReference): string =>
  letter === null ? String(verse) : `'${verse}${letter}'`;

/**
 * Appel d'un psaume : « &psalm(-118,33,48) ». DO met un « - » devant chaque psaume que suit un autre sous la même
 * antienne ; il ne change rien en 1960.
 * @param reference Psaume et ses versets.
 * @param isLast Dernier psaume de l'antienne.
 */
export function formatPsalmCall({ number, from, to }: PsalmReference, isLast: boolean): string {
  const verses = from === null || to === null ? '' : `,${formatVerse(from)},${formatVerse(to)}`;
  return `&psalm(${isLast ? '' : '-'}${number}${verses})`;
}

/**
 * Psaumes entre leur antienne et sa reprise. DO laisse des lignes vides après chaque psaume, sauf avant la reprise.
 * @param assignment Antienne et psaumes.
 * @param closingAntiphon Antienne d'après, si elle diffère ; `null` : la même, sans l'astérisque de l'intonation.
 */
export function buildPsalmodyScript(
  { antiphon, psalms, psalmSources }: PsalmAssignment,
  closingAntiphon: PsalmAntiphon | null = null,
): readonly ScriptItem[] {
  const last = psalms.length - 1;
  const calls = psalms.map((psalm, index): ScriptItem => {
    const call = formatPsalmCall(psalm, index === last);
    return { kind: 'script', text: index === last ? call : `${call}\n`, sources: psalmSources };
  });
  const closing =
    closingAntiphon === null
      ? listAntiphonItems(antiphon, (text) => text.replace('* ', ''))
      : listAntiphonItems(closingAntiphon, (text) => text);
  return [...listAntiphonItems(antiphon, (text) => text), ...calls, ...closing];
}
