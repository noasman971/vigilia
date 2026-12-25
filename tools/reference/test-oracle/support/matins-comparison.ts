// Matines du moteur face à l'oracle des heures : les cinq clés du lot L12, les trois du lot L13, puis le script des trois
// sections ; et Matines entières, dont l'oraison est prise dans l'oracle en attendant le lot L11.
//
// L'office de l'heure n'est pas calculé ici (lots L6 et L7) : il est pris dans l'état de l'oracle
// (`hours-oracle-office.ts`).
import { HOUR_PROVIDERS, type EngineSettings, type HourProviders } from '@vigilia/liturgy-engine';
import type { ComparableValue } from '../../src/liturgy/comparable-day.ts';
import { compareHourValues } from '../../src/liturgy/hours-comparison.ts';
import { HOUR_KEYS } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { createOracleHourContext, type OfficeBase } from '../../src/liturgy/hours-oracle-office.ts';
import { readMatinsContent } from '../../src/liturgy/matins-reading.ts';
import { getLastLesson } from '../../../../packages/liturgy-engine/src/office/matins/te-deum.ts';
import { listExplanationProblems } from '../../../../packages/liturgy-engine/test/support/matins-explanation.ts';
import { compareHourScript, compareHourText, type SectionStatus } from '../../src/liturgy/whole-hours.ts';
import { createOracleProviders } from './oracle-providers.ts';

/** Clés comparées : celles de Matines avant les leçons, puis les leçons. */
export const MATINS_KEYS = [
  'invitatory',
  'hymn',
  'nocturns',
  'absolutions',
  'benedictions',
  'lessons',
  'responsories',
  'teDeum',
] as const;

/** Unité comparée : une clé, ou une section du script (« script : Hymnus »). */
export type MatinsComparison = {
  readonly date: string;
  readonly what: (typeof MATINS_KEYS)[number] | `script : ${string}`;
  readonly status: SectionStatus;
  readonly reference: ComparableValue;
  readonly engine: ComparableValue;
};

/** Lectures d'une clé, les mêmes pour les deux côtés. */
const KEYS = MATINS_KEYS.map((name) => {
  const key = HOUR_KEYS.find(({ hour, definition }) => hour === 'matins' && definition.key === name);
  if (key === undefined) throw new Error(`Clé absente : hours.matins.${name}.`);
  return { name, read: key.definition.read };
});

/** Sections du script que Matines remplissent ; l'oraison est au lot L11. */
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
  const keys = KEYS.map(({ name, read }): MatinsComparison => {
    const [reference, engine] = [read(oracle), read(own)];
    return { date, what: name, status: compareHourValues(reference, engine), reference, engine };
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

/**
 * Leçons dont l'explication ne dit pas le livre lu, avec leur jour ; vide si tout est juste.
 * @param oracle Matines de l'oracle.
 * @param base Base publique.
 */
export function listMatinsExplanationProblems(oracle: OracleHour, base: OfficeBase): readonly string[] {
  const context = createOracleHourContext(oracle, base);
  const lessons = Array.from({ length: getLastLesson(context) }, (_, index) => index + 1);
  return lessons
    .flatMap((lesson) => listExplanationProblems(context, lesson))
    .map((problem) => `${oracle.date}, ${problem}`);
}

/** Fournisseurs du moteur ; l'oraison vient de l'oracle, jusqu'au lot L11. */
const createMatinsProviders = (oracle: OracleHour): HourProviders => ({
  matins: { ...HOUR_PROVIDERS.matins, Oratio: createOracleProviders(oracle).matins!.Oratio! },
});

/** Matines entières d'un jour : le texte affiché des deux côtés. */
export type WholeMatins = { readonly date: string; readonly reference: string; readonly engine: string };

/**
 * Compare le texte affiché de Matines entières, titres compris.
 * @param oracle Matines de l'oracle.
 * @param base Base publique.
 */
export function compareWholeMatins(oracle: OracleHour, base: OfficeBase): WholeMatins {
  const context = createOracleHourContext(oracle, base);
  return { date: oracle.date, ...compareHourText(oracle, context, createMatinsProviders(oracle)) };
}
