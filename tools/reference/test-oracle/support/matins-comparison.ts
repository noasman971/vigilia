// Matines du moteur face à l'oracle des heures (lot L12) : les cinq clés de ce lot, puis le script des trois sections.
//
// L'office de l'heure n'est pas calculé ici (lots L6 et L7) : il est pris dans l'état de l'oracle
// (`hours-oracle-office.ts`).
import type { EngineSettings } from '@vigilia/liturgy-engine';
import type { ComparableValue } from '../../src/liturgy/comparable-day.ts';
import { compareHourValues } from '../../src/liturgy/hours-comparison.ts';
import { HOUR_KEYS } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { createOracleHourContext, type OfficeBase } from '../../src/liturgy/hours-oracle-office.ts';
import { MATINS_PARTS, readMatinsContent, type MatinsPart } from '../../src/liturgy/matins-reading.ts';
import { compareHourScript, type SectionStatus } from '../../src/liturgy/whole-hours.ts';

/** Unité comparée : une clé, ou une section du script (« script : Hymnus »). */
export type MatinsComparison = {
  readonly date: string;
  readonly what: MatinsPart | `script : ${string}`;
  readonly status: SectionStatus;
  readonly reference: ComparableValue;
  readonly engine: ComparableValue;
};

/** Lectures d'une clé, les mêmes pour les deux côtés. */
const KEYS = MATINS_PARTS.map((part) => {
  const key = HOUR_KEYS.find(({ hour, definition }) => hour === 'matins' && definition.key === part);
  if (key === undefined) throw new Error(`Clé absente : hours.matins.${part}.`);
  return { part, read: key.definition.read };
});

/** Sections du script que ce lot remplit. */
const SECTIONS = /^(?:Invitatorium|Hymnus|Psalmi cum lectionibus)/u;

/**
 * Compare Matines d'un jour. Vide pour une autre heure.
 * @param oracle Heure de l'oracle.
 * @param base Base publique.
 * @param settings Réglages.
 */
export function compareMatins(
  oracle: OracleHour,
  base: OfficeBase,
  settings?: EngineSettings,
): readonly MatinsComparison[] {
  if (oracle.hour !== 'Matutinum') return [];
  const { date } = oracle;
  const content = readMatinsContent(createOracleHourContext(oracle, base, settings));
  const own: OracleHour = { ...oracle, content: { ...oracle.content, ...content } };
  const keys = KEYS.map(({ part, read }): MatinsComparison => {
    const [reference, engine] = [read(oracle), read(own)];
    return { date, what: part, status: compareHourValues(reference, engine), reference, engine };
  });
  const { labels, sections } = compareHourScript(oracle, createOracleHourContext(oracle, base, settings));
  if (labels.reference.join('|') !== labels.engine.join('|')) {
    const [reference, engine] = [labels.reference.join('|'), labels.engine.join('|')];
    return [...keys, { date, what: 'script : étiquettes', status: 'different', reference, engine }];
  }
  const script = sections
    .filter(({ label }) => SECTIONS.test(label))
    .map(({ label, ...section }): MatinsComparison => ({ date, what: `script : ${label}`, ...section }));
  return [...keys, ...script];
}
