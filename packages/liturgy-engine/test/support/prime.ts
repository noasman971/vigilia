// Prime sans base (phase 5, lot L14) : l'heure d'un jour simple, à compléter, et des sections de remplissage. Les noms de
// fichiers et de sections sont ceux de Divinum Officium ; aucun texte liturgique.
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { computeDayOfWeek, parseCivilDate } from '../../src/dates/civil-date.ts';
import { readOfficeRule } from '../../src/office/office-rule.ts';
import type { PrimeContext } from '../../src/office/prime/prime-context.ts';
import type { TestHeader } from './calendar-data.ts';
import { createTestMinorHour, listRules, type TestMinorHour } from './minor-hours.ts';
import { officeSections } from './office-texts.ts';

const SEASONS = ['Adv', 'Nat', 'Epi', 'Quad', 'Quad5', 'Pasch', 'Asc', 'Pent'];

/** Textes de Prime : un verset pour chaque mystère que la base connaît, une leçon pour chaque temps. */
export const TEST_PRIME_TEXTS: readonly TestHeader[] = officeSections('Psalterium/Special/Prima Special', {
  Dominica: '!1 Fict 1:17\nv. Capitulum fictum.',
  Feria: '!Fict 8:19\nv. Numquam.',
  Responsory: 'R.br. Ficta, * Pars.\nR. Ficta, * Pars.\nV. Ordinarius.\nR. Pars.\n&Gloria\nR. Ficta, * Pars.',
  Versum: 'V. Unus.\nR. Alter.',
  // Aucun fichier de DO n'a ce nom : hors des temps, « Qui sedes ».
  'Responsory Per Annum': 'Numquam.',
  ...Object.fromEntries(
    ['Adv', 'Nat', 'Epi', 'Pasch', 'Asc', 'Pent', 'Corp', 'Heart'].map((name) => [
      `Responsory ${name}`,
      `Versus ${name}.`,
    ]),
  ),
  ...Object.fromEntries([...SEASONS, 'Per Annum'].map((name) => [name, `!Fict 2:2\nv. Lectio ${name}.`])),
});

/** Prime d'un jour de test. */
export type TestPrime = Omit<TestMinorHour, 'hour'> & {
  /** Date : sa férie suit. */
  readonly date?: string;
  /** [Rule] de l'office commémoré. */
  readonly commemorationRule?: string;
  /** Textes de Prime, à la place de `TEST_PRIME_TEXTS`. */
  readonly primeTexts?: readonly TestHeader[];
};

/**
 * Contexte de Prime ; sans rien dire, le mardi 7 juillet 2026, une fête sans commun ni mémoire.
 * @param input Ce qui change.
 */
export function createTestPrime({
  date = '2026-07-07',
  commemorationRule,
  primeTexts = TEST_PRIME_TEXTS,
  ...input
}: TestPrime = {}): PrimeContext {
  const civilDate = parseCivilDate(date);
  const day = { date: civilDate, dayOfWeek: computeDayOfWeek(civilDate), ...input.day };
  const headers = [...primeTexts, ...(input.headers ?? [])];
  const context = createTestMinorHour({ ...input, hour: 'prime', day, headers });
  const commemoration =
    commemorationRule === undefined ? null : readOfficeRule(parseRuleLines(commemorationRule));
  return { ...context, rules: { ...context.rules, commemoration } };
}

export { listRules };
