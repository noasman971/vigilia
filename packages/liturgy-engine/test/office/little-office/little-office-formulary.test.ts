// Formulaire du Petit Office (lot L16 ; docs/office.md, section 12) : ses quatre livres et leurs bornes, comme DO (`hc`
// l. 1885-1895).
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import {
  selectLittleOfficeFormulary,
  type FormularyDay,
} from '../../../src/office/little-office/little-office-formulary.ts';
import { OFFICE_HOURS, type OfficeHour } from '../../../src/office/office-types.ts';

type Given = Partial<Omit<FormularyDay, 'date'>>;

/** Formulaire (« N » pour `Commune/C12N`, chaîne vide pour `Commune/C12`) et sa règle, sans son préfixe. */
function select(date: string, given: Given = {}): string {
  const day = { hour: 'lauds', week: 'Pent06', file: 'Sancti/07-07', ...given } as const;
  const { file, ruleId } = selectLittleOfficeFormulary({ ...day, date: parseCivilDate(date) });
  return `${file.replace('Commune/C12', '')} ${ruleId.replace(/^littleoffice\.|-formulary$/gu, '')}`;
}

const selectAt = (date: string, week: string, hours: readonly OfficeHour[] = OFFICE_HOURS) => [
  ...new Set(hours.map((hour) => select(date, { hour, week }))),
];

const EVENING: readonly OfficeHour[] = ['vespers', 'compline'];
const DAYTIME = OFFICE_HOURS.filter((hour) => !EVENING.includes(hour));

describe('temps de Noël, d’après la date civile', () => {
  it('commence aux Vêpres du 24 décembre, encore en Avent de Matines à None', () => {
    expect(selectAt('2026-12-24', 'Adv4', DAYTIME)).toEqual(['A advent']);
    expect(selectAt('2026-12-24', 'Adv4', EVENING)).toEqual(['N christmas']);
    expect(selectAt('2026-12-23', 'Adv4')).toEqual(['A advent']);
  });

  it.each(['2026-12-25', '2026-12-31', '2026-01-01', '2026-01-31', '2026-02-01', '2026-02-02'])(
    '%s : à toute heure',
    (date) => {
      expect(selectAt(date, 'Epi3')).toEqual(['N christmas']);
    },
  );

  it('finit avec Complies du 2 février ; le 3, le formulaire du temps', () => {
    expect(selectAt('2026-02-03', 'Epi4')).toEqual([' ordinary']);
    expect(selectAt('2027-02-03', 'Quadp2')).toEqual(['Q lent']);
  });

  it('passe avant la Septuagésime, qui peut tomber en janvier', () => {
    expect(selectAt('2035-01-22', 'Quadp1')).toEqual(['N christmas']);
  });

  it('ne prend ni novembre, ni mars, ni un autre 24', () => {
    expect(select('2026-11-24', { hour: 'vespers' })).toBe(' ordinary');
    expect(select('2026-03-01', { week: 'Quad2' })).toBe('Q lent');
  });
});

describe('Avent et Carême, d’après la semaine de l’office', () => {
  it('l’Avent', () => {
    expect(selectAt('2026-12-01', 'Adv1')).toEqual(['A advent']);
  });

  it('de la Septuagésime au Samedi saint', () => {
    for (const week of ['Quadp1', 'Quadp3', 'Quad1', 'Quad6']) {
      expect(select('2026-03-10', { week }), week).toBe('Q lent');
    }
    expect(select('2026-04-05', { week: 'Pasc0' })).toBe(' ordinary');
  });

  it('aux premières Vêpres, la semaine du lendemain : le samedi soir change de formulaire', () => {
    expect(select('2026-11-28', { week: 'Pent26' })).toBe(' ordinary');
    expect(select('2026-11-28', { week: 'Adv1', hour: 'vespers' })).toBe('A advent');
  });
});

describe('Annonciation, d’après l’office de l’heure', () => {
  it('le formulaire de l’Avent, en Carême ou transférée après Pâques', () => {
    expect(select('2026-03-25', { week: 'Quad5', file: 'Sancti/03-25' })).toBe('A annunciation');
    expect(select('2035-04-02', { week: 'Pasc1', file: 'Sancti/03-25' })).toBe('A annunciation');
  });

  it('dès ses premières Vêpres ; un 25 mars empêché garde le Carême', () => {
    expect(select('2026-03-24', { week: 'Quad5', file: 'Sancti/03-25', hour: 'vespers' })).toBe(
      'A annunciation',
    );
    expect(select('2035-03-25', { week: 'Pasc0', file: 'Tempora/Pasc0-0' })).toBe(' ordinary');
    expect(select('2032-03-25', { week: 'Quad6', file: 'Tempora/Quad6-4' })).toBe('Q lent');
  });
});
