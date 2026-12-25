// Laudes et Vêpres face à Divinum Officium (DO) (npm run test:oracle ; phase 5, lot L10) : psaumes et antiennes, capitule,
// hymne, verset, cantique évangélique et son antienne, preces. Puis l'heure entière, l'oraison et les litanies prises
// dans l'oracle (lot L11).
//
// Les jours où une règle change quelque chose : ceux que l'ADR 0010 nomme (2 et 10 octobre, 16 et 21 décembre 2026,
// 16 août 2027), Cendres, Semaine sainte et octave de Pâques, vendredi d'avant la Pentecôte, Trinité, fidèles défunts,
// fin de l'Avent et Noël ; hors de 2020-2050, S. Joseph artisan le jour de l'Ascension (2008) et une Septuagésime le
// 18 janvier (2285). L'office de l'heure est pris dans la sortie de DO.
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici : des numéros de psaumes, des comparaisons
// entre deux jours.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { HOUR_PROVIDERS, type HourProviders } from '@vigilia/liturgy-engine';
import { createOracleHourContext, type OfficeBase } from '../src/liturgy/hours-oracle-office.ts';
import type { OracleHour } from '../src/liturgy/hours-line.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { compareHourScript, compareHourText } from '../src/liturgy/whole-hours.ts';
import { useHoursOracle } from './support/hours-process.ts';
import {
  compareLaudsVespers,
  type LaudsVespersComparison,
  type LaudsVespersHour,
  type LaudsVespersPart,
} from './support/lauds-vespers-comparison.ts';
import { createOracleProviders } from './support/oracle-providers.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

/** Périodes, dates comprises. */
const PERIODS: readonly (readonly [from: string, to: string])[] = [
  ['2008-05-01', '2008-05-03'],
  ['2026-02-02', '2026-02-02'],
  ['2026-02-18', '2026-02-18'],
  ['2026-04-01', '2026-04-12'],
  ['2026-04-24', '2026-04-24'],
  ['2026-05-14', '2026-05-15'],
  ['2026-05-22', '2026-05-23'],
  ['2026-05-30', '2026-05-31'],
  ['2026-10-02', '2026-10-02'],
  ['2026-10-10', '2026-10-11'],
  ['2026-11-01', '2026-11-02'],
  ['2026-12-16', '2026-12-26'],
  ['2027-08-16', '2027-08-16'],
  ['2095-02-25', '2095-02-25'],
  ['2285-01-18', '2285-01-19'],
];
const DAY_COUNT = 44;

/**
 * Seul écart connu : DO reprend ce soir-là l'antienne du *Magníficat* d'une férie empêchée avant le Carême
 * (`getseant`). Pas porté : question au propriétaire (ADR 0010, section 10, point 16) ; aucun jour de 2020-2050.
 */
const KNOWN_DIFFERENCE = '2095-02-25 Vespera';

/** Une heure entière : ses étiquettes et son texte, pour DO puis pour le moteur. */
type WholeHour = { readonly id: string; readonly reference: string; readonly engine: string };

let database: OpenedContentDatabase | undefined;
const comparisons: LaudsVespersComparison[] = [];
const wholeHours: WholeHour[] = [];

/** Fournisseurs du moteur, sauf l'oraison et les litanies, prises dans l'oracle. */
function createProviders(oracle: OracleHour): HourProviders {
  const hour = oracle.hour === 'Laudes' ? 'lauds' : 'vespers';
  const lines = createOracleProviders(oracle)[hour]!;
  return { [hour]: { ...HOUR_PROVIDERS[hour], Oratio: lines.Oratio!, Litaniæ: lines['Litaniæ']! } };
}

function compareWhole(oracle: OracleHour, base: OfficeBase): WholeHour {
  const providers = createProviders(oracle);
  const { labels } = compareHourScript(oracle, createOracleHourContext(oracle, base), providers);
  const text = compareHourText(oracle, createOracleHourContext(oracle, base), providers);
  return {
    id: `${oracle.date} ${oracle.hour}`,
    reference: [...labels.reference, text.reference].join('\n'),
    engine: [...labels.engine, text.engine].join('\n'),
  };
}

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  await runWithLimit(PERIODS, 2, async ([from, to]) => {
    for (const hour of await runHours({ from, to, hours: ['Laudes', 'Vespera'] })) {
      comparisons.push(...compareLaudsVespers(hour, base));
      wholeHours.push(compareWhole(hour, base));
    }
  });
});
afterAll(() => database?.close());

/** Texte du moteur, égal à celui de DO hors de l'écart connu : le premier test le prouve. */
function findText(date: string, hour: LaudsVespersHour, part: LaudsVespersPart): string | null {
  const found = comparisons.find((unit) => unit.date === date && unit.hour === hour && unit.part === part);
  if (found === undefined) throw new Error(`Heure non demandée : ${date} ${hour}.`);
  return found.engine;
}

/** Numéros des psaumes d'une heure, dans l'ordre. */
const listPsalms = (date: string, hour: LaudsVespersHour) =>
  [...(findText(date, hour, 'psalmody') ?? '').matchAll(/&psalm\(-?(\d+)/gu)].map(([, number]) =>
    Number(number),
  );

/** Antiennes d'une heure, celles d'avant et d'après les psaumes. */
const countAntiphons = (date: string, hour: LaudsVespersHour) =>
  (findText(date, hour, 'psalmody') ?? '').split('\n').filter((line) => line.startsWith('Ant. ')).length;

/** Jours où une partie a un statut, à une heure. */
const listDates = (hour: LaudsVespersHour, part: LaudsVespersPart, isEmpty: boolean) =>
  comparisons
    .filter((unit) => unit.hour === hour && unit.part === part && (unit.status === 'empty') === isEmpty)
    .map(({ date }) => date)
    .sort();

describe('Laudes et Vêpres égales à Divinum Officium', () => {
  test('un seul écart, connu', () => {
    const different = comparisons.filter(({ status }) => status === 'different');
    expect(different.map(({ date, hour, part }) => `${date} ${hour}.${part}`)).toEqual([
      `${KNOWN_DIFFERENCE}.canticle`,
    ]);
    expect(wholeHours).toHaveLength(2 * DAY_COUNT);
  });

  test('heure entière : étiquettes et texte affiché', () => {
    const different = wholeHours.filter(({ reference, engine }) => reference !== engine);
    expect(different.map(({ id }) => id)).toEqual([KNOWN_DIFFERENCE]);
    expect(wholeHours.filter(({ engine }) => engine === '')).toEqual([]);
  });

  test('lignes vides : entre les psaumes, et après le verset du temps pascal', () => {
    const parts = comparisons.filter(({ status }) => status === 'blank-lines').map(({ part }) => part);
    expect(new Set(parts)).toEqual(new Set(['psalmody', 'versicle']));
  });

  test('parties vides des deux côtés : les jours qui ne les disent pas, et eux seuls', () => {
    const triduum = ['2026-04-02', '2026-04-03', '2026-04-04'];
    const octave = ['2026-04-05', '2026-04-06', '2026-04-07', '2026-04-08', '2026-04-09', '2026-04-10'];
    const allSouls = '2026-11-02';
    const lauds = [...triduum, ...octave, '2026-04-11', allSouls];
    // Le samedi de Pâques, Vêpres sont déjà du dimanche.
    const vespers = [...triduum, ...octave, allSouls];
    for (const part of ['chapter', 'hymn', 'versicle'] as const) {
      expect(listDates('Laudes', part, true), part).toEqual(lauds);
      expect(listDates('Vespera', part, true), part).toEqual(vespers);
    }
    // Un verset, ou l'antienne de Pâques, à la place du capitule ; rien aux Vêpres du triduum.
    expect(listDates('Laudes', 'versicleInPlaceOfChapter', false)).toEqual(lauds);
    expect(listDates('Vespera', 'versicleInPlaceOfChapter', false)).toEqual([...octave, allSouls]);
    for (const hour of ['Laudes', 'Vespera'] as const) {
      expect(listDates(hour, 'psalmody', true), hour).toEqual([]);
      expect(listDates(hour, 'canticle', true), hour).toEqual([]);
    }
  });

  test('preces : Cendres, mercredi saint, Quatre-Temps, mercredis et vendredis de l’Avent (n. 260)', () => {
    const weekdays = ['2026-02-18', '2026-04-01', '2026-12-16', '2026-12-18', '2026-12-23'];
    // Le samedi des Quatre-Temps, à Laudes seulement : Vêpres sont du dimanche.
    expect(listDates('Laudes', 'preces', false)).toEqual([...weekdays, '2026-12-19'].sort());
    expect(listDates('Vespera', 'preces', false)).toEqual(weekdays);
  });
});

describe('jours que la règle change : la comparaison les voit', () => {
  test('cinquième psaume des Vêpres : 137, 116, 138, 147, 131', () => {
    const readFifth = (date: string) => listPsalms(date, 'Vespera').at(-1);
    expect(['2026-10-02', '2027-08-16', '2026-12-21', '2026-02-02', '2026-12-25'].map(readFifth)).toEqual([
      137, 116, 138, 147, 131,
    ]);
    // Trinité : 116 aux premières Vêpres, 113 aux secondes.
    expect(['2026-05-30', '2026-05-31'].map(readFifth)).toEqual([116, 113]);
  });

  test('Laudes : second schéma aux Cendres, psaumes du dimanche aux fêtes de Iʳᵉ et de IIᵉ classe', () => {
    expect(listPsalms('2026-02-18', 'Laudes')).toEqual([50, 64, 100, 223, 145]);
    for (const date of ['2026-10-02', '2026-12-21', '2027-08-16', '2026-12-25']) {
      expect(listPsalms(date, 'Laudes'), date).toEqual([92, 99, 62, 210, 148]);
    }
    // IIIᵉ classe, un samedi : psaumes de la férie.
    expect(listPsalms('2026-10-10', 'Laudes')).toEqual([149, 91, 63, 216, 150]);
  });

  test('samedi 10 octobre 2026 : Vêpres du dimanche, psaumes du samedi, capitule à elles', () => {
    expect(listPsalms('2026-10-10', 'Vespera')).toEqual([143, 143, 144, 144, 144]);
    const readChapter = (date: string) => findText(date, 'Vespera', 'chapter');
    expect(readChapter('2026-10-10')).not.toBe(readChapter('2026-10-11'));
    // Trinité : un capitule propre, le même à toutes ses heures.
    expect(readChapter('2026-05-30')).toBe(readChapter('2026-05-31'));
  });

  test('temps pascal : une antienne pour tous les psaumes, sauf les offices qui ont les leurs', () => {
    for (const date of ['2026-04-12', '2026-04-24', '2026-05-22']) {
      expect(countAntiphons(date, 'Laudes'), date).toBe(2);
      expect(countAntiphons(date, 'Vespera'), date).toBe(2);
    }
    expect(countAntiphons('2026-04-05', 'Laudes')).toBe(10);
    expect(countAntiphons('2026-05-14', 'Vespera')).toBe(10);
  });

  test('Magníficat du 17 au 23 décembre : une antienne par jour ; S. Thomas garde la sienne', () => {
    const days = [17, 18, 19, 20, 22, 23].map((day) => `2026-12-${day}`);
    expect(new Set(days.map((date) => findText(date, 'Vespera', 'canticle'))).size).toBe(days.length);
    const readAntiphon = (hour: LaudsVespersHour) => findText('2026-12-21', hour, 'canticle')?.split('\n')[0];
    expect(readAntiphon('Vespera')).toBe(readAntiphon('Laudes'));
  });

  test('vendredi d’avant la Pentecôte : Magníficat de l’Ascension, comme DO', () => {
    expect(findText('2026-05-22', 'Vespera', 'canticle')).toBe(findText('2026-05-14', 'Vespera', 'canticle'));
  });
});
