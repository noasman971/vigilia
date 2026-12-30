// Jours et méditations d'une période, avec un moteur de fantaisie. Aucune vraie méditation ici : le dépôt est public.
import { describe, expect, it } from 'vitest';
import { listLectioDays, readPeriod, renderLectioDays } from '../../scripts/lectio-calendar.ts';
import type { AppEngine } from '../../src/liturgy/engine.ts';
import { makeMeditation } from '../companion/meditations-document.ts';

const OTHER = 'Joannes 1:1-14';
/** Le 1er : Nat30. Le 2 : le même évangile, autre messe. Le 3 : un autre évangile. Le 4 : un jour sans évangile à part. */
const MASSES: Readonly<Record<string, { file: string; gospel?: string; isFullText?: boolean }>> = {
  '2027-01-01': { file: 'Tempora/Nat30', gospel: 'Luc 2:15-20' },
  '2027-01-02': { file: 'Commune/C10b', gospel: 'Luc 2:15-20' },
  '2027-01-03': { file: 'Sancti/01-03', gospel: OTHER },
  '2027-01-04': { file: 'Tempora/Quad6-5r', isFullText: true },
};
const engine = {
  plan: (date: string) => ({
    masses: [{ massNumber: 1, isFullText: false, ...(MASSES[date] ?? { file: 'Tempora/Loin' }) }],
    firstMass: 1,
    date,
  }),
  mass: (date: string) => ({
    sections: [
      { section: 'Evangelium', text: `Evangélium\n!${MASSES[date]?.gospel ?? OTHER}\nTexte inventé.` },
    ],
  }),
} as unknown as AppEngine;
const PERIOD = { from: '2027-01-01', to: '2027-01-04' };
const MEDITATIONS = [makeMeditation('Du jour', 'Tempora/Nat30')];

describe('jours d’une période', () => {
  const days = listLectioDays(engine, MEDITATIONS, PERIOD);

  it('chaque jour, sa messe et son évangile', () => {
    expect(days.map(({ date, day, reference }) => [date, day, reference])).toEqual([
      ['2027-01-01', 'Tempora/Nat30', 'Saint Luc 2, 15-20'],
      ['2027-01-02', 'Commune/C10b', 'Saint Luc 2, 15-20'],
      ['2027-01-03', 'Sancti/01-03', 'Saint Jean 1, 1-14'],
      ['2027-01-04', 'Tempora/Quad6-5r', null],
    ]);
  });
  it('dit si la méditation est écrite pour ce jour, reprise d’un autre, ou à écrire', () => {
    expect(days.map(({ state }) => state)).toEqual(['own', 'shared', 'missing', 'none']);
  });
  it('compte les jours du même évangile dans l’année qui suit', () => {
    expect(days.map(({ returns }) => returns)).toEqual([2, 2, 362, 0]);
  });
});

it('une ligne par jour, puis le compte ; un nom de gravure inconnu se dit', () => {
  const wrong = [makeMeditation('Du jour', 'Tempora/Nat30', { gravure: 'inconnue' })];
  expect(renderLectioDays(listLectioDays(engine, wrong, PERIOD))).toEqual([
    '2027-01-01  Tempora/Nat30     Saint Luc 2, 15-20  2 jours    écrite pour ce jour : Du jour ; gravure inconnue : inconnue',
    '2027-01-02  Commune/C10b      Saint Luc 2, 15-20  2 jours    reprise d’un autre jour : Du jour ; gravure inconnue : inconnue',
    '2027-01-03  Sancti/01-03      Saint Jean 1, 1-14  362 jours  à écrire',
    '2027-01-04  Tempora/Quad6-5r  —                   —          sans évangile à part',
    '4 jours, 2 évangiles : 1 écrite pour son jour, 1 reprise, 1 à écrire, 1 sans évangile.',
  ]);
});

describe('période demandée', () => {
  it('un mois, ou deux dates', () => {
    expect(readPeriod(['--mois', '2027-02'])).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    expect(readPeriod(['--mois', '2028-02'])).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(readPeriod(['--from', '2026-12-28', '--to', '2027-01-03'])).toEqual({
      ...{ from: '2026-12-28', to: '2027-01-03' },
    });
  });
  it.each([
    [[]],
    [['--mois', '2027-13']],
    [['--mois', 'janvier']],
    [['--from', '2027-01-04']],
    [['--from', '2027-01-04', '--to', '2027-01-03']],
    [['--from', '2027-02-30', '--to', '2027-03-03']],
  ])('refuse %j', (options) => {
    expect(readPeriod(options)).toBeNull();
  });
});
