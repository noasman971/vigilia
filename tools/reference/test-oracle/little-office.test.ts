// Petit Office de la Sainte Vierge (lot L16) : ce que Divinum Officium lit du jour sous `$votive = 'C12'`, lu dans son code
// (`horascommon.pl` l. 1879-1960, `specmatins.pl`, `specials.pl`, `orationes.pl`), puis vérifié dans ses réponses. Des noms
// de fichiers, des numéros de psaumes et des étiquettes, aucun texte liturgique. Ce n'est pas une validation des rubriques.
import { beforeAll, describe, expect, test } from 'vitest';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { ORACLE_HOUR_NAMES, type OracleHour, type OracleHourName } from '../src/liturgy/hours-line.ts';
import { useHoursOracle, type HoursRequest } from './support/hours-process.ts';

const runHours = useHoursOracle();

/** Plages calculées ; les bornes de la fenêtre de Noël et des temps y sont. */
const RANGES: readonly (readonly [from: string, to: string])[] = [
  ['2028-02-02', '2028-02-03'],
  ['2028-02-29', '2028-02-29'],
  ['2028-12-22', '2028-12-25'],
  ['2035-01-20', '2035-01-21'],
  ['2035-03-24', '2035-03-25'],
  ['2035-04-01', '2035-04-02'],
  ['2035-04-30', '2035-04-30'],
  ['2038-03-24', '2038-03-25'],
  ['2038-04-25', '2038-04-25'],
];

/** Même journée, seule ou après d'autres, et avec un raccourci faux. */
const DAY = '2028-12-24';
const REQUESTS = {
  alone: { from: DAY },
  complineOnly: { from: DAY, hours: ['Completorium'] },
  staleCache: { from: DAY, skipReset: 'setupstring-cache' },
} satisfies Record<string, HoursRequest>;

const found = new Map<string, OracleHour>();
const isolated = new Map<string, OracleHour[]>();
beforeAll(async () => {
  const ranges = RANGES.map(([from, to]) => async () => {
    for (const hour of await runHours({ from, to, votive: 'C12' }))
      found.set(`${hour.date} ${hour.hour}`, hour);
  });
  const alone = Object.entries(REQUESTS).map(([name, request]) => async () => {
    isolated.set(name, await runHours({ ...request, votive: 'C12' }));
  });
  await runWithLimit([...ranges, ...alone], 4, (run) => run());
  expect(isolated.size).toBe(Object.keys(REQUESTS).length);
});

const find = (date: string, hour: OracleHourName): OracleHour => found.get(`${date} ${hour}`)!;
/** Formulaire d'une heure : `C12`, `C12A` (Avent, Annonciation), `C12N` (Noël) ou `C12Q` (Septuagésime, Carême). */
const findForm = (date: string, hour: OracleHourName): string =>
  find(date, hour).state.winner.replace(/^Commune\/|\.txt$/gu, '');
const findSection = (hour: OracleHour, label: string) =>
  hour.sections.find((section) => section.label === label)!;

describe('formulaire', () => {
  test.each<[date: string, hour: OracleHourName, form: string, reason: string]>([
    ['2028-02-02', 'Vespera', 'C12N', '2 février, tout le jour : Noël'],
    ['2028-02-03', 'Matutinum', 'C12', 'le lendemain : commun'],
    ['2028-02-29', 'Laudes', 'C12Q', 'jour bissextile, avant le Carême'],
    ['2028-12-24', 'Nona', 'C12A', 'veille de Noël, avant les Vêpres : Avent'],
    ['2028-12-24', 'Vespera', 'C12N', 'veille de Noël, dès les Vêpres : Noël'],
    ['2035-01-21', 'Laudes', 'C12N', 'Septuagésime en janvier : la date l’emporte'],
    ['2035-03-24', 'Nona', 'C12Q', 'Samedi saint'],
    ['2035-03-25', 'Laudes', 'C12', 'Pâques un 25 mars : commun'],
    [
      '2035-04-01',
      'Vespera',
      'C12',
      'dimanche in albis : ses secondes Vêpres passent avant l’Annonciation du lendemain',
    ],
    ['2035-04-02', 'Laudes', 'C12A', 'Annonciation transférée, au temps pascal'],
    ['2038-03-24', 'Nona', 'C12Q', 'veille de l’Annonciation, avant les Vêpres'],
    ['2038-03-24', 'Vespera', 'C12A', 'premières Vêpres de l’Annonciation'],
    ['2038-04-25', 'Laudes', 'C12', 'Pâques le 25 avril'],
  ])('%s, %s : %s (%s)', (date, hour, form) => {
    expect(findForm(date, hour)).toBe(form);
  });

  test('Pâques : le 25 mars 2035 et le 25 avril 2038', () => {
    for (const date of ['2035-03-25', '2038-04-25']) {
      expect(find(date, 'Laudes').state).toMatchObject({ week: 'Pasc0', dayOfWeek: 0 });
    }
  });
});

describe('ce que l’office du jour change encore', () => {
  const listPsalms = (date: string): readonly string[] =>
    find(date, 'Matutinum').content.nocturns.flatMap(
      ({ psalmody }) => psalmody?.match(/^&psalm\(\d+\)$/gmu) ?? [],
    );

  test('un seul nocturne, selon la férie : trois suites de psaumes', () => {
    expect(find('2038-03-25', 'Matutinum').content.nocturns).toHaveLength(1);
    expect(listPsalms('2038-03-25')).toEqual(['&psalm(8)', '&psalm(18)', '&psalm(23)']);
    expect(listPsalms('2028-02-29')).toEqual(['&psalm(44)', '&psalm(45)', '&psalm(86)']);
    expect(listPsalms('2028-02-02')).toEqual(['&psalm(95)', '&psalm(96)', '&psalm(97)']);
  });

  test.each([
    ['2028-02-03', true, 'commun'],
    ['2028-02-29', false, 'Septuagésime et Carême'],
    ['2028-12-22', false, 'Avent'],
    ['2028-12-25', true, 'Noël'],
    ['2035-01-20', true, 'Noël, avant la Septuagésime'],
    ['2035-01-21', false, 'Noël, dès la Septuagésime'],
    ['2035-04-02', true, 'Annonciation : le commun du jour est celui de la Vierge'],
    ['2038-03-25', true, 'Annonciation en Carême, de même'],
  ])('Te Deum après la troisième leçon, %s : %s (%s)', (date, hasTeDeum) => {
    const lessons = find(date, 'Matutinum').content.lessons;
    expect(lessons.map((lesson) => lesson.hasTeDeum)).toEqual([false, false, hasTeDeum]);
    expect(lessons[2]!.responsory === null).toBe(hasTeDeum);
  });

  test('Vêpres de Noël : l’oraison du 24 (premières Vêpres) n’est pas celle du 25 (secondes)', () => {
    const [eve, day] = [find('2028-12-24', 'Vespera'), find('2028-12-25', 'Vespera')];
    expect([eve.state.side, day.state.side]).toEqual([1, 3]);
    expect(eve.content.collect).toBe(find('2028-12-25', 'Laudes').content.collect);
    expect(day.content.collect).not.toBe(eve.content.collect);
  });

  test('litanies après les Laudes : le lundi des Rogations en avril, pas les autres jours', () => {
    const findConclusion = (date: string) => findSection(find(date, 'Laudes'), 'Conclusio').script;
    expect(find('2035-04-30', 'Laudes').state).toMatchObject({ week: 'Pasc5', dayOfWeek: 1 });
    expect(findConclusion('2035-04-30')).not.toBe(findConclusion('2035-04-02'));
    expect(findConclusion('2038-04-25')).toBe(findConclusion('2035-04-02'));
  });
});

describe('ce qui n’est jamais dit', () => {
  test('ni prières, ni mémoires ; cinq heures écrites en entier dans le fichier', () => {
    const special: OracleHourName[] = ['Prima', 'Tertia', 'Sexta', 'Nona', 'Completorium'];
    for (const [name, { hour, content, commemorations, isSpecial }] of found) {
      expect(content.preces, name).toEqual([]);
      expect(isSpecial, name).toBe(special.includes(hour));
      expect(commemorations, name).toEqual(isSpecial ? null : []);
    }
  });
});

describe('étiquette sans ligne vide avant elle (Commune/C12A et C12N)', () => {
  test.each(['Prima', 'Tertia', 'Sexta', 'Nona'] as const)(
    '%s : l’oraison a son texte et ses appels',
    (name) => {
      for (const date of ['2028-12-22', '2028-12-25']) {
        const collect = findSection(find(date, name), 'Oratio');
        expect(collect.display).toMatch(/^<<Oratio>>/u);
        expect(collect.calls.length).toBeGreaterThan(0);
        expect(findSection(find(date, name), 'Capitulum').display).not.toContain('<<Oratio>>');
      }
    },
  );
});

describe('état neuf pour chaque heure (24 décembre 2028, où le formulaire change dans la journée)', () => {
  const listChangedHours = (name: keyof typeof REQUESTS): string[] =>
    isolated
      .get(name)!
      .filter((hour) => JSON.stringify(hour) !== JSON.stringify(find(DAY, hour.hour)))
      .map(({ hour }) => hour);

  test('le jour calculé seul, ou les Complies seules : comme après d’autres jours', () => {
    expect(isolated.get('alone')!.map(({ hour }) => hour)).toEqual([...ORACLE_HOUR_NAMES]);
    expect(listChangedHours('alone')).toEqual([]);
    expect(isolated.get('complineOnly')).toHaveLength(1);
    expect(listChangedHours('complineOnly')).toEqual([]);
  });

  test('cache de setupstring non vidé : les Complies changent', () => {
    expect(listChangedHours('staleCache')).toEqual(['Completorium']);
  });
});
