/**
 * Rapport d'impact d'une variante des réglages (ADR 0008, section 8.7) : `--decision id=option` ou
 * `--policy <politique>`. Il liste les unités où la valeur de Vigilia sous la variante diffère de sa
 * valeur sous `current`, et les jours touchés. Squelette du lot P02, complété au lot P15 : un fichier
 * par option essayée (une décision à trois options en a deux), liste des jours. Les nombres de chaque
 * décision vont au dossier de validation (`docs/validation-des-rubriques.md`).
 *
 * Écrit dans `.cache/reference/liturgy/impact/` : `impact-<id>-<option>.json` ou
 * `impact-policy-<politique>.json`. Sans texte : un texte des propres y est noté par son empreinte.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { areComparableValuesEqual } from './compare-days.ts';
import type { ComparableValue } from './comparable-day.ts';
import { recordComparableValue } from './liturgy-classifications.ts';
import type { SideValues } from './vigilia-side.ts';

/** Variante mesurée : une option imposée à une décision, ou une autre politique. */
export type ImpactVariant =
  { kind: 'decision'; decisionId: string; option: string } | { kind: 'policy'; policy: string };

/** Une unité touchée : valeur sous `current`, valeur sous la variante (textes par empreinte). */
export type ImpactEntry = { unit: string; currentValue: ComparableValue; variantValue: ComparableValue };

/** Contenu d'un rapport d'impact. */
export type ImpactReport = {
  /** 2 depuis le lot P15 (`dates`, nom du fichier avec l'option). */
  schema: 2;
  variant: ImpactVariant;
  comparedTo: 'current';
  /** Jours touchés (au moins une unité). */
  dayCount: number;
  /** Ces jours, dans l'ordre (« AAAA-MM-JJ »). */
  dates: string[];
  /** Unités touchées, par famille. */
  unitCountsByFamily: Record<string, number>;
  units: ImpactEntry[];
};

/**
 * Unités d'une date où la variante change la valeur de Vigilia.
 * @param current Valeurs de Vigilia sous `current`.
 * @param variant Valeurs de Vigilia sous la variante.
 */
export function listImpactEntries(current: SideValues, variant: SideValues): ImpactEntry[] {
  const units = [...new Set([...current.keys(), ...variant.keys()])].sort();
  return units.flatMap((unit) => {
    const family = (current.get(unit) ?? variant.get(unit))!.family;
    const currentValue = current.get(unit)?.value ?? null;
    const variantValue = variant.get(unit)?.value ?? null;
    if (areComparableValuesEqual(currentValue, variantValue)) return [];
    return [
      {
        unit,
        currentValue: recordComparableValue(family, currentValue),
        variantValue: recordComparableValue(family, variantValue),
      },
    ];
  });
}

/**
 * Rapport d'impact d'une variante.
 * @param variant Variante mesurée.
 * @param entries Unités touchées, toutes dates.
 */
export function buildImpactReport(variant: ImpactVariant, entries: readonly ImpactEntry[]): ImpactReport {
  const unitCountsByFamily: Record<string, number> = {};
  for (const { unit } of entries) {
    const [, place = '', key = ''] = unit.split('|');
    const family = `${place.replace(/:\d+$/u, '')}.${key}`;
    unitCountsByFamily[family] = (unitCountsByFamily[family] ?? 0) + 1;
  }
  const dates = [...new Set(entries.map(({ unit }) => unit.slice(0, 10)))].sort();
  return {
    schema: 2,
    variant,
    comparedTo: 'current',
    dayCount: dates.length,
    dates,
    unitCountsByFamily,
    units: [...entries],
  };
}

/**
 * Nom du fichier d'un rapport d'impact : décision et option (une décision à trois options a deux
 * variantes), ou politique.
 * @param variant Variante mesurée.
 */
export function describeImpactFileName(variant: ImpactVariant): string {
  return variant.kind === 'decision'
    ? `impact-${variant.decisionId}-${variant.option}.json`
    : `impact-policy-${variant.policy}.json`;
}

/**
 * Écrit un rapport d'impact.
 * @param directory Dossier des rapports d'impact (créé au besoin).
 * @param report Rapport.
 * @returns Le chemin écrit.
 */
export function writeImpactReport(directory: string, report: ImpactReport): string {
  mkdirSync(directory, { recursive: true });
  const path = join(directory, describeImpactFileName(report.variant));
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  return path;
}
