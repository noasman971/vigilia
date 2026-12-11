// Invariant du tableau des préséances (n. 91) sur la base publique (lot P10 ; ADR 0008, section 5.6).
// Pour chaque type d'année (date de Pâques × année bissextile ou non), office et messe, politique de
// fidélité : le gagnant de DO a un numéro du tableau inférieur ou égal à celui du perdant (le
// rattachement des candidats aux numéros est supposé, `precedence-table.ts`). Le perdant est pris après
// le remplacement du dimanche dans l'octave de Noël ; un perdant ôté par un retrait (c1 à c5, b1, b2) est
// confronté tel qu'il était avant les retraits (candidat du calendrier) : sans cela, ces paires
// échappaient au contrôle (relecture de P10). Un samedi où ni le temporal ni le sanctoral n'est
// au-dessus du n° 27, le gagnant doit être l'office de la Vierge (n° 27) : la paire IVe × IVe n'est pas
// tolérée en bloc. Chaque écart est attribué à une décision du registre ; un écart nouveau fait échouer.
// Le test contrôle aussi que le numéro de classe est celui du libellé. Exige content/build/public.sqlite
// (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  classifyOccurrenceSide,
  computeDayInDomain,
  computeDayOfWeek,
  computeEasterDate,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  createOccurrenceSide,
  FIRST_SUPPORTED_YEAR,
  formatCivilDate,
  isLeapYear,
  LAST_SUPPORTED_YEAR,
  listRecordedSteps,
  type CivilDate,
  type DayInDomain,
  type ExplanationStep,
  type OccurrenceSide,
  type PrecedenceSlot,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);

/**
 * Une année par type (Pâques × bissextile), la première à partir de 2020, sinon depuis 1583. Pâques le
 * 24 avril d'une année bissextile n'arrive pas de 1583 à 4099 (comput du moteur) : 69 types, pas 70.
 */
function listYearTypes(): Map<string, number> {
  const types = new Map<string, number>();
  const years = Array.from(
    { length: LAST_SUPPORTED_YEAR - FIRST_SUPPORTED_YEAR + 1 },
    (_, index) => FIRST_SUPPORTED_YEAR + index,
  );
  for (const year of [...years.filter((item) => item >= 2020), ...years.filter((item) => item < 2020)]) {
    const easter = computeEasterDate(year);
    const key = `${easter.month}-${easter.day}-${isLeapYear(year) ? 'bissextile' : 'commune'}`;
    if (!types.has(key)) types.set(key, year);
  }
  return types;
}

/** Ordre d'un numéro : mémoire seule après le n° 28, candidat vide après tout. */
function orderOf(slot: PrecedenceSlot | null): number {
  if (slot === null) return 99;
  return slot === 'commemoration' ? 29 : slot;
}

/** Écart d'un jour, ou `null`. */
type Violation = {
  readonly date: string;
  readonly domain: string;
  readonly kind: string;
  readonly text: string;
};

/** Retraits (c1 à c5, b1, b2) qui ôtent un candidat ; pas les règles d'un candidat gardé (`-kept`). */
const REMOVAL_RULE_PATTERN = /^occurrence\.(?:c[1-5]|b[12])-(?!.*-kept$)/u;

/** Un jour calculé et ses étapes. */
type ComputedDay = { readonly day: DayInDomain; readonly steps: readonly ExplanationStep[] };

/** Vrai si un retrait a joué ce jour-là. */
function hasRemoval(computed: ComputedDay): boolean {
  return computed.steps.some((step) => REMOVAL_RULE_PATTERN.test(step.ruleId));
}

/**
 * Perdant confronté au gagnant : celui de l'occurrence (après le remplacement du dimanche dans l'octave
 * de Noël) ; s'il a été ôté par un retrait, le candidat du calendrier d'avant les retraits.
 */
function readLoser(computed: ComputedDay): OccurrenceSide {
  const { losing, winner } = computed.day.occurrence;
  if (losing.file !== null || !hasRemoval(computed)) return losing;
  const { candidates } = computed.day;
  const candidate = winner.origin === 'temporal' ? candidates.sanctoral : candidates.temporal;
  return createOccurrenceSide(candidate.file, candidate.office);
}

/** Numéros du gagnant et du perdant d'un jour calculé, et le perdant confronté. */
function describeSlots(computed: ComputedDay, date: CivilDate) {
  const { origin } = computed.day.occurrence.winner;
  const loserOrigin = origin === 'temporal' ? 'sanctoral' : 'temporal';
  const losing = readLoser(computed);
  const loser = classifyOccurrenceSide(losing, loserOrigin, date);
  return { winner: computed.day.precedenceSlot, loser, losing };
}

/** Écart à l'invariant, s'il y en a un. */
function findViolation(computed: ComputedDay, date: CivilDate): Violation | null {
  const { day } = computed;
  const { winner, loser, losing } = describeSlots(computed, date);
  const describe = (kind: string) => ({
    date: formatCivilDate(date),
    domain: day.domain,
    kind,
    text: `${day.occurrence.winning.file} (${winner}) avant ${losing.file} (${loser}), ${day.occurrence.winner.ruleId}`,
  });
  if (orderOf(winner) > orderOf(loser)) return describe('order');
  if (computeDayOfWeek(date) === 6 && orderOf(winner) > 27 && orderOf(loser) > 27)
    return describe('saturday');
  return null;
}

/** Décision du registre à laquelle un écart est attribué, ou `null` (écart nouveau). */
function attributeViolation(violation: Violation): string | null {
  if (violation.kind === 'saturday' && violation.date.endsWith('-01-12')) return 'saturdayJanuary12Office';
  if (violation.domain !== 'missa' || violation.kind !== 'order') return null;
  // Inversion latente n° 7 : vigile de l'Ascension à la messe (rang 5) à égalité avec une fête de IIe classe.
  if (violation.text.includes('occurrence.ascension-vigil-mass-tie')) return 'ascensionVigilMassRank';
  // `missa/Latin/Tempora/Quad1-2.txt` : 2.1 sans variante de 1960 (ADR 0008, section 5.5).
  if (/ avant Tempora\/Quad1-2 \(22\)/.test(violation.text)) return 'massPrecedenceRanks';
  return null;
}

/** Numéro de classe lu dans le libellé de DO (dernier « … classis »), ou `null`. */
function readLabelClass(label: string): number | null {
  const match = /(?:^|\s)(I|II|III|IV)\. classis$/u.exec(label);
  return match === null ? null : ['I', 'II', 'III', 'IV'].indexOf(match[1]!) + 1;
}

/** Calcule les jours des années types et rassemble les écarts. */
function measureYearTypes(years: readonly number[]) {
  const violations: Violation[] = [];
  const classMismatches: string[] = [];
  const pairsOfFerias: string[] = [];
  let removedLosers = 0;
  for (const year of years) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      for (const domain of ['horas', 'missa'] as const) {
        const settings = { policy: 'divinum-officium', overrides: {} } as const;
        const recorder = createExplanationRecorder();
        const day = computeDayInDomain(date, domain, data, { settings, recorder });
        const computed = { day, steps: listRecordedSteps(recorder) };
        const slots = describeSlots(computed, date);
        if (slots.losing !== day.occurrence.losing && slots.loser !== null) removedLosers += 1;
        const violation = findViolation(computed, date);
        if (violation !== null) violations.push(violation);
        const { label, classNumber } = day.liturgicalClass;
        if (readLabelClass(label) !== classNumber) classMismatches.push(`${formatCivilDate(date)} ${label}`);
        if (slots.winner === 28 && slots.loser === 28) {
          pairsOfFerias.push(`${day.occurrence.winner.origin} ${day.occurrence.state.sanctoral.file}`);
        }
      }
    }
  }
  return { violations, classMismatches, pairsOfFerias, removedLosers };
}

const YEAR_TYPES = listYearTypes();
const measured = measureYearTypes([...YEAR_TYPES.values()].sort((left, right) => left - right));

describe('invariant du tableau n. 91 (rattachement supposé), années types de 1583 à 4099', () => {
  test('69 types d’année : Pâques le 24 avril n’arrive jamais une année bissextile', () => {
    expect(YEAR_TYPES.size).toBe(69);
    expect(YEAR_TYPES.has('4-24-bissextile')).toBe(false);
  });

  test('les perdants ôtés par un retrait sont confrontés, d’après leur candidat du calendrier', () => {
    expect(measured.removedLosers).toBeGreaterThan(0);
  });

  test('chaque écart est attribué à une décision du registre', () => {
    const unattributed = measured.violations.filter((violation) => attributeViolation(violation) === null);
    expect(unattributed).toEqual([]);
  });

  test('écarts attendus : samedis 12 janvier, Quad1-2 à la messe, vigile de l’Ascension à la messe', () => {
    const byDecision = new Map<string, string[]>();
    for (const violation of measured.violations) {
      const id = attributeViolation(violation) ?? 'aucune';
      byDecision.set(id, [...(byDecision.get(id) ?? []), `${violation.date} ${violation.domain}`]);
    }
    // Samedis 12 janvier (13 janvier un dimanche) des années types, office et messe.
    const saturdays = byDecision.get('saturdayJanuary12Office') ?? [];
    expect(saturdays.length).toBeGreaterThan(0);
    for (const item of saturdays) expect(item).toMatch(/-01-12 (?:horas|missa)$/u);
    expect(byDecision.get('massPrecedenceRanks')).toContain('2049-03-09 missa');
    expect(byDecision.get('ascensionVigilMassRank')).toEqual([
      '2067-05-11 missa',
      '2079-05-31 missa',
      '2140-05-11 missa',
      '2152-05-31 missa',
    ]);
    // Aucun écart à l'office hors des samedis 12 janvier : les inversions latentes n° 1 à 5 n'arrivent pas.
    const office = measured.violations.filter((violation) => violation.domain === 'horas');
    expect(office.every((violation) => violation.date.endsWith('-01-12'))).toBe(true);
  });

  test('paires IVe × IVe (n° 28 contre n° 28) : seulement les féries du 7 au 12 janvier, gagnantes', () => {
    expect(measured.pairsOfFerias.length).toBeGreaterThan(0);
    for (const pair of measured.pairsOfFerias)
      expect(pair).toMatch(/^sanctoral Sancti\/01-(?:0[7-9]|1[0-2])$/u);
  });

  test('le numéro de classe est celui du libellé de DO', () => {
    expect(measured.classMismatches).toEqual([]);
  });
});
