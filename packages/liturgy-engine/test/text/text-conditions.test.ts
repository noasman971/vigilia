// Sujets `tempore` et `die` des conditions d'un texte (lot P13, relecture) : une ligne par branche de
// `get_tempus_id` (`SS` l. 165-217) et de `get_dayname_for_condition` (`SS` l. 220-252) : d'abord la messe,
// puis Vêpres et Complies (phase 5, lot L4), chaque jour dit aussi à None pour montrer ce que le soir change. Valeurs attendues lues dans le code de DO, pas dans le port. `week` est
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

describe('le soir : computeTempusId à Vêpres et à Complies ($vesp_or_comp)', () => {
  it.each([
    // Semaine de l'office, jour civil, férie civile : à None, puis le soir.
    ['Nat5', '2026-01-05', 1, 'Nativitatis', 'Epiphaniæ'],
    ['Nat4', '2026-01-04', 0, 'Nativitatis', 'Nativitatis'],
    ['Epi4', '2027-02-01', 1, 'post Epiphaniam post partum', 'post Epiphaniam post partum'],
    ['Epi4', '2027-02-02', 2, 'post Epiphaniam post partum', 'post Epiphaniam'],
    ['Quadp1', '2026-02-01', 0, 'Septuagesimæ post partum', 'Septuagesimæ post partum'],
    ['Quadp1', '2026-02-02', 1, 'Septuagesimæ post partum', 'Septuagesimæ'],
    // Samedi saint au soir : la semaine de l'office est déjà celle de Pâques ; de même le samedi in albis,
    // si une heure y gardait la semaine `Pasc0`.
    ['Pasc0', '2026-04-04', 6, 'Octava Paschæ', 'Vigilia Paschalis'],
    ['Pasc0', '2026-04-05', 0, 'Octava Paschæ', 'Octava Paschæ'],
    ['Pasc5', '2026-05-12', 2, 'post Octavam Paschæ', 'post Octavam Paschæ'],
    ['Pasc5', '2026-05-13', 3, 'post Octavam Paschæ', 'Octava Ascensionis'],
    ['Pasc5', '2026-05-14', 4, 'Octava Ascensionis', 'Octava Ascensionis'],
    // 1960 : ni octave du Saint-Sacrement ni du Sacré-Cœur, donc rien ne commence ni ne finit le samedi soir.
    ['Pent01', '2026-06-06', 6, 'post Pentecosten', 'post Pentecosten'],
    ['Pent02', '2026-06-13', 6, 'post Pentecosten', 'post Pentecosten'],
    ['Adv1', '2026-11-28', 6, 'Adventus', 'Adventus'],
  ] as const)('%s, %s, férie %i : « %s », le soir « %s »', (week, date, dayOfWeek, atNone, atEvening) => {
    const civil = parseCivilDate(date);
    const evaluate = (isEvening: boolean) =>
      computeTempusId(week, civil, dayOfWeek, { isEvening, monthWeek: null });
    expect(evaluate(false)).toBe(atNone);
    expect(evaluate(true)).toBe(atEvening);
  });

  it("le samedi soir, la semaine du mois est celle de l'office : « in hieme » commence avant octobre", () => {
    const saturday = parseCivilDate('2026-10-03');
    const evaluate = (monthWeek: string) =>
      computeTempusId('Pent19', saturday, 6, { isEvening: true, monthWeek });
    expect(evaluate('095-6')).toBe('post Pentecosten');
    expect(evaluate('101-0')).toBe('post Pentecosten in hieme');
  });
});

describe('le soir : computeDayNameForCondition à Vêpres et à Complies ($vesp_or_comp)', () => {
  it.each([
    ['5 janvier', textDay('2026-01-05', 1), '', 'Epiphaniæ'],
    ['12 janvier', textDay('2026-01-12', 1), '', 'Baptismatis Domini'],
    ['Samedi saint', textDay('2026-04-04', 6, { winnerFile: 'Tempora/Pasc0-0' }), '', 'Vigilia Paschalis'],
    ['Pâques', textDay('2026-04-05', 0, { winnerFile: 'Tempora/Pasc0-0' }), '', ''],
    ['1er novembre, dimanche', textDay('2026-11-01', 0), '', 'Omnium Defunctorum'],
    // DO demande le jour du 11 janvier à la place de celui du 1er novembre : 2025, un samedi, est exclu ;
    // 2020 (bissextile, un dimanche) l'est à tort.
    ['1er novembre, samedi', textDay('2025-11-01', 6), '', ''],
    ['1er novembre 2020, dimanche', textDay('2020-11-01', 0), '', ''],
    ['5 août', textDay('2026-08-05', 3), '', 'transfigurationis'],
    ['6 janvier', textDay('2026-01-06', 2), 'Epiphaniæ', 'Epiphaniæ'],
    ['2 novembre', textDay('2026-11-02', 1), 'Omnium Defunctorum', 'Omnium Defunctorum'],
    ['autre jour', textDay('2026-07-07', 2), '', ''],
  ] as const)('%s : « %s », le soir « %s »', (_label, day, atNone, atEvening) => {
    expect(computeDayNameForCondition(day)).toBe(atNone);
    expect(computeDayNameForCondition(day, true)).toBe(atEvening);
  });

  it('« Doctor » se cherche aussi dans le texte de la mémoire ($dayname[2]), que la messe ne donne pas', () => {
    const day = { ...textDay('2026-07-07', 2), commemorationTitle: 'Commemoratio: S. Ficti Doctoris' };
    expect(computeDayNameForCondition(day)).toBe('doctorum');
  });
});
