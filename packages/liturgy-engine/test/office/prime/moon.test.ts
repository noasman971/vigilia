// Lune du martyrologe (docs/office.md, section 9). Les deux tables de ce fichier viennent de Divinum Officium
// (`specials/specprima.pl`) : les lettres imprimées de chaque nombre d'or (l. 754-762) et les lignes de la table des
// jours (l. 704-708). Licence MIT, Copyright (c) 2026 Divinum Officium ; avis complet : THIRD_PARTY_LICENSES.md.
import { describe, expect, test } from 'vitest';
import { convertDayOfYearToDate, countDaysInYear, isLeapYear } from '../../../src/dates/civil-date.ts';
import { computeMartyrologyLetter, computeMoonDay } from '../../../src/office/prime/moon.ts';

/** Première année d'un cycle de lettres, et ses dix-neuf lettres, du nombre d'or 1 au nombre d'or 19. */
const PRINTED_LETTERS: readonly (readonly [from: number, to: number, letters: string])[] = [
  [1583, 1699, 'amDdqGgtNkBbnEerHhu'],
  [1700, 1899, 'PlCcpFfsMiAamDdqGgt'],
  [1900, 2199, 'NkBbnEerHhuPlCcpRfs'],
  [2200, 2299, 'MiAamDdqGgtNkBbnEer'],
];

/** Colonnes de la table, et la lune de trois jours de l'année commune. « R » : le « F » noir. */
const COLUMNS = 'a b c d e f g h i k l m n p q r s t u A B C D E R F G H M N P'.split(' ');
const TABLE_ROWS: readonly (readonly [month: number, day: number, moonDays: readonly number[]])[] = [
  [
    1,
    1,
    [
      ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      ...[21, 22, 23, 24, 25, 26, 26, 27, 28, 29, 30, 1],
    ],
  ],
  [
    1,
    2,
    [
      ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
      ...[22, 23, 24, 25, 26, 27, 27, 28, 29, 30, 1, 2],
    ],
  ],
  [
    12,
    31,
    [
      ...[12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
      ...[1, 2, 3, 4, 5, 6, 6, 7, 8, 9, 10, 11],
    ],
  ],
];

const listYears = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

const goldenNumber = (year: number) => (year % 19) + 1;

describe('lettre de l’année', () => {
  test.each(PRINTED_LETTERS)('%i à %i : les lettres imprimées', (from, to, letters) => {
    expect(letters).toHaveLength(19);
    for (const year of listYears(from, to)) {
      expect(computeMartyrologyLetter(year), String(year)).toBe(letters[year % 19]);
    }
  });
});

describe('« F » noir', () => {
  test('épacte 25 et nombre d’or 12 ou plus ; « F » jusqu’à 11', () => {
    // Nombre d'or 17 et 6 dans les tables imprimées ; 12, de 3100 à 3199.
    const read = (from: number, golden: number) =>
      computeMartyrologyLetter(listYears(from, from + 18).find((year) => goldenNumber(year) === golden)!);
    expect([read(1900, 17), read(1700, 6), read(3100, 12)]).toEqual(['R', 'F', 'R']);
  });
});

describe('table des jours', () => {
  /** Une année commune qui a cette lettre ; pas de nombre d'or 1, dont janvier est à part. */
  const findYear = (letter: string) =>
    listYears(1583, 4099).find(
      (year) => computeMartyrologyLetter(year) === letter && !isLeapYear(year) && goldenNumber(year) !== 1,
    );

  test.each(TABLE_ROWS)('ligne du jour %i/%i, chaque lettre', (month, day, moonDays) => {
    expect(moonDays).toHaveLength(COLUMNS.length);
    const read = COLUMNS.map((letter) => computeMoonDay({ year: findYear(letter)!, month, day }));
    expect(read).toEqual(moonDays);
  });
});

describe('jour de la lune', () => {
  // Valeurs lues dans l'oracle des heures (veille du jour annoncé).
  test.each([
    ['2026-01-06', 17],
    ['2026-02-24', 7],
  ])('%s : %i', (date, moonDay) => {
    const [year, month, day] = date.split('-').map(Number) as [number, number, number];
    expect(computeMoonDay({ year, month, day })).toBe(moonDay);
  });

  test('24 et 25 février d’une année bissextile : la même lune, puis elle avance', () => {
    const read = (year: number) => [23, 24, 25, 26].map((day) => computeMoonDay({ year, month: 2, day }));
    const [first, bissextile, same, next] = read(2028);
    expect([bissextile, same, next]).toEqual([first! + 1, first! + 1, first! + 2]);
    const common = read(2027);
    expect(common).toEqual([0, 1, 2, 3].map((shift) => common[0]! + shift));
  });

  test('de 1583 à 2400, la lune avance d’un jour, ou revient à 1 après 29 ou 30, sauf au 1er janvier de cinq siècles', () => {
    const jumps: string[] = [];
    let previous = computeMoonDay({ year: 1583, month: 1, day: 1 });
    for (const year of listYears(1583, 2400)) {
      for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear++) {
        if (year === 1583 && dayOfYear === 1) continue;
        const date = convertDayOfYearToDate(year, dayOfYear);
        const moonDay = computeMoonDay(date);
        const isLeapDay = isLeapYear(year) && date.month === 2 && date.day === 25;
        const isNext = isLeapDay
          ? moonDay === previous
          : moonDay === previous + 1 || (moonDay === 1 && previous >= 29);
        if (!isNext) jumps.push(`${year}-${date.month}-${date.day} : ${previous} → ${moonDay}`);
        previous = moonDay;
      }
    }
    // L'épacte change alors d'elle-même : c'est là que les livres prennent d'autres lettres.
    expect(jumps).toEqual([
      '1700-1-1 : 10 → 10',
      '1900-1-1 : 29 → 29',
      '2200-1-1 : 14 → 14',
      '2300-1-1 : 9 → 9',
      '2400-1-1 : 3 → 5',
    ]);
  });
});
