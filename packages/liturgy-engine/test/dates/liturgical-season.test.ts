// Temps liturgique d'un jour (CR n. 71-77). Bornes attendues : écrites à la main d'après le Code, à partir
// de la date de Pâques et du Ier dimanche de l'Avent de chaque année. Second contrôle, indépendant : la
// semaine de DO (`computeLiturgicalWeek`), portée d'un autre code.
import { describe, expect, test } from 'vitest';
import {
  computeDayOfWeek,
  computeDayOfYear,
  computeEasterDate,
  computeFirstAdventSunday,
  computeLiturgicalSeason,
  computeLiturgicalWeek,
  convertDayOfYearToDate,
  countDaysInYear,
  describeLiturgicalSeason,
  formatCivilDate,
  parseCivilDate,
  type CivilDate,
  type LiturgicalPeriodId,
} from '../../src/index.ts';

/** Jours d'une même année ; aucune borne éprouvée ici ne passe d'une année à l'autre. */
const addDays = (date: CivilDate, count: number) =>
  convertDayOfYearToDate(date.year, computeDayOfYear(date) + count);

const periodOf = (date: string) => computeLiturgicalSeason(parseCivilDate(date)).period;

/** Premier et dernier jour de chaque partie, du 1er janvier au 31 décembre. */
type YearBounds = readonly (readonly [first: string, last: string, period: LiturgicalPeriodId])[];

const BOUNDS: Readonly<Record<string, YearBounds>> = {
  // Pâques le 5 avril, Avent le 29 novembre.
  '2026': [
    ['01-01', '01-05', 'christmas'],
    ['01-06', '01-13', 'epiphany'],
    ['01-14', '01-31', 'after-epiphany'],
    ['02-01', '02-17', 'septuagesima'],
    ['02-18', '03-21', 'lent'],
    ['03-22', '03-28', 'passion'],
    ['03-29', '04-04', 'holy-week'],
    ['04-05', '05-13', 'easter'],
    ['05-14', '05-23', 'ascension'],
    ['05-24', '05-30', 'pentecost-octave'],
    ['05-31', '11-28', 'after-pentecost'],
    ['11-29', '12-24', 'advent'],
    ['12-25', '12-31', 'christmas'],
  ],
  // Année bissextile : Pâques le 31 mars, Avent le 1er décembre.
  '2024': [
    ['01-14', '01-27', 'after-epiphany'],
    ['01-28', '02-13', 'septuagesima'],
    ['02-14', '03-16', 'lent'],
    ['03-17', '03-23', 'passion'],
    ['03-24', '03-30', 'holy-week'],
    ['03-31', '05-08', 'easter'],
    ['05-09', '05-18', 'ascension'],
    ['05-19', '05-25', 'pentecost-octave'],
    ['05-26', '11-30', 'after-pentecost'],
    ['12-01', '12-24', 'advent'],
  ],
  // Pâques au plus tôt, le 22 mars : quatre jours seulement entre l'Épiphanie et la Septuagésime.
  '1818': [
    ['01-14', '01-17', 'after-epiphany'],
    ['01-18', '02-03', 'septuagesima'],
    ['02-04', '03-07', 'lent'],
    ['03-08', '03-14', 'passion'],
    ['03-15', '03-21', 'holy-week'],
    ['03-22', '04-29', 'easter'],
    ['04-30', '05-09', 'ascension'],
    ['05-10', '05-16', 'pentecost-octave'],
    ['05-17', '11-28', 'after-pentecost'],
  ],
  // Pâques au plus tard, le 25 avril.
  '2038': [
    ['01-14', '02-20', 'after-epiphany'],
    ['02-21', '03-09', 'septuagesima'],
    ['03-10', '04-10', 'lent'],
    ['04-11', '04-17', 'passion'],
    ['04-18', '04-24', 'holy-week'],
    ['04-25', '06-02', 'easter'],
    ['06-03', '06-12', 'ascension'],
    ['06-13', '06-19', 'pentecost-octave'],
    ['06-20', '11-27', 'after-pentecost'],
    ['11-28', '12-24', 'advent'],
  ],
};

describe('bornes écrites à la main', () => {
  test.each(
    Object.entries(BOUNDS).flatMap(([year, bounds]) => bounds.map((bound) => [year, ...bound] as const)),
  )('%s, du %s au %s : %s', (year, first, last, period) => {
    expect(periodOf(`${year}-${first}`)).toBe(period);
    expect(periodOf(`${year}-${last}`)).toBe(period);
  });
});

/** Partie attendue d'après le nom de la semaine de DO et le jour de la semaine. */
function readPeriodOfWeek(date: CivilDate): LiturgicalPeriodId {
  const week = computeLiturgicalWeek(date, 'horas');
  const weekday = computeDayOfWeek(date);
  if (week.startsWith('Adv')) return 'advent';
  if ((date.month === 12 && date.day >= 25) || (date.month === 1 && date.day <= 5)) return 'christmas';
  if (date.month === 1 && date.day <= 13) return 'epiphany';
  if (week.startsWith('Quadp')) return week === 'Quadp3' && weekday >= 3 ? 'lent' : 'septuagesima';
  if (week === 'Quad5') return 'passion';
  if (week === 'Quad6') return 'holy-week';
  if (week.startsWith('Quad')) return 'lent';
  if (week === 'Pasc7') return 'pentecost-octave';
  if (week.startsWith('Pasc'))
    return week === 'Pasc6' || (week === 'Pasc5' && weekday >= 4) ? 'ascension' : 'easter';
  // Le nom « Epi… » sert aussi aux dimanches reportés de l'automne.
  return week.startsWith('Epi') && date.month < 3 ? 'after-epiphany' : 'after-pentecost';
}

describe('toutes les années', () => {
  test('2020-2050, chaque jour : même partie que la semaine de DO', () => {
    for (let year = 2020; year <= 2050; year++) {
      for (let day = 1; day <= countDaysInYear(year); day++) {
        const date = convertDayOfYearToDate(year, day);
        expect(computeLiturgicalSeason(date).period, formatCivilDate(date)).toBe(readPeriodOfWeek(date));
      }
    }
  });

  test('1583-4099 : chaque borne mobile tombe où le Code la met, la veille est de la partie d’avant', () => {
    const boundaries: readonly (readonly [
      offset: number,
      before: LiturgicalPeriodId,
      from: LiturgicalPeriodId,
    ])[] = [
      [-63, 'after-epiphany', 'septuagesima'],
      [-46, 'septuagesima', 'lent'],
      [-14, 'lent', 'passion'],
      [-7, 'passion', 'holy-week'],
      [0, 'holy-week', 'easter'],
      [39, 'easter', 'ascension'],
      [49, 'ascension', 'pentecost-octave'],
      [56, 'pentecost-octave', 'after-pentecost'],
    ];
    for (let year = 1583; year <= 4099; year++) {
      const easter = computeEasterDate(year);
      const found = boundaries.map(([offset]) => [
        computeLiturgicalSeason(addDays(easter, offset - 1)).period,
        computeLiturgicalSeason(addDays(easter, offset)).period,
      ]);
      expect(found, String(year)).toEqual(boundaries.map(([, before, from]) => [before, from]));
      const advent = computeFirstAdventSunday(year);
      expect(computeLiturgicalSeason(advent).period, String(year)).toBe('advent');
      expect(computeLiturgicalSeason(addDays(advent, -1)).period, String(year)).toBe('after-pentecost');
    }
  });

  test('date hors du domaine : refusée', () => {
    expect(() => computeLiturgicalSeason({ year: 1582, month: 12, day: 25 })).toThrow(RangeError);
    expect(() => computeLiturgicalSeason({ year: 2026, month: 2, day: 29 })).toThrow(RangeError);
  });
});

test('temps de chaque partie, et son nom en français', () => {
  const describeDate = (date: string) => {
    const season = computeLiturgicalSeason(parseCivilDate(date));
    return [season.season, describeLiturgicalSeason(season)];
  };
  expect(
    ['2026-12-24', '2026-12-25', '2026-01-06', '2026-01-14', '2026-02-01', '2026-02-18'].map(describeDate),
  ).toEqual([
    ['advent', 'Avent'],
    ['christmas', 'temps de Noël'],
    ['christmas', 'temps de Noël (temps de l’Épiphanie)'],
    ['per-annum', 'temps « per annum » (après l’Épiphanie)'],
    ['septuagesima', 'temps de la Septuagésime'],
    ['lent', 'Carême'],
  ]);
  expect(
    ['2026-03-22', '2026-04-04', '2026-04-05', '2026-05-23', '2026-05-24', '2026-05-31'].map(describeDate),
  ).toEqual([
    ['lent', 'Carême (temps de la Passion)'],
    ['lent', 'Carême (Semaine sainte)'],
    ['paschal', 'temps pascal'],
    ['paschal', 'temps pascal (temps de l’Ascension)'],
    ['paschal', 'temps pascal (octave de la Pentecôte)'],
    ['per-annum', 'temps « per annum » (après la Pentecôte)'],
  ]);
});
