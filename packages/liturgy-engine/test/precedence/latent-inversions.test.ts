// Inversions latentes (lot P10 ; ADR 0008, section 5.6) : les n° 1 à 5 ne peuvent pas se rencontrer,
// vérifié sans base sur 1583-4099 à partir des dates de Pâques (comput du moteur).
import { describe, expect, it } from 'vitest';
import {
  computeDayOfYear,
  convertDayOfYearToDate,
  createCivilDate,
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
} from '../../src/dates/civil-date.ts';
import { computeEasterDate, computeFirstAdventSunday } from '../../src/dates/computus.ts';
import { LATENT_INVERSIONS } from '../../src/precedence/latent-inversions.ts';

/** Jour de l'année d'un « MM-JJ ». */
const dayOfYear = (year: number, monthDay: string) =>
  computeDayOfYear(createCivilDate(year, Number(monthDay.slice(0, 2)), Number(monthDay.slice(3))));

/** Bornes utiles d'une année (jours de l'année). */
function describeYear(year: number) {
  const easter = computeDayOfYear(computeEasterDate(year));
  const advent = computeDayOfYear(computeFirstAdventSunday(year));
  const septemberWednesday = (() => {
    // Mercredi des Quatre-Temps de septembre : après le troisième dimanche de septembre (lecture du
    // calendrier de 1960, YP) ; on prend large : du 15 au 30 septembre.
    return [dayOfYear(year, '09-15'), dayOfYear(year, '09-30')] as const;
  })();
  return { easter, advent, septemberWednesday };
}

const YEARS = Array.from(
  { length: LAST_SUPPORTED_YEAR - FIRST_SUPPORTED_YEAR + 1 },
  (_, index) => FIRST_SUPPORTED_YEAR + index,
);

describe('inversions latentes', () => {
  it('neuf entrées, sorts connus ; le n° 7 renvoie à ascensionVigilMassRank', () => {
    expect(LATENT_INVERSIONS.map((item) => item.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(LATENT_INVERSIONS.filter((item) => item.status === 'never-meets').map((item) => item.id)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(LATENT_INVERSIONS.find((item) => item.id === 7)?.decisionId).toBe('ascensionVigilMassRank');
  });

  it('n° 1 : les fêtes de IIIe classe à 4 ne tombent jamais en Carême (1583-4099)', () => {
    const feasts = ['01-25', '07-31', '08-04', '10-02', '10-04', '10-24', '12-03'];
    for (const year of YEARS) {
      const { easter } = describeYear(year);
      for (const feast of feasts) {
        const day = dayOfYear(year, feast);
        expect(day > easter - 46 && day < easter - 7, `${year} ${feast}`).toBe(false);
      }
    }
  });

  it('n° 2 : le 18 mars ne tombe jamais en Avent', () => {
    for (const year of YEARS) expect(dayOfYear(year, '03-18') >= describeYear(year).advent).toBe(false);
  });

  it('n° 3 : vigiles de IIe classe hors des Quatre-Temps (Avent, Carême, septembre)', () => {
    for (const year of YEARS) {
      const { easter, advent, septemberWednesday } = describeYear(year);
      const embers = [easter - 39, easter - 37, easter - 36, advent + 17, advent + 19, advent + 20];
      for (const vigil of [
        dayOfYear(year, '06-23'),
        dayOfYear(year, '06-28'),
        dayOfYear(year, '08-14'),
        easter + 38,
      ]) {
        expect(embers.includes(vigil), `${year}`).toBe(false);
        expect(vigil >= septemberWednesday[0] && vigil <= septemberWednesday[1]).toBe(false);
      }
    }
  });

  it('n° 4 et 5 : Sacré-Cœur hors du 8 décembre et du 15 août ; vigile de la Pentecôte hors des octaves', () => {
    for (const year of YEARS) {
      const { easter } = describeYear(year);
      const sacredHeart = easter + 68;
      expect([dayOfYear(year, '12-08'), dayOfYear(year, '08-15')].includes(sacredHeart), `${year}`).toBe(
        false,
      );
      const pentecostVigil = easter + 48;
      expect(pentecostVigil > easter && pentecostVigil <= easter + 6).toBe(false);
      expect(pentecostVigil > easter + 49 && pentecostVigil <= easter + 55).toBe(false);
    }
    expect(convertDayOfYearToDate(2026, computeDayOfYear(computeEasterDate(2026)) + 68)).toEqual(
      createCivilDate(2026, 6, 12),
    );
  });

  it('n° 7 : vigile de l’Ascension le 11 ou le 31 mai, 109 années de 1583 à 4099, aucune en 2020-2050', () => {
    const years = YEARS.filter((year) => {
      const vigil = convertDayOfYearToDate(year, computeDayOfYear(computeEasterDate(year)) + 38);
      return vigil.month === 5 && (vigil.day === 11 || vigil.day === 31);
    });
    expect(years).toHaveLength(109);
    expect(years.filter((year) => year >= 2020 && year <= 2050)).toEqual([]);
    expect(years.filter((year) => year > 2050).slice(0, 4)).toEqual([2067, 2078, 2079, 2089]);
  });
});
