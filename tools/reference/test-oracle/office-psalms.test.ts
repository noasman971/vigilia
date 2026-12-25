// Psaumes et prières de l'office, un mois entier face à Divinum Officium (npm run test:oracle ; phase 5, lot L5).
// Du 24 janvier au 23 février 2026 : temps après l'Épiphanie, veille de la Septuagésime (31 janvier), Chandeleur,
// Cendres, premier dimanche de Carême. Et les jours qui changent la fin des psaumes : triduum, Pâques, 2 novembre,
// Trinité (symbole), Épiphanie (psaume 94 à Matines).
//
// Pour chaque section d'une heure, trois égalités : ce que rend `psalm` de DO, ce que rend chaque appel « $ » ou
// « & », et tout ce que DO affiche. Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import type { OracleHour, OracleHourName } from '../src/liturgy/hours-line.ts';
import type { OfficeBase } from '../src/liturgy/hours-oracle-office.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { useHoursOracle, type HoursRequest } from './support/hours-process.ts';
import { compareCalls, compareSection, type CallComparison } from './support/psalm-comparison.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

/** Le mois, en quatre parts lancées ensemble ; puis les jours à part. */
const REQUESTS: readonly HoursRequest[] = [
  { from: '2026-01-24', to: '2026-01-31' },
  { from: '2026-02-01', to: '2026-02-08' },
  { from: '2026-02-09', to: '2026-02-16' },
  { from: '2026-02-17', to: '2026-02-23' },
  { from: '2026-04-01', to: '2026-04-06' },
  { from: '2026-11-02' },
  { from: '2026-05-31', hours: ['Prima'] },
  { from: '2026-01-06', hours: ['Matutinum'] },
];

let database: OpenedContentDatabase | undefined;
let base: OfficeBase;
const hours: OracleHour[] = [];

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  await runWithLimit(REQUESTS, 2, async (request) => {
    hours.push(...(await runHours(request)));
  });
});
afterAll(() => database?.close());

const describeHour = ({ date, hour }: OracleHour) => `${date} ${hour}`;

/** Appels de toutes les heures, avec leur heure. */
const listCalls = (): (CallComparison & { readonly where: string })[] =>
  hours.flatMap((hour) =>
    hour.sections.flatMap((section) =>
      compareCalls(hour, section, base).map((call) => ({ ...call, where: describeHour(hour) })),
    ),
  );

const listDifferences = (calls: ReturnType<typeof listCalls>) =>
  calls
    .filter(({ reference, engine }) => reference !== engine)
    .map(({ where, token }) => `${where} ${token}`);

function findHour(date: string, name: OracleHourName): OracleHour {
  const found = hours.find((hour) => hour.date === date && hour.hour === name);
  if (found === undefined) throw new Error(`Heure non demandée : ${date} ${name}.`);
  return found;
}

describe('psaumes et prières égaux à Divinum Officium', () => {
  test('chaque psaume : titre, versets, reprise de l’antienne, Gloria Patri', () => {
    const psalms = listCalls().filter(({ isPsalm }) => isPsalm);
    expect(listDifferences(psalms)).toEqual([]);
    // 31 jours, plus de 30 psaumes par jour. La marque se trouve, et elle ne se trouve pas partout.
    expect(psalms.length).toBeGreaterThan(1000);
    const resumed = psalms.filter(({ resumesAntiphon }) => resumesAntiphon);
    expect(resumed.length).toBeGreaterThan(50);
    expect(resumed.length).toBeLessThan(psalms.length / 4);
    for (const { reference, resumesAntiphon } of psalms) {
      expect(reference.includes('/:‡:/')).toBe(resumesAntiphon);
    }
  });

  test('chaque prière « $ » et « & »', () => {
    const prayers = listCalls().filter(({ isPsalm }) => !isPsalm);
    expect(listDifferences(prayers)).toEqual([]);
    expect(prayers.length).toBeGreaterThan(3000);
  });

  test('chaque section entière, telle que Divinum Officium l’affiche', () => {
    let count = 0;
    const differences: string[] = [];
    for (const hour of hours) {
      for (const section of hour.sections) {
        const compared = compareSection(hour, section, base);
        if (compared === null) continue;
        count++;
        if (compared.reference !== compared.engine)
          differences.push(`${describeHour(hour)} ${section.label}`);
      }
    }
    expect(differences).toEqual([]);
    expect(count).toBeGreaterThan(1500);
  });
});

describe('jours que la règle change : la comparaison les voit', () => {
  /** Section des psaumes, telle que DO l'affiche. */
  const displayOf = (date: string, name: OracleHourName) =>
    findHour(date, name)
      .sections.map(({ display }) => display ?? '')
      .join('\n');
  const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

  test('31 janvier 2026 : « Laus tibi » à Complies seulement', () => {
    const readAlleluia = (name: OracleHourName) =>
      findHour('2026-01-31', name)
        .sections.flatMap(({ calls }) => calls)
        .find(({ call }) => call === '&Alleluia')?.text;
    expect(readAlleluia('Vespera')).toMatch(/^v\. Allelúja/u);
    expect(readAlleluia('Completorium')).toMatch(/^v\. Laus tibi/u);
  });

  test('triduum : cinq psaumes et le cantique de Laudes sans Gloria Patri', () => {
    const lauds = displayOf('2026-04-02', 'Laudes');
    expect(count(lauds, /Gloria omittitur/gu)).toBeGreaterThanOrEqual(5);
    expect(count(lauds, /Glória Patri/gu)).toBe(0);
  });

  test('2 novembre : Réquiem à la fin des psaumes', () => {
    expect(count(displayOf('2026-11-02', 'Laudes'), /Réquiem ætérnam/gu)).toBeGreaterThanOrEqual(5);
  });
});
