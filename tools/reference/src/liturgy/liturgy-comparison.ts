/**
 * Comparaison liturgique jour par jour (ADR 0008, sections 7.5 et 8.3 à 8.9) : chaque date de l'oracle
 * face au côté Vigilia, une passe par réglage, clé par clé.
 *
 * Passes :
 * - `fidelity` (`divinum-officium`) : mesure le port ; chaque écart doit être classé ;
 * - `settings` (`current`) : ce que l'app montrera ; un écart absent de la passe de fidélité doit
 *   venir d'une décision ;
 * - `variant` (`--policy`, `--decision`) : une variante, comparée à Divinum Officium, et à `current`
 *   pour le rapport d'impact.
 *
 * Une année est lue à la fois ; seuls les écarts sont gardés en mémoire.
 */
import {
  isOrdinaryFamily,
  isTextFamily,
  toComparableMass,
  toComparableOffice,
  toComparableProperTexts,
  type ComparableDay,
  type KeyFamily,
} from './comparable-day.ts';
import { collectReferenceValues, compareSideValues, type UnitOutcome } from './compare-days.ts';
import { toComparableOrdinary, type ComparableOrdinary } from './compare-ordinary.ts';
import type { UnitStatus } from './compare-propers.ts';
import { listImpactEntries, type ImpactEntry } from './impact-report.ts';
import type { MassDayLine, OfficeDayLine } from './oracle-line.ts';
import { isLaudesEqualToFirstMass } from './oracle-consistency.ts';
import { readOracleYear, type OracleYear } from './oracle-outputs.ts';
import { listCitedSubstitutions } from './r1-pending.ts';
import type { TemporalSubstitution } from './temporal-substitutions-1960.ts';
import {
  collectVigiliaValues,
  type AppliedDecisionTrace,
  type VigiliaDayValues,
  type VigiliaSettings,
  type VigiliaSide,
} from './vigilia-side.ts';

/** Rôle d'une passe. */
export type PassRole = 'fidelity' | 'settings' | 'variant';

/** Une passe : rôle et réglages du côté Vigilia. */
export type ComparisonPass = { role: PassRole; settings: VigiliaSettings };

/** Nombres d'une famille dans une passe. */
export type StatusCounts = Record<UnitStatus, number>;

/** Résultat d'une passe. */
export type PassResult = {
  pass: ComparisonPass;
  countsByFamily: Map<KeyFamily, StatusCounts>;
  /** Unités `different`, dans l'ordre des dates. */
  differences: UnitOutcome[];
  /** Décisions consultées, par date (dates sans décision absentes). */
  tracesByDate: Map<string, AppliedDecisionTrace[]>;
};

/** Ce que la comparaison doit savoir. */
export type LiturgyComparisonInput = {
  oracleDirectory: string;
  years: readonly number[];
  activeFamilies: ReadonlySet<KeyFamily>;
  passes: readonly ComparisonPass[];
  side: VigiliaSide;
  /** Jours dépendant de la plateforme : ôtés des empreintes partout. */
  fingerprintExcludedDates: ReadonlySet<string>;
  /** Jours ôtés de la comparaison : les mêmes, hors de la plateforme de référence ; sinon aucun. */
  excludedDates: ReadonlySet<string>;
  /** Remplacements de 1960 si la garde R1 joue (base au schéma 1), sinon `null`. */
  r1Substitutions: readonly TemporalSubstitution[] | null;
};

/** Résultat de la comparaison. */
export type LiturgyComparisonResult = {
  range: {
    days: number;
    masses: number;
    /** Sections des propres lues dans l'oracle, seize par messe : douze seulement sont comparées. */
    properSections: number;
  };
  passes: PassResult[];
  laudesEqualsMass: number;
  /** Nom de sortie → empreinte (hors des dates exclues). */
  fingerprints: Record<string, string>;
  /** Remplacements cités par l'unité de chaque écart de la passe de fidélité (garde R1). */
  r1Citations: Map<string, TemporalSubstitution[]>;
  /** Unités où la variante change la valeur de Vigilia (`null` sans variante). */
  impact: ImpactEntry[] | null;
};

function createPassResult(pass: ComparisonPass): PassResult {
  return { pass, countsByFamily: new Map(), differences: [], tracesByDate: new Map() };
}

/** Ordinaire de chaque messe d'un jour ; vide s'il n'est pas lu. */
function buildComparableOrdinary(
  date: string,
  masses: readonly MassDayLine[],
  year: OracleYear,
): Map<number, ComparableOrdinary> {
  const { ordinary, propers } = year;
  if (ordinary === null) return new Map();
  return new Map(
    masses.map(({ massNumber }) => {
      const unit = `${date}|${massNumber}`;
      const mass = ordinary.masses.get(unit);
      if (mass === undefined) throw new Error(`Oracle : aucun ordinaire le ${date}, messe ${massNumber}.`);
      return [massNumber, toComparableOrdinary(mass, ordinary.prayers, propers?.get(unit) ?? [])];
    }),
  );
}

function buildComparableDay(
  date: string,
  office: OfficeDayLine,
  masses: readonly MassDayLine[],
  year: OracleYear,
): ComparableDay {
  const { propers } = year;
  return {
    date,
    office: toComparableOffice(office),
    masses: new Map(masses.map((line) => [line.massNumber, toComparableMass(line)])),
    propers: new Map(
      propers === null
        ? []
        : masses.map((line) => [
            line.massNumber,
            toComparableProperTexts(propers.get(`${date}|${line.massNumber}`) ?? []),
          ]),
    ),
    ordinary: buildComparableOrdinary(date, masses, year),
  };
}

function recordOutcomes(
  result: PassResult,
  date: string,
  values: VigiliaDayValues,
  outcomes: UnitOutcome[],
): void {
  for (const outcome of outcomes) {
    const counts = result.countsByFamily.get(outcome.family) ?? {
      identical: 0,
      identicalModuloBlankLines: 0,
      different: 0,
    };
    counts[outcome.status]++;
    result.countsByFamily.set(outcome.family, counts);
    if (outcome.status === 'different') result.differences.push(outcome);
  }
  if (values.appliedDecisions.length > 0) result.tracesByDate.set(date, values.appliedDecisions);
}

/** Lignes de l'oracle d'une unité, pour la garde R1 : office, ou messe de ce numéro. */
function findUnitLine(unit: string, office: OfficeDayLine, masses: readonly MassDayLine[]): unknown {
  const place = unit.split('|')[1] ?? '';
  if (place === 'horas') return office;
  return masses.find((line) => `missa:${line.massNumber}` === place) ?? null;
}

function recordR1Citations(
  input: LiturgyComparisonInput,
  outcomes: readonly UnitOutcome[],
  lines: { office: OfficeDayLine; masses: readonly MassDayLine[] },
  citations: Map<string, TemporalSubstitution[]>,
): void {
  if (input.r1Substitutions === null) return;
  for (const outcome of outcomes.filter((item) => item.status === 'different')) {
    const line = findUnitLine(outcome.unit, lines.office, lines.masses);
    citations.set(outcome.unit, line === null ? [] : listCitedSubstitutions(line, input.r1Substitutions));
  }
}

/** État d'une comparaison en cours. */
type ComparisonState = { input: LiturgyComparisonInput; result: LiturgyComparisonResult };

function compareDate(state: ComparisonState, date: string, office: OfficeDayLine, year: OracleYear): void {
  const masses = year.masses.get(date);
  if (masses === undefined || masses.length === 0) throw new Error(`Oracle : aucune messe le ${date}.`);
  const day = buildComparableDay(date, office, masses, year);
  if (isLaudesEqualToFirstMass(day.office, day.masses.get(1))) state.result.laudesEqualsMass++;
  const { input, result } = state;
  const reference = collectReferenceValues(day, input.activeFamilies);
  const sides = input.passes.map((pass) =>
    collectVigiliaValues(input.side, date, pass.settings, input.activeFamilies),
  );
  input.passes.forEach((pass, index) => {
    const outcomes = compareSideValues(reference, sides[index]!.values);
    recordOutcomes(result.passes[index]!, date, sides[index]!, outcomes);
    if (pass.role === 'fidelity') recordR1Citations(input, outcomes, { office, masses }, result.r1Citations);
  });
  recordImpact(state, sides);
}

function recordImpact(state: ComparisonState, sides: readonly VigiliaDayValues[]): void {
  const variant = state.input.passes.findIndex((pass) => pass.role === 'variant');
  const current = state.input.passes.findIndex((pass) => pass.role === 'settings');
  if (variant < 0 || current < 0 || state.result.impact === null) return;
  state.result.impact.push(...listImpactEntries(sides[current]!.values, sides[variant]!.values));
}

function compareYear(state: ComparisonState, year: number): void {
  const { input, result } = state;
  const families = [...input.activeFamilies];
  const data = readOracleYear(input.oracleDirectory, year, {
    // Le texte entier de l'ordinaire est refait avec les propres.
    shouldParsePropers: families.some(isTextFamily),
    shouldReadOrdinary: families.some(isOrdinaryFamily),
    fingerprintExcludedDates: input.fingerprintExcludedDates,
    excludedDates: input.excludedDates,
  });
  for (const date of data.masses.keys()) {
    if (!data.office.has(date)) throw new Error(`Oracle : messe sans office le ${date}.`);
  }
  result.range.days += data.office.size;
  result.range.masses += [...data.masses.values()].reduce((sum, list) => sum + list.length, 0);
  result.range.properSections += data.properLineCount;
  Object.assign(result.fingerprints, data.fingerprints);
  for (const [date, office] of data.office) compareDate(state, date, office, data);
}

/**
 * Compare chaque date des années demandées, pour chaque passe.
 * @param input Oracle, années, familles actives, passes, côté Vigilia, garde R1.
 * @throws Error si l'oracle est incomplet ou invalide, ou si le côté Vigilia ne rend pas une clé active.
 */
export function runLiturgyComparison(input: LiturgyComparisonInput): LiturgyComparisonResult {
  const hasVariant = input.passes.some((pass) => pass.role === 'variant');
  const result: LiturgyComparisonResult = {
    range: { days: 0, masses: 0, properSections: 0 },
    passes: input.passes.map(createPassResult),
    laudesEqualsMass: 0,
    fingerprints: {},
    r1Citations: new Map(),
    impact: hasVariant ? [] : null,
  };
  for (const year of input.years) compareYear({ input, result }, year);
  return result;
}
