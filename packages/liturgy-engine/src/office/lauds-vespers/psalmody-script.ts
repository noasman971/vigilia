// Lignes d'une psalmodie à plusieurs antiennes, d'après horas/specials/psalmi.pl (`antetpsalm` l. 666-710) de Divinum
// Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Script des psaumes de Laudes et de Vêpres. Chaque antienne se dit en entier avant et après ses psaumes (CR n. 191, à
 * vérifier) ; la reprise n'a plus l'astérisque de l'intonation. Une ligne sans antienne continue sous celle d'avant : la
 * reprise attend le dernier psaume. Entre deux psaumes, et entre deux antiennes, DO laisse deux lignes vides.
 */
import { formatPsalmCall, listAntiphonItems, type ScriptItem } from '../minor-hours/script-parts.ts';
import type { PsalmAssignment } from '../office-types.ts';

/** Psaumes sous une même antienne : la ligne qui la donne, puis celles qui n'en ont pas. */
type PsalmGroup = readonly [PsalmAssignment, ...(readonly PsalmAssignment[])];

function groupByAntiphon(assignments: readonly PsalmAssignment[]): readonly PsalmGroup[] {
  return assignments.reduce<readonly PsalmGroup[]>((groups, assignment) => {
    const last = groups.at(-1);
    if (last === undefined || assignment.antiphon.kind !== 'none') return [...groups, [assignment]];
    return [...groups.slice(0, -1), [last[0], ...last.slice(1), assignment]];
  }, []);
}

/** Appels des psaumes d'une ligne ; le « - » de DO ne marque que ceux que suit un autre de la même ligne. */
const listPsalmCalls = ({ psalms, psalmSources }: PsalmAssignment): readonly ScriptItem[] =>
  psalms.map((psalm, index) => ({
    kind: 'script',
    text: formatPsalmCall(psalm, index === psalms.length - 1),
    sources: psalmSources,
  }));

/** Deux lignes vides après chaque morceau, sauf le dernier. */
const separateItems = (items: readonly ScriptItem[]): readonly ScriptItem[] =>
  items.map((item, index) =>
    item.kind === 'script' && index < items.length - 1 ? { ...item, text: `${item.text}\n\n` } : item,
  );

/** Antienne, ses psaumes, sa reprise. */
function listGroupItems(group: PsalmGroup): readonly ScriptItem[] {
  const { antiphon } = group[0];
  return [
    ...listAntiphonItems(antiphon, (text) => text),
    ...separateItems(group.flatMap(listPsalmCalls)),
    ...listAntiphonItems(antiphon, (text) => text.replace('* ', '')),
  ];
}

/**
 * Script de toutes les lignes d'une psalmodie.
 * @param assignments Lignes, dans l'ordre (`selectMajorHourPsalmody`).
 */
export function buildMajorPsalmodyScript(assignments: readonly PsalmAssignment[]): readonly ScriptItem[] {
  const groups = groupByAntiphon(assignments).map(listGroupItems);
  return groups.flatMap((items, index) => {
    const last = items.at(-1);
    if (index === groups.length - 1 || last?.kind !== 'script') return items;
    return [...items.slice(0, -1), { ...last, text: `${last.text}\n\n` }];
  });
}
