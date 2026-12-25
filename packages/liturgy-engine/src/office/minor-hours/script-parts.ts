// Lignes d'une psalmodie, d'après horas/specials/psalmi.pl (`antetpsalm` l. 666-710) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/** Script des psaumes, dans la forme que `composeHour` demande à un fournisseur (`hour-provider.ts`). */
import type { HourScriptText } from '../hour-provider.ts';
import type {
  HourAbsence,
  PsalmAntiphon,
  PsalmAssignment,
  PsalmReference,
  PsalmVerseReference,
} from '../office-types.ts';
import type { OfficeText } from '../texts/office-texts.ts';

/** Morceau du script, ou une section qui manque à la base : un `HourScriptItem` sans omission. */
export type ScriptItem = HourScriptText | HourAbsence;

/**
 * Morceau du script : un texte, précédé au besoin d'une ligne, ou son absence. Ses parenthèses se disent : « quam audístis
 * (inquit) per os meum », capitule de Sexte à l'Ascension. Les rubriques d'un texte de l'office s'écrivent « /:…:/ ».
 * @param found Texte lu, ou son absence.
 * @param before Ligne mise avant le texte (« _ »), saut de ligne compris.
 */
export function createScriptText(found: OfficeText | HourAbsence, before = ''): ScriptItem {
  if ('kind' in found) return found;
  return { kind: 'script', text: `${before}${found.text}`, parentheses: 'said', sources: found.sources };
}

/**
 * Antienne : « Ant. … » ; rien si elle ne se dit pas. Ses parenthèses se disent (« (ait ad Maríam Símeon) »).
 * @param antiphon Antienne.
 * @param format Texte de la ligne, d'après celui de l'antienne.
 */
export function listAntiphonItems(
  antiphon: PsalmAntiphon,
  format: (text: string) => string,
): readonly ScriptItem[] {
  if (antiphon.kind === 'none') return [];
  if (antiphon.kind === 'absence') return [antiphon];
  const text = `Ant. ${format(antiphon.text)}`;
  return [{ kind: 'script', text, parentheses: 'said', sources: antiphon.sources }];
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
