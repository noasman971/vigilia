// Dates limites des heures (`critique-completude.md`, section 9, phase 5) : ce que Divinum Officium décide, relevé
// le 24 décembre 2026 et gardé ici. Des noms de fichiers, des numéros de psaumes et des nombres, aucun texte
// liturgique. Ce sont ses réponses, pas une validation des rubriques.
import { beforeAll, describe, expect, test } from 'vitest';
import type { OracleHour, OracleHourName } from '../src/liturgy/hours-line.ts';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { useHoursOracle, type HoursRequest } from './support/hours-process.ts';

const runHours = useHoursOracle();

const REQUESTS: readonly HoursRequest[] = [
  { from: '2021-05-02', hours: ['Matutinum'] },
  { from: '2023-12-23', hours: ['Laudes', 'Vespera'] },
  { from: '2025-11-03' },
  { from: '2026-01-10', hours: ['Matutinum'] },
  { from: '2026-01-21', hours: ['Matutinum'] },
  { from: '2026-04-02', to: '2026-04-05' },
  { from: '2026-04-25', hours: ['Laudes', 'Vespera'] },
  { from: '2026-05-14', hours: ['Matutinum'] },
  { from: '2026-10-10', hours: ['Laudes', 'Vespera', 'Completorium'] },
  { from: '2026-11-02' },
  { from: '2026-12-25', hours: ['Matutinum'] },
  { from: '2026-12-26', hours: ['Laudes', 'Vespera', 'Completorium'] },
  { from: '2026-12-31', hours: ['Laudes', 'Vespera'] },
  { from: '2027-02-02', hours: ['Vespera', 'Completorium'] },
  { from: '2027-02-22', hours: ['Laudes', 'Vespera'] },
  { from: '2028-02-28', to: '2028-02-29', hours: ['Prima'] },
  { from: '2030-01-12', hours: ['Matutinum'] },
  { from: '2035-04-30', hours: ['Laudes'] },
  { from: '2038-06-24', hours: ['Vespera'] },
  { from: '2038-07-01', hours: ['Vespera'] },
  { from: '2042-02-02', hours: ['Prima'] },
];

const found = new Map<string, OracleHour>();
beforeAll(async () => {
  let runCount = 0;
  await runWithLimit(REQUESTS, 4, async (request) => {
    for (const hour of await runHours(request)) found.set(`${hour.date} ${hour.hour}`, hour);
    runCount++;
  });
  expect(runCount).toBe(REQUESTS.length);
});

function find(date: string, hour: OracleHourName): OracleHour {
  const result = found.get(`${date} ${hour}`);
  if (result === undefined) throw new Error(`Heure non demandée : ${date} ${hour}.`);
  return result;
}

/** Numéros des psaumes d'une psalmodie, versets ôtés. */
function listPsalms(psalmody: string | null): number[] {
  return [...(psalmody ?? '').matchAll(/&psalm\(\s*-?\s*(\d+)/gu)].map((match) => Number(match[1]));
}

function describeCommemorations({ commemorations }: OracleHour): string[] {
  return (commemorations ?? []).map(({ key, source }) => `${key} ${source}`);
}

/** Nom de l'antienne finale, d'après la marque de son enregistrement (« {:S-SalveRegina:} »). */
function findFinalAntiphon(date: string): string | undefined {
  return /^\{:S-(\w+):\}/u.exec(find(date, 'Completorium').content.finalAntiphon ?? '')?.[1];
}

describe('Vêpres : à qui elles sont', () => {
  // [date, gagnant, côté, semaine]
  test.each([
    ['2023-12-23', 'Tempora/Adv4-0.txt', 1, 'Adv4'],
    ['2026-04-04', 'Tempora/Quad6-6r.txt', 3, 'Quad6'],
    ['2026-10-10', 'Tempora/Pent20-0.txt', 1, 'Pent20'],
    ['2026-12-31', 'Sancti/01-01.txt', 1, 'Nat32'],
    ['2038-06-24', 'Tempora/Pent01-4.txt', 3, 'Pent01'],
    ['2038-07-01', 'Tempora/Pent02-5.txt', 1, 'Pent02'],
  ] as const)('%s : %s, côté %i', (date, winner, side, week) => {
    expect(find(date, 'Vespera').state).toMatchObject({ winner, side, week });
  });

  test('samedi 10 octobre 2026 : psaumes du samedi, jour civil inchangé', () => {
    const vespers = find('2026-10-10', 'Vespera');
    expect(vespers.state.dayOfWeek).toBe(6);
    expect(listPsalms(vespers.content.psalmody)).toEqual([143, 143, 144, 144, 144]);
    expect(find('2026-10-10', 'Laudes').state.week).toBe('Pent19');
  });

  test('Samedi saint : IIes Vêpres dites, sans section « Special »', () => {
    const vespers = find('2026-04-04', 'Vespera');
    expect(vespers.isSpecial).toBe(false);
    expect(listPsalms(vespers.content.psalmody)).toEqual([115, 119, 139, 140, 141]);
  });

  test('24 juin 2038 : S. Jean-Baptiste concourt, sans mémoire', () => {
    const vespers = find('2038-06-24', 'Vespera');
    expect(vespers.state).toMatchObject({ concurrent: 'Sancti/06-24.txt', concurrentSide: 1 });
    expect(vespers.commemorations).toEqual([]);
  });
});

describe('mémoires et conclusions', () => {
  test('26 décembre 2026 : l’octave à Laudes, le dimanche qui suit à Vêpres', () => {
    expect(describeCommemorations(find('2026-12-26', 'Laudes'))).toEqual([
      '5001 getcommemoratio:Tempora/Nat26.txt',
    ]);
    expect(describeCommemorations(find('2026-12-26', 'Vespera'))).toEqual([
      '1000 getcommemoratio:Tempora/Nat1-0.txt',
    ]);
  });

  test('31 décembre 2026 : S. Silvestre à Laudes', () => {
    expect(describeCommemorations(find('2026-12-31', 'Laudes'))).toEqual([
      '7101 getcommemoratio:Sancti/12-31r.txt',
    ]);
  });

  test.each(['Laudes', 'Vespera'] as const)(
    '22 février 2027, %s : la férie, et une conclusion commune',
    (name) => {
      const hour = find('2027-02-22', name);
      expect(describeCommemorations(hour)).toEqual(['6101 getcommemoratio:Tempora/Quad2-1.txt']);
      expect(hour.content.commonConclusion).not.toBeNull();
    },
  );

  test('Jeudi saint : l’oraison de Laudes n’est pas celle de Matines', () => {
    const [matins, lauds] = (['Matutinum', 'Laudes'] as const).map(
      (name) => find('2026-04-02', name).content.collect,
    );
    expect(matins).not.toBeNull();
    expect(lauds).not.toBeNull();
    expect(lauds).not.toBe(matins);
  });
});

describe('Matines', () => {
  // [date, psaumes par nocturne, nombre de leçons, leçons remplacées par le Te Deum]
  test.each([
    ['2026-01-21', [[1, 2, 3, 4, 5, 8, 14, 44, 45]], 3, [3]],
    [
      '2026-04-02',
      [
        [68, 69, 70],
        [71, 72, 73],
        [74, 75, 76],
      ],
      9,
      [],
    ],
    ['2026-04-05', [[1, 2, 3]], 3, [3]],
    [
      '2026-05-14',
      [
        [8, 10, 18],
        [20, 29, 46],
        [96, 98, 102],
      ],
      9,
      [9],
    ],
    [
      '2026-12-25',
      [
        [2, 18, 44],
        [47, 71, 84],
        [88, 95, 97],
      ],
      9,
      [9],
    ],
  ] as const)('%s : nocturnes, leçons, Te Deum', (date, psalms, lessonCount, teDeum) => {
    const { lessons, nocturns } = find(date, 'Matutinum').content;
    expect(nocturns.map(({ psalmody }) => listPsalms(psalmody))).toEqual(psalms);
    expect(lessons.map(({ number }) => number)).toEqual(Array.from({ length: lessonCount }, (_, i) => i + 1));
    expect(lessons.filter(({ hasTeDeum }) => hasTeDeum).map(({ number }) => number)).toEqual(teDeum);
  });

  test('Jeudi saint : ni invitatoire, ni hymne, ni absolutions, ni bénédictions', () => {
    const { absolutions, benedictions, hymn, invitatory } = find('2026-04-02', 'Matutinum').content;
    expect({ absolutions, benedictions, hymn, invitatory }).toEqual({
      absolutions: [],
      benedictions: [],
      hymn: null,
      invitatory: null,
    });
  });

  test('10 janvier 2026 : office de la Sainte Vierge ; 12 janvier 2030 : Écriture du 12', () => {
    expect(find('2026-01-10', 'Matutinum').state.winner).toBe('Commune/C10b.txt');
    expect(find('2030-01-12', 'Matutinum').state.scripture).toBe('Tempora/Nat12.txt');
  });
});

test('2 mai 2021 : Divinum Officium croit l’épître commencée la veille (StJamesRule), et la remonte', () => {
  // Références des leçons, sans leur texte. En 1960, le 1er mai est S. Joseph : l'épître n'a pas été commencée. La
  // reprise des versets 12 à 16 après le verset 24 est sans doute un défaut de Divinum Officium (matines.md, § 8.3).
  const { lessons } = find('2021-05-02', 'Matutinum').content;
  const references = lessons.map(({ lesson }) =>
    [...(lesson ?? '').matchAll(/^!(Jas [\d:-]+)/gmu)].map((m) => m[1]),
  );
  expect(references).toEqual([['Jas 1:17-20'], ['Jas 1:21-24', 'Jas 1:12-16'], []]);
});

describe('heures « Special »', () => {
  const LITTLE_HOURS = ['Prima', 'Tertia', 'Sexta', 'Nona', 'Completorium'];

  test.each([
    ['2025-11-03', LITTLE_HOURS],
    ['2026-11-02', LITTLE_HOURS],
    ['2026-04-02', ['Completorium']],
    ['2026-04-05', []],
  ])('%s : %j', (date, expected) => {
    const special = [...found.values()].filter((hour) => hour.date === date && hour.isSpecial);
    expect(special.map(({ hour }) => hour)).toEqual(expected);
    for (const { content, sections } of special) {
      expect(content.psalmody).toBeNull();
      expect(sections.length).toBeGreaterThan(0);
    }
  });

  test('2 novembre : Prime rend son martyrologe, seule partie notée d’une heure « Special »', () => {
    const { martyrology, ...others } = find('2026-11-02', 'Prima').content;
    expect(martyrology).not.toBeNull();
    expect(
      Object.values(others)
        .flat()
        .filter((value) => value !== null),
    ).toEqual([]);
  });

  test('2 novembre : un verset à la place du capitule à Laudes', () => {
    const { chapter, versicleInPlaceOfChapter } = find('2026-11-02', 'Laudes').content;
    expect(chapter).toBeNull();
    expect(versicleInPlaceOfChapter).not.toBeNull();
  });
});

describe('Prime et Complies', () => {
  test('année bissextile : S. Gabriel le 28 février, et un martyrologe par jour', () => {
    const [first, second] = ['2028-02-28', '2028-02-29'].map((date) => find(date, 'Prima'));
    expect(first!.state.winner).toBe('Sancti/02-27.txt');
    expect(first!.content.martyrology).not.toBeNull();
    expect(second!.content.martyrology).not.toBeNull();
    expect(second!.content.martyrology).not.toBe(first!.content.martyrology);
  });

  test('un 2 février après la Septuagésime : la fête prend son autre fichier', () => {
    expect(find('2042-02-02', 'Prima').state.winner).toBe('Sancti/02-02-quadp.txt');
  });

  test('antienne finale à la Vierge selon le jour', () => {
    const dates = ['2026-04-05', '2026-10-10', '2026-12-26', '2027-02-02'];
    expect(dates.map(findFinalAntiphon)).toEqual([
      'ReginaCaeli',
      'SalveRegina',
      'AlmaRedemptoris',
      'AveRegina',
    ]);
  });
});

describe('parties que Divinum Officium ajoute hors du gabarit', () => {
  // [date, heure, parties rendues]
  const ADDED_PARTS = ['prelude', 'litany', 'ownConclusion'] as const;
  test.each([
    ['2026-04-02', 'Vespera', ['prelude']],
    ['2026-04-03', 'Vespera', ['prelude']],
    ['2026-04-05', 'Matutinum', ['prelude']],
    ['2026-04-05', 'Laudes', ['prelude']],
    ['2026-04-05', 'Vespera', []],
    ['2026-04-25', 'Laudes', ['litany']],
    ['2026-04-25', 'Vespera', []],
    ['2026-11-02', 'Matutinum', ['ownConclusion']],
    ['2026-11-02', 'Laudes', ['ownConclusion']],
    ['2026-11-02', 'Vespera', ['ownConclusion']],
    ['2026-12-26', 'Laudes', []],
    ['2035-04-30', 'Laudes', ['litany']],
  ] as const)('%s, %s : %j', (date, name, expected) => {
    const { content } = find(date, name);
    expect(ADDED_PARTS.filter((part) => content[part] !== null)).toEqual(expected);
  });

  test.each(['2026-04-25', '2035-04-30'])('%s : les litanies closent Laudes, et elles seules', (date) => {
    const { content, sections } = find(date, 'Laudes');
    const litany = sections.at(-1)!;
    expect(litany.label).toBe('Litaniæ');
    expect(litany.script?.split('\n').filter((line) => line !== '')).toEqual(content.litany?.split('\n'));
    expect(litany.calls.map(({ call }) => call)).toContain('&psalm(69)');
    expect(sections.at(-2)!.script).toBe('$Domine exaudi\n&Benedicamus_Domino');
  });

  test('Rogations de 2035, un 30 avril : dans l’Écriture de la Ve semaine', () => {
    const { scripture, winner } = find('2035-04-30', 'Laudes').state;
    expect(winner).toBe('Sancti/04-30.txt');
    expect(scripture).toBe('Tempora/Pasc5-1r.txt');
  });
});
