// Point de décision seasonCommemoration (question ouverte, réglage `do` ; CR n. 81, 112c, 113) : quelles
// mémoires sont « du temps ». Option do : le temporal que l'occurrence met en tête sous un saint ; option
// listed-season-days : dimanches, féries de l'Avent, du Carême et de la Passion, Quatre-Temps, jours
// dans l'octave de Noël (liste lue, supposée). Consultée avec commemorationOrder (deux candidates au
// moins). Aucun désaccord en 2020-2050 (mesuré) : férie fictive de rang 2.2 hors de la liste.
import { describe, expect, it } from 'vitest';
import { isListedSeasonDay } from '../../src/commemorations/commemoration-order.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { describeDayDecision } from '../support/liturgical-day.ts';

const INPUT = {
  headers: [
    ...commemoratedHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria major;;2.2'),
    ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;vide C4'),
    ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Semiduplex;;2.5;;vide C2'),
  ],
  fixedEntries: ['Sancti/07-07', 'Sancti/07-07a'].map((file) => ({ monthDay: '07-07', file })),
};
const OUTCOMES = { do: 'Tempora/Pent06-2', 'listed-season-days': 'aucune' };

describe('seasonCommemoration', () => {
  it('option do : le temporal mis en tête est la mémoire du temps', () => {
    const day = computeTestCommemorations('2026-07-07', INPUT);
    expect(describeDayDecision(day, 'seasonCommemoration')).toEqual([
      { option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('listed-season-days, ordre de n. 113 : la férie hors de la liste suit le numéro du tableau', () => {
    const overrides = { seasonCommemoration: 'listed-season-days', commemorationOrder: 'precedence-table' };
    const day = computeTestCommemorations('2026-07-07', INPUT, { overrides });
    expect(describeDayDecision(day, 'seasonCommemoration')[0]?.option).toBe('listed-season-days');
    expect(day.said).toEqual(['Sancti/07-07a', 'Tempora/Pent06-2']);
  });

  it('liste lue : dimanche, Avent, Carême, Passion, Quatre-Temps, octave de Noël ; pas un texte inclus', () => {
    expect(isListedSeasonDay('Tempora/Adv2-0', 'Dominica II Adventus')).toBe(true);
    expect(isListedSeasonDay('Tempora/Adv3-4', 'Feria V')).toBe(true);
    expect(isListedSeasonDay('Tempora/Quad5-3', 'Feria IV')).toBe(true);
    expect(isListedSeasonDay('Tempora/Quadp3-3', 'Feria IV Cinerum')).toBe(true);
    expect(isListedSeasonDay('Tempora/Quadp3-1', 'Feria II')).toBe(false);
    expect(isListedSeasonDay('Tempora/Pent15-3', 'Feria IV Quattuor Temporum Septembris')).toBe(true);
    expect(isListedSeasonDay('Tempora/Nat29', 'Die V infra octavam')).toBe(true);
    expect(isListedSeasonDay('Tempora/Pasc2-3', 'Feria IV')).toBe(false);
    expect(isListedSeasonDay('Tempora/Quad5-5Feria#Commemoratio', '')).toBe(false);
    expect(isListedSeasonDay('litaniae-majores', '')).toBe(false);
  });
});
