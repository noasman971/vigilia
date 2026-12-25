// Angélus ou Regina cæli : les bornes du temps pascal, au jour près.
import { computeEasterDate } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { chooseAngelus, findAngelusPrayer } from '../../src/devotions/angelus.ts';
import { addDays } from '../../src/liturgy/day-view.ts';

const writeDate = ({ year, month, day }: { year: number; month: number; day: number }) =>
  [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');

describe('chooseAngelus', () => {
  // Pâques 2027 tombe le 28 mars, jour où l'heure change en France.
  test.each([
    ['2027-03-27', 'angelus'],
    ['2027-03-28', 'regina-caeli'],
    ['2027-05-22', 'regina-caeli'],
    ['2027-05-23', 'angelus'],
  ])('%s : %s', (date, expected) => {
    expect(chooseAngelus(date)).toBe(expected);
  });

  test('de 2020 à 2050 : de Pâques au samedi après la Pentecôte, cinquante-six jours', () => {
    for (let year = 2020; year <= 2050; year += 1) {
      const easter = writeDate(computeEasterDate(year));
      const last = addDays(easter, 55);
      for (let date = `${year}-01-01`; date < `${year + 1}-01-01`; date = addDays(date, 1)) {
        const isPaschal = easter <= date && date <= last;
        expect(chooseAngelus(date), date).toBe(isPaschal ? 'regina-caeli' : 'angelus');
      }
    }
  });
});

test('le Regina cæli est au catalogue ; l’Angélus manque, et l’app le sait', () => {
  expect(findAngelusPrayer('regina-caeli')?.id).toBe('regina-caeli');
  expect(findAngelusPrayer('angelus')).toBeNull();
});
