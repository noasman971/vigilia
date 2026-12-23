/**
 * Comparaison d'un jour, clé par clé (ADR 0008, sections 8.3 et 8.7).
 *
 * Seules les familles actives (`comparedKeys`) sont comparées ; les autres sont comptées « non
 * comparées », jamais en écart. Une messe présente d'un seul côté donne, pour chaque clé active, une
 * valeur `null` de l'autre côté : l'écart se voit sur chaque clé.
 */
import {
  MASS_KEYS,
  OFFICE_KEYS,
  PROPER_SECTIONS,
  describeUnitKey,
  isOrdinaryFamily,
  isProperFamily,
  type ComparableDay,
  type ComparableValue,
  type KeyFamily,
} from './comparable-day.ts';
import { compareOrdinaryValues, ORDINARY_KEYS } from './compare-ordinary.ts';
import { compareProperTexts, type UnitStatus } from './compare-propers.ts';
import type { SideValues } from './vigilia-side.ts';

/**
 * Résultat d'une unité comparée : statut et valeurs des deux côtés (textes des propres normalisés, en
 * clair ; ordinaire : empreinte et extrait, `compareOrdinaryValues`).
 */
export type UnitOutcome = {
  unit: string;
  family: KeyFamily;
  status: UnitStatus;
  referenceValue: ComparableValue;
  vigiliaValue: ComparableValue;
};

function setIfActive(
  values: SideValues,
  active: ReadonlySet<KeyFamily>,
  family: KeyFamily,
  unit: string,
  value: ComparableValue,
): void {
  if (active.has(family)) values.set(unit, { family, value });
}

function collectReferenceMasses(
  day: ComparableDay,
  active: ReadonlySet<KeyFamily>,
  values: SideValues,
): void {
  for (const [massNumber, mass] of day.masses) {
    const identity = { date: day.date, domain: 'missa' as const, massNumber };
    for (const key of MASS_KEYS) {
      const family: KeyFamily = `missa.${key}`;
      setIfActive(values, active, family, describeUnitKey(identity, family), mass[key]);
    }
    const texts = day.propers.get(massNumber) ?? {};
    for (const section of PROPER_SECTIONS) {
      const family: KeyFamily = `missa.propers.${section}`;
      setIfActive(values, active, family, describeUnitKey(identity, family), texts[section] ?? null);
    }
    const ordinary = day.ordinary.get(massNumber);
    for (const key of ORDINARY_KEYS) {
      const family: KeyFamily = `missa.ordinary.${key}`;
      setIfActive(values, active, family, describeUnitKey(identity, family), ordinary?.[key] ?? null);
    }
  }
}

/**
 * Valeurs de Divinum Officium d'un jour, pour les familles actives.
 * @param day Jour comparable de l'oracle.
 * @param active Familles actives.
 */
export function collectReferenceValues(day: ComparableDay, active: ReadonlySet<KeyFamily>): SideValues {
  const values: SideValues = new Map();
  if (active.size === 0) return values;
  const identity = { date: day.date, domain: 'horas' as const, massNumber: null };
  for (const key of OFFICE_KEYS) {
    const family: KeyFamily = `horas.${key}`;
    setIfActive(values, active, family, describeUnitKey(identity, family), day.office[key]);
  }
  collectReferenceMasses(day, active, values);
  return values;
}

/**
 * Égalité de deux valeurs comparables (listes comparées élément par élément, dans l'ordre).
 * @param left Première valeur.
 * @param right Seconde valeur.
 */
export function areComparableValuesEqual(left: ComparableValue, right: ComparableValue): boolean {
  if (Array.isArray(left) || Array.isArray(right)) return JSON.stringify(left) === JSON.stringify(right);
  return left === right;
}

function compareUnit(family: KeyFamily, reference: ComparableValue, vigilia: ComparableValue): UnitStatus {
  if (isProperFamily(family)) return compareProperTexts(reference, vigilia);
  return areComparableValuesEqual(reference, vigilia) ? 'identical' : 'different';
}

/**
 * Compare les valeurs des deux côtés pour une date. Une unité présente d'un seul côté vaut `null` de
 * l'autre.
 * @param reference Valeurs de Divinum Officium.
 * @param vigilia Valeurs de Vigilia.
 * @returns Une issue par unité, dans l'ordre des unités.
 */
export function compareSideValues(reference: SideValues, vigilia: SideValues): UnitOutcome[] {
  const units = [...new Set([...reference.keys(), ...vigilia.keys()])].sort();
  return units.map((unit) => {
    const family = (reference.get(unit) ?? vigilia.get(unit))!.family;
    const referenceValue = reference.get(unit)?.value ?? null;
    const vigiliaValue = vigilia.get(unit)?.value ?? null;
    if (isOrdinaryFamily(family))
      return { unit, family, ...compareOrdinaryValues(referenceValue, vigiliaValue) };
    return {
      unit,
      family,
      status: compareUnit(family, referenceValue, vigiliaValue),
      referenceValue,
      vigiliaValue,
    };
  });
}
