// Ce que le temps change aux prières (lot L5), sans base : bornes de chaque question.
import { describe, expect, it } from 'vitest';
import {
  findAlleluiaOmission,
  isAlleluiaAdded,
  isInvitatoryGloriaOmitted,
  isLausTibiSaid,
  isPsalmGloriaOmitted,
  isResponsoryGloriaOmitted,
  isVespersBeforeSeptuagesima,
} from '../../../src/office/prayers/prayer-context.ts';
import { createPrayerContext, type TestPrayerOffice } from '../../support/office-prayers.ts';

const officeOf = (office: TestPrayerOffice) => createPrayerContext(office).office;

describe('Vêpres de la veille de la Septuagésime', () => {
  const first: TestPrayerOffice = { hour: 'vespers', side: 1, dayOfWeek: 6, week: 'Quadp1' };
  const second: TestPrayerOffice = {
    hour: 'vespers',
    side: 3,
    dayOfWeek: 6,
    week: 'Epi3',
    concurrentFile: 'Tempora/Quadp1-0',
  };

  it('Ires Vêpres du dimanche, ou IIes Vêpres d’un samedi en concurrence avec lui', () => {
    expect(isVespersBeforeSeptuagesima(officeOf(first))).toBe(true);
    expect(isVespersBeforeSeptuagesima(officeOf(second))).toBe(true);
    expect(isLausTibiSaid(officeOf(first))).toBe(false);
    expect(findAlleluiaOmission(officeOf(first))).toBe('none');
  });

  it.each<[string, TestPrayerOffice]>([
    ['Complies du même soir', { ...first, hour: 'compline' }],
    ['dimanche soir', { ...first, dayOfWeek: 0, side: 3 }],
    ['un autre jour que le samedi', { ...first, dayOfWeek: 5 }],
    ['samedi suivant', { ...first, week: 'Quadp2' }],
    ['côté 1 d’une autre semaine : l’office concurrent ne compte pas', { ...second, side: 1 }],
    ['autre office concurrent', { ...second, concurrentFile: 'Tempora/Epi4-0' }],
    ['sans office concurrent', { hour: 'vespers', side: 3, dayOfWeek: 6, week: 'Epi3' }],
    ['Petit Office, IIes Vêpres', { ...second, kind: 'little-office' }],
  ])('%s : non', (_name, office) => {
    expect(isVespersBeforeSeptuagesima(officeOf(office))).toBe(false);
  });

  it('Complies disent déjà « Laus tibi »', () => {
    expect(isLausTibiSaid(officeOf({ ...first, hour: 'compline' }))).toBe(true);
  });
});

describe('« Allelúja » selon la semaine', () => {
  it.each([
    ['Epi6', false, 'none'],
    ['Quadp1', true, 'every-text'],
    ['Quadp3', true, 'every-text'],
    ['Quad1', true, 'every-text'],
    ['Quad5', true, 'every-text'],
    ['Quad6', true, 'antiphons'],
    ['Pasc0', false, 'none'],
    ['Pent01', false, 'none'],
    ['Adv1', false, 'none'],
  ])('%s : « Laus tibi » %s ; ôté : %s', (week, isLausTibi, omission) => {
    expect(isLausTibiSaid(officeOf({ week }))).toBe(isLausTibi);
    expect(findAlleluiaOmission(officeOf({ week }))).toBe(omission);
  });

  it.each<[string, TestPrayerOffice, string]>([
    ['samedi de la Passion', { week: 'Quad5', dayOfWeek: 6, side: 2 }, 'every-text'],
    ['Ires Vêpres des Rameaux', { week: 'Quad6', dayOfWeek: 6, side: 1 }, 'antiphons'],
    ['Rameaux', { week: 'Quad6', dayOfWeek: 0, side: 2 }, 'antiphons'],
    ['Vendredi saint', { week: 'Quad6', dayOfWeek: 5, side: 3 }, 'antiphons'],
    ['Samedi saint', { week: 'Quad6', dayOfWeek: 6, side: 2 }, 'none'],
  ])('Semaine sainte (CR n. 195), %s', (_name, office, omission) => {
    expect(findAlleluiaOmission(officeOf(office))).toBe(omission);
  });

  it('ajouté au temps pascal, jusqu’à l’octave de la Pentecôte ; pas au Petit Office', () => {
    expect(isAlleluiaAdded(officeOf({ week: 'Pasc7' }))).toBe(true);
    expect(isAlleluiaAdded(officeOf({ week: 'Pent01' }))).toBe(false);
    expect(isAlleluiaAdded(officeOf({ week: 'Pasc7', kind: 'little-office' }))).toBe(false);
  });
});

describe('Gloria Patri omis', () => {
  it.each<[string, TestPrayerOffice, boolean]>([
    ['Mercredi saint', { week: 'Quad6', dayOfWeek: 3, side: 3 }, false],
    ['Jeudi saint', { week: 'Quad6', dayOfWeek: 4, side: 2 }, true],
    ['Samedi saint, Vêpres', { week: 'Quad6', dayOfWeek: 6, side: 3 }, true],
    ['Ires Vêpres d’un samedi', { week: 'Quad6', dayOfWeek: 6, side: 1 }, false],
    ['vendredi de la Passion', { week: 'Quad5', dayOfWeek: 5, side: 2 }, false],
  ])('psaumes, %s : %s', (_name, office, expected) => {
    expect(isPsalmGloriaOmitted(officeOf(office))).toBe(expected);
  });

  it('répons : office du temps, aux deux semaines de la Passion', () => {
    const inWeek = (week: string, file = `Tempora/${week}-2`) =>
      isResponsoryGloriaOmitted(officeOf({ week, file }));
    expect(['Quad4', 'Quad5', 'Quad6', 'Pasc0'].map((week) => inWeek(week))).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(inWeek('Quad5', 'Sancti/03-25')).toBe(false);
  });

  it('invitatoire : la semaine seule', () => {
    expect(isInvitatoryGloriaOmitted(officeOf({ week: 'Quad5' }))).toBe(true);
    expect(isInvitatoryGloriaOmitted(officeOf({ week: 'Quad4' }))).toBe(false);
  });
});
