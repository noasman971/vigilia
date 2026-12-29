// Nom du temps dans les tableaux du psautier (phase 5, lot L4) : une ligne par branche de `gettempora`
// (horascommon.pl l. 2404-2459), rubriques de 1960, rit romain.
import { describe, expect, it } from 'vitest';
import { parseCivilDate, type DayOfWeek } from '../../../src/dates/civil-date.ts';
import {
  SEASON_NAME_USES,
  selectSeasonName,
  type SeasonNameUse,
} from '../../../src/office/texts/season-name.ts';

const USES = Object.keys(SEASON_NAME_USES) as SeasonNameUse[];
const FERIA = 'Feria III Feria';

function selectNames(week: string, date: string, dayOfWeek: DayOfWeek, title = FERIA) {
  const day = { week, title, date: parseCivilDate(date), dayOfWeek };
  return Object.fromEntries(USES.map((use) => [use, selectSeasonName(use, day)]));
}

/** Même nom partout, sauf où il est dit. */
function expectNames(name: string, exceptions: Partial<Record<SeasonNameUse, string>> = {}) {
  return { ...Object.fromEntries(USES.map((use) => [use, name])), ...exceptions };
}

describe('selectSeasonName', () => {
  it.each([
    ['Ier dimanche de l’Avent', selectNames('Adv1', '2026-11-29', 0), expectNames('Adv', { doxology: '' })],
    [
      'IIIe semaine de l’Avent',
      selectNames('Adv3', '2026-12-15', 2),
      expectNames('Adv', { doxology: '', invitatory: 'Adv3' }),
    ],
    ['Carême', selectNames('Quad1', '2026-02-24', 2), expectNames('Quad', { doxology: '' })],
    ['Passion', selectNames('Quad5', '2026-03-24', 2), expectNames('Quad5', { doxology: '' })],
    ['Semaine sainte', selectNames('Quad6', '2026-03-31', 2), expectNames('Quad5', { doxology: '' })],
    ['temps pascal', selectNames('Pasc2', '2026-04-21', 2), expectNames('Pasch')],
    ['mercredi avant l’Ascension', selectNames('Pasc5', '2026-05-13', 3), expectNames('Pasch')],
    [
      'Ascension',
      selectNames('Pasc5', '2026-05-14', 4),
      expectNames('Asc', { 'minor-psalms': 'Pasch', invitatory: 'Pasch', 'matins-hymn': 'Pasch' }),
    ],
    [
      'samedi de l’office d’un dimanche',
      selectNames('Pasc5', '2026-05-09', 6, 'Dominica V Post Pascha Semiduplex'),
      expectNames('Pasch'),
    ],
    [
      'semaine après l’Ascension',
      selectNames('Pasc6', '2026-05-17', 0),
      expectNames('Asc', { 'minor-psalms': 'Pasch', invitatory: 'Pasch', 'matins-hymn': 'Pasch' }),
    ],
    [
      'Pentecôte',
      selectNames('Pasc7', '2026-05-24', 0),
      expectNames('Pent', { 'minor-psalms': 'Pasch', invitatory: 'Pasch', 'matins-hymn': 'Pasch' }),
    ],
    ['Noël', selectNames('Nat29', '2026-12-29', 2), expectNames('Nat', { 'minor-psalms': '' })],
    ['5 janvier', selectNames('Nat05', '2026-01-05', 1), expectNames('Nat', { 'minor-psalms': '' })],
    // `$day < 13` sous « Nat », `$day < 14` sous « Epi » (l. 2445-2449).
    ['13 sous « Nat »', selectNames('Nat13', '2026-01-13', 2), expectNames('Nat', { 'minor-psalms': '' })],
    ['« Epi0 »', selectNames('Epi0', '2026-01-07', 3), expectNames('Epi', { 'minor-psalms': '' })],
    [
      'Épiphanie (semaine de Noël)',
      selectNames('Nat06', '2026-01-06', 2),
      expectNames('Epi', { 'minor-psalms': '' }),
    ],
    [
      'octave de l’Épiphanie',
      selectNames('Epi1', '2026-01-13', 2),
      expectNames('Epi', { 'minor-psalms': '' }),
    ],
  ])('%s', (_label, names, expected) => {
    expect(names).toEqual(expected);
  });

  const DEFAULTS = {
    'matins-hymn': '',
    'matins-psalms': '',
    'minor-psalms': '',
    invitatory: '',
    doxology: '',
    'prime-responsory': '',
    'prime-short-lesson': 'Per Annum',
  } as const;

  it.each([
    ['férie', selectNames('Pent06', '2026-07-07', 2), 'Feria', 'Feria', 'Day2'],
    [
      'dimanche',
      selectNames('Pent06', '2026-07-05', 0, 'Dominica VI Semiduplex'),
      'Dominica',
      'Dominica',
      'Day0',
    ],
    [
      'fête en semaine',
      selectNames('Pent06', '2026-07-07', 2, 'S. Ficti Duplex'),
      'Feria',
      'Dominica',
      'Day2',
    ],
    [
      'vigile double',
      selectNames('Pent06', '2026-07-07', 2, 'In Vigilia S. Ficti Duplex'),
      'Feria',
      'Feria',
      'Day2',
    ],
    [
      'office d’un dimanche le samedi soir',
      selectNames('Pent06', '2026-07-04', 6, 'Dominica VI Duplex'),
      'Feria',
      'Feria',
      'Day6',
    ],
    ['Septuagésime (« Quadp »)', selectNames('Quadp1', '2026-02-03', 2), 'Feria', 'Feria', 'Day2'],
    ['14 janvier, après l’Épiphanie', selectNames('Epi1', '2026-01-14', 3), 'Feria', 'Feria', 'Day3'],
    ['« Epi2 »', selectNames('Epi2', '2026-01-13', 2), 'Feria', 'Feria', 'Day2'],
  ])('sans nom de temps, %s', (_label, names, major, minor, hymn) => {
    expect(names).toEqual({
      ...DEFAULTS,
      'antiphon-or-versicle': major,
      'major-chapter': major,
      'minor-chapter': minor,
      'major-hymn': hymn,
    });
  });
});
