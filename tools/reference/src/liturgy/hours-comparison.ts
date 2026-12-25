/**
 * Comparaison des heures, clé par clé (phase 5, lot L2).
 *
 * Quatre précautions :
 * - une unité vide des deux côtés est comptée à part (`bothEmpty`), jamais « identique » : elle ne prouve rien
 *   (piège des messes « Full text », `CLAUDE.md`) ;
 * - une clé `content` que l'oracle laisse vide dans une heure « Special » est comptée `special`, sans
 *   comparaison : la fonction n'y est pas appelée ;
 * - une décision consultée pour demain change les Vêpres et les Complies d'aujourd'hui : un écart du soir est
 *   attribué aux décisions des deux jours réunies ; une décision propre à une heure n'explique que cette heure ;
 * - une partie que l'oracle rend sans clé pour la lire est un problème, pas un silence.
 */
import type { ComparableValue } from './comparable-day.ts';
import { areComparableValuesEqual } from './compare-days.ts';
import { listAttributableDecisions } from './decision-disagreements.ts';
import { findNextDate } from './hours-command.ts';
import {
  describeHourId,
  listUncoveredParts,
  type HourId,
  type HourKey,
  type HourKeyDefinition,
  type HourKeyFamily,
} from './hours-keys.ts';
import type { OracleHour } from './hours-line.ts';
import { removeBlankLines } from './normalize-liturgy.ts';
import type { AppliedDecisionTrace, VigiliaSettings } from './vigilia-side.ts';

/** Issue d'une unité (une clé, une heure, un jour). */
export const HOUR_UNIT_STATUSES = [
  'identical',
  'identicalModuloBlankLines',
  'different',
  'bothEmpty',
  'special',
] as const;

/** Statut d'une unité. */
export type HourUnitStatus = (typeof HOUR_UNIT_STATUSES)[number];

/** Nombres d'une famille : leur somme est le nombre d'heures lues. */
export type HourKeyCounts = Record<HourUnitStatus, number>;

/** Valeurs d'une heure selon Vigilia ; une clé absente vaut `null`. Clé : nom court (« winner »). */
export type VigiliaHourValues = Readonly<Record<string, ComparableValue>>;

/** Côté Vigilia des heures (`hours-engine-side.ts`). */
export type HoursVigiliaSide = {
  readonly label: string;
  /**
   * Valeurs d'une heure, dans la forme que `hours-keys.ts` donne à l'oracle : textes passés par
   * `normalizeHourText` (dans une liste, un élément absent est la chaîne vide), fichiers sans extension.
   */
  computeHour(date: string, hour: HourId, settings: VigiliaSettings): VigiliaHourValues;
  /** Décisions de l'office d'un jour : elles valent à chaque heure de ce jour, et le soir de la veille. */
  listDayDecisions(date: string, settings: VigiliaSettings): readonly AppliedDecisionTrace[];
  /** Décisions que cette heure consulte d'elle-même : elles n'expliquent rien à une autre heure, ni la veille. */
  listHourDecisions(date: string, hour: HourId, settings: VigiliaSettings): readonly AppliedDecisionTrace[];
};

/** Une unité qui diffère. */
export type HourDifference = {
  /** `<date>|<heure>|<clé>`. */
  readonly unit: string;
  readonly family: HourKeyFamily;
  readonly referenceValue: ComparableValue;
  readonly vigiliaValue: ComparableValue;
};

/** Écart des réglages, et les décisions qui l'expliquent (vide : inexpliqué). */
export type AttributedHourDifference = {
  readonly difference: HourDifference;
  readonly decisionIds: readonly string[];
};

/** Résultat d'une passe. */
export type HoursPass = {
  readonly settings: VigiliaSettings;
  readonly countsByFamily: ReadonlyMap<HourKeyFamily, HourKeyCounts>;
  readonly differences: readonly HourDifference[];
};

/** Résultat de la comparaison. */
export type HoursComparison = {
  readonly fidelity: HoursPass;
  readonly settings: HoursPass;
  /** Écarts de la passe des réglages absents de la passe de fidélité. */
  readonly attributed: readonly AttributedHourDifference[];
};

/** Passe de fidélité, et passe des réglages courants (ADR 0008, section 7.5). */
const FIDELITY_SETTINGS: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };
const CURRENT_SETTINGS: VigiliaSettings = { policy: 'current', overrides: {} };

/** Heures du soir : l'office du lendemain y concourt, ou y commence. */
const EVENING_HOURS: readonly HourId[] = ['vespers', 'compline'];

/**
 * Vrai si une valeur ne dit rien : absente, vide, ou liste sans texte.
 * @param value Valeur d'une clé.
 */
export function isEmptyValue(value: ComparableValue): boolean {
  if (Array.isArray(value)) return value.every((item) => item === '');
  return value === null || value === '';
}

function removeBlankLinesOf(value: ComparableValue): ComparableValue {
  if (typeof value === 'string') return removeBlankLines(value);
  return Array.isArray(value) ? value.map((item: string) => removeBlankLines(item)) : value;
}

/**
 * Statut d'une unité comparée.
 * @param reference Valeur de Divinum Officium.
 * @param vigilia Valeur de Vigilia.
 */
export function compareHourValues(
  reference: ComparableValue,
  vigilia: ComparableValue,
): Exclude<HourUnitStatus, 'special'> {
  if (isEmptyValue(reference) && isEmptyValue(vigilia)) return 'bothEmpty';
  if (areComparableValuesEqual(reference, vigilia)) return 'identical';
  return areComparableValuesEqual(removeBlankLinesOf(reference), removeBlankLinesOf(vigilia))
    ? 'identicalModuloBlankLines'
    : 'different';
}

/**
 * Vrai si une clé se compare pour cette heure : tout, sauf une partie que l'oracle laisse vide dans une heure
 * « Special ». Une partie qu'il y donne (martyrologe de Prime, le 2 novembre) se compare.
 * @param definition Définition de la clé.
 * @param hour Heure de l'oracle.
 */
export function isComparableForHour({ read, source }: HourKeyDefinition, hour: OracleHour): boolean {
  return !(hour.isSpecial && source === 'content' && isEmptyValue(read(hour)));
}

/**
 * Jours dont l'office explique un écart d'une heure : le jour, et le lendemain pour le soir.
 * @param date Date de l'heure.
 * @param hour Heure.
 */
export function listAttributionDates(date: string, hour: HourId): string[] {
  return EVENING_HOURS.includes(hour) ? [date, findNextDate(date)] : [date];
}

function createCounts(): HourKeyCounts {
  return { identical: 0, identicalModuloBlankLines: 0, different: 0, bothEmpty: 0, special: 0 };
}

/** Une passe : chaque clé active de l'heure, confrontée à la valeur de Vigilia. */
function createPass(
  keys: readonly HourKey[],
  side: HoursVigiliaSide,
  settings: VigiliaSettings,
): HoursAccumulator<HoursPass> {
  const countsByFamily = new Map(keys.map((key) => [key.family, createCounts()]));
  const differences: HourDifference[] = [];
  const add = (hour: OracleHour): void => {
    const id = describeHourId(hour.hour);
    const hourKeys = keys.filter((key) => key.hour === id);
    if (hourKeys.length === 0) return;
    const values = side.computeHour(hour.date, id, settings);
    for (const key of hourKeys) {
      const { family, definition } = key;
      const counts = countsByFamily.get(family)!;
      if (!isComparableForHour(definition, hour)) {
        counts.special++;
        continue;
      }
      const referenceValue = definition.read(hour);
      const vigiliaValue = values[definition.key] ?? null;
      const status = compareHourValues(referenceValue, vigiliaValue);
      counts[status]++;
      const unit = `${hour.date}|${id}|${definition.key}`;
      if (status === 'different') differences.push({ unit, family, referenceValue, vigiliaValue });
    }
  };
  return { add, finish: () => ({ settings, countsByFamily, differences }) };
}

/** Décisions qui peuvent expliquer un écart d'une heure : celles des offices que lit l'heure, puis les siennes. */
function createDecisionReader(side: HoursVigiliaSide, settings: VigiliaSettings) {
  const idsByHour = new Map<string, readonly string[]>();
  return (date: string, hour: HourId): readonly string[] => {
    const key = `${date}|${hour}`;
    const known = idsByHour.get(key);
    if (known !== undefined) return known;
    const ofDays = listAttributionDates(date, hour).flatMap((day) => side.listDayDecisions(day, settings));
    const ids = listAttributableDecisions([...ofDays, ...side.listHourDecisions(date, hour, settings)]);
    idsByHour.set(key, ids);
    return ids;
  };
}

/**
 * Attribue les écarts de la passe des réglages absents de la passe de fidélité, ou d'une autre valeur.
 * @param settingsPass Passe des réglages.
 * @param fidelityPass Passe de fidélité.
 * @param side Côté Vigilia, pour les décisions de chaque jour et de chaque heure.
 */
export function attributeHourDifferences(
  settingsPass: HoursPass,
  fidelityPass: HoursPass,
  side: HoursVigiliaSide,
): AttributedHourDifference[] {
  const known = new Map(fidelityPass.differences.map((difference) => [difference.unit, difference]));
  const readDecisions = createDecisionReader(side, settingsPass.settings);
  return settingsPass.differences
    .filter(({ unit, vigiliaValue }) => {
      const same = known.get(unit);
      return same === undefined || !areComparableValuesEqual(same.vigiliaValue, vigiliaValue);
    })
    .map((difference) => {
      const [date, hour] = difference.unit.split('|') as [string, HourId];
      return { difference, decisionIds: readDecisions(date, hour) };
    });
}

/** Accumulateur : les heures de l'oracle passent une à une, mois après mois. */
export type HoursAccumulator<Result> = { add(hour: OracleHour): void; finish(): Result };

/**
 * Compare les heures lues aux valeurs de Vigilia, en deux passes : fidélité, réglages.
 * @param keys Familles à comparer (actives).
 * @param side Côté Vigilia.
 */
export function createHoursComparison(
  keys: readonly HourKey[],
  side: HoursVigiliaSide,
): HoursAccumulator<HoursComparison> {
  const fidelity = createPass(keys, side, FIDELITY_SETTINGS);
  const settings = createPass(keys, side, CURRENT_SETTINGS);
  return {
    add(hour) {
      fidelity.add(hour);
      settings.add(hour);
    },
    finish() {
      const passes = { fidelity: fidelity.finish(), settings: settings.finish() };
      return { ...passes, attributed: attributeHourDifferences(passes.settings, passes.fidelity, side) };
    },
  };
}

/** Ce que l'oracle donne pour une famille : unités avec une valeur, vides, ou vides dans une heure « Special ». */
export type HourKeyCoverage = { present: number; empty: number; special: number };

/** Couverture de l'oracle, et parties qu'aucune clé ne lit. */
export type HoursCoverage = {
  readonly byFamily: ReadonlyMap<HourKeyFamily, HourKeyCoverage>;
  /** « heure|partie » → nombre d'heures. */
  readonly uncoveredParts: ReadonlyMap<string, number>;
};

/**
 * Mesure ce que l'oracle dit de chaque famille, active ou non : une clé toujours vide ne prouvera rien.
 * @param keys Toutes les familles.
 */
export function createHoursCoverage(keys: readonly HourKey[]): HoursAccumulator<HoursCoverage> {
  const byFamily = new Map(keys.map((key) => [key.family, { present: 0, empty: 0, special: 0 }]));
  const uncoveredParts = new Map<string, number>();
  return {
    add(hour) {
      const id = describeHourId(hour.hour);
      for (const key of keys.filter((candidate) => candidate.hour === id)) {
        const coverage = byFamily.get(key.family)!;
        if (!isComparableForHour(key.definition, hour)) coverage.special++;
        else if (isEmptyValue(key.definition.read(hour))) coverage.empty++;
        else coverage.present++;
      }
      for (const part of listUncoveredParts(hour)) {
        const name = `${id}|${part}`;
        uncoveredParts.set(name, (uncoveredParts.get(name) ?? 0) + 1);
      }
    },
    finish: () => ({ byFamily, uncoveredParts }),
  };
}
