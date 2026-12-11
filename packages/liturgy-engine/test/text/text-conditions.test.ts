// Sujets `tempore` et `die` des conditions d'un texte de la messe (lot P13, relecture) : une ligne par
// branche de `get_tempus_id` (`SS` l. 165-213) et de `get_dayname_for_condition` (`SS` l. 216-247), hors
// Vêpres et Complies. Valeurs attendues lues dans le code de DO, pas dans le port. `week` est
// `$dayname[0]` (nom de `getweek`, sans jour : « Pasc6 ») ; les motifs de DO à jour (« Pasc6-5 »,
// « Epi1-3 ») sont testés tels quels. Fichiers et titres de remplissage.
import { describe, expect, it } from 'vitest';
import { parseCivilDate, type DayOfWeek } from '../../src/dates/civil-date.ts';
import { computeDayNameForCondition, computeTempusId, type TextDay } from '../../src/text/text-conditions.ts';

describe('computeTempusId (get_tempus_id)', () => {
  it.each([
    ['Adv1', '2026-11-30', 1, 'Adventus'],
    ['Nat1', '2026-12-28', 1, 'Nativitatis'],
    ['Nat1', '2027-01-05', 2, 'Nativitatis'],
    ['Nat1', '2027-01-06', 3, 'Epiphaniæ'],
    ['Epi1', '2026-01-13', 2, 'Epiphaniæ'],
    ['Epi1', '2026-01-14', 3, 'post Epiphaniam post partum'],
    ['Epi4', '2027-02-02', 2, 'post Epiphaniam post partum'],
    ['Epi4', '2027-02-03', 3, 'post Epiphaniam'],
    ['Epi5', '2026-11-14', 6, 'post Pentecosten in hieme'],
    ['Quadp1', '2026-02-01', 0, 'Septuagesimæ post partum'],
    ['Quadp2', '2026-02-10', 2, 'Septuagesimæ'],
    ['Quadp3', '2026-02-16', 1, 'Septuagesimæ'],
    // Mercredi des Cendres : « Quadp3 » n'est pas « Quad<chiffre> » ; DO rend « Passionis ».
    ['Quadp3', '2026-02-18', 3, 'Passionis'],
    ['Quad1', '2026-02-23', 1, 'Quadragesimæ'],
    ['Quad4', '2026-03-16', 1, 'Quadragesimæ'],
    ['Quad5', '2026-03-23', 1, 'Passionis'],
    ['Quad6', '2026-03-30', 1, 'Passionis'],
    ['Pasc0', '2026-04-07', 2, 'Octava Paschæ'],
    ['Pasc4', '2026-05-04', 1, 'post Octavam Paschæ'],
    ['Pasc5', '2026-05-13', 3, 'post Octavam Paschæ'],
    ['Pasc5', '2026-05-14', 4, 'Octava Ascensionis'],
    ['Pasc6', '2026-05-22', 5, 'Octava Ascensionis'],
    ['Pasc6-5', '2026-05-22', 5, 'post Octavam Ascensionis'],
    ['Pasc7', '2026-05-26', 2, 'Octava Pentecostes'],
    ['Pent01', '2026-06-04', 4, 'Corpus Christi post Pentecosten'],
    // 1960 : ni octave du Saint-Sacrement, ni octave du Sacré-Cœur.
    ['Pent01', '2026-06-05', 5, 'post Pentecosten'],
    ['Pent02', '2026-06-12', 5, 'SSmi Cordis post Pentecosten'],
    ['Pent02', '2026-06-13', 6, 'post Pentecosten'],
    ['Pent15', '2026-09-16', 3, 'post Pentecosten'],
    // Octobre et novembre : `$monthday` (« 102-3 ») commence par 10 ou 11.
    ['Pent20', '2026-10-14', 3, 'post Pentecosten in hieme'],
    ['Pent24', '2026-11-11', 3, 'post Pentecosten in hieme'],
  ] as const)('%s, %s : « %s »', (week, date, dayOfWeek, expected) => {
    expect(computeTempusId(week, parseCivilDate(date), dayOfWeek as DayOfWeek)).toBe(expected);
  });
});

/** Jour de texte de remplissage : férie de 2026, sans mémoire ni commun. */
function textDay(date: string, dayOfWeek: number, changes: Partial<TextDay> = {}): TextDay {
  return {
    date: parseCivilDate(date),
    dayOfWeek: dayOfWeek as DayOfWeek,
    week: 'Pent05',
    massNumber: 1,
    winnerFile: 'Tempora/Pent05-2',
    winnerTitle: 'Feria ficta',
    winnerRule: '',
    retainedCommemoration: null,
    commune: null,
    ...changes,
  };
}

describe('computeDayNameForCondition (get_dayname_for_condition)', () => {
  it.each([
    ['Épiphanie', textDay('2026-01-06', 2), 'Epiphaniæ'],
    ['Baptême', textDay('2026-01-13', 2), 'Baptismatis Domini'],
    [
      'Jeudi saint',
      textDay('2026-04-02', 4, { winnerFile: 'Tempora/Quad6-4' }),
      'Tridui Sacri in Cœna Domini',
    ],
    [
      'Vendredi saint',
      textDay('2026-04-03', 5, { winnerFile: 'Tempora/Quad6-5' }),
      'Tridui Sacri in Parasceve',
    ],
    [
      'Samedi saint',
      textDay('2026-04-04', 6, { winnerFile: 'Tempora/Quad6-6r' }),
      'Tridui Sacri Sabbato Sancto',
    ],
    ['Christ-Roi gagnant', textDay('2026-10-25', 0, { winnerFile: 'Sancti/10-DU' }), 'regis DNJC'],
    [
      'Christ-Roi en mémoire retenue',
      textDay('2026-10-25', 0, { retainedCommemoration: 'Sancti/10-DU' }),
      'regis DNJC',
    ],
    ['2 novembre', textDay('2026-11-02', 1), 'Omnium Defunctorum'],
    ['3 novembre, lundi', textDay('2025-11-03', 1), 'Omnium Defunctorum'],
    ['3 novembre, mardi', textDay('2026-11-03', 2), 'Malachiae'],
    ['4 novembre', textDay('2026-11-04', 3), 'Caroli'],
    ['6 décembre', textDay('2026-12-06', 0), 'Nicolai'],
    ['28 décembre', textDay('2026-12-28', 1), 'Nat28'],
    ['29 décembre', textDay('2026-12-29', 2), 'Nat29'],
    ['docteur', textDay('2026-07-07', 2, { winnerTitle: 'S. Ficti Ecclesiæ Doctoris' }), 'doctorum'],
    ['6 août', textDay('2026-08-06', 4), 'transfigurationis'],
    ['15 septembre', textDay('2026-09-15', 2, { winnerFile: 'Sancti/09-15' }), 'septem doloris'],
    ['vendredi de la Passion', textDay('2026-03-27', 5, { winnerFile: 'Tempora/Quad5-5' }), 'septem doloris'],
    ['Noël, 2e messe', textDay('2026-12-25', 5, { winnerFile: 'Sancti/12-25m2' }), 'Nativitatis'],
    [
      'motif « Epi1-<jour> »',
      textDay('2026-01-14', 3, { week: 'Epi1-3' }),
      'post Dominicam infra Octavam Epiphaniæ',
    ],
    ['semaine « Epi1 » (getweek)', textDay('2026-01-14', 3, { week: 'Epi1' }), ''],
    ['S. Bernard', textDay('2026-08-20', 4, { winnerFile: 'Sancti/08-20' }), 'Bernardi'],
    ['règle « 3 lectiones »', textDay('2026-07-07', 2, { winnerRule: '3 lectiones' }), '3 lectionum'],
    ['autre jour', textDay('2026-07-07', 2), ''],
  ] as const)('%s : « %s »', (_label, day, expected) => {
    expect(computeDayNameForCondition(day)).toBe(expected);
  });
});
