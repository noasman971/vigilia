// Préface (lot P12) : chaîne de `prefatio` de DO (missa/propers.pl, l. 1088-1135), sous la politique de
// fidélité. Les cinq points de décision de la préface ont leurs tests dans `test/rubric-decisions/`.
// Relecture de P12, second tour : phrase de l'explication quand la section manque à Ordo/Prefationes.
import { describe, expect, it } from 'vitest';
import { getRuleCatalogueEntry } from '../../src/explanation/rule-catalogue.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { planTestMass, readFirstMass } from '../support/mass-plan.ts';

const temporal = (file: string, rank: string, rule?: string) => ({
  headers: officeHeaders(file, rank, rule),
});
const sanctoral = (monthDay: string, rank: string, rule?: string) => ({
  headers: officeHeaders(`Sancti/${monthDay}`, rank, rule),
  fixedEntries: [{ monthDay, file: `Sancti/${monthDay}` }],
});
const FERIA = 'Feria;;Feria;;1';
const FEAST = 'Festum fictum;;Duplex;;3';

describe('chaîne de la préface', () => {
  it.each([
    [
      'Prefatio1960 avant Prefatio',
      '2026-07-07',
      sanctoral('07-07', FEAST, 'Prefatio=Cord\nPrefatio1960=Trinitate'),
      'Trinitate',
    ],
    ['Prefatio de la règle', '2026-07-07', sanctoral('07-07', FEAST, 'Prefatio=Cord'), 'Cord'],
    [
      'section absente de Ordo/Prefationes',
      '2026-07-07',
      sanctoral('07-07', FEAST, 'Prefatio=Inexistens'),
      null,
    ],
    ['octave de Noël', '2026-12-29', sanctoral('12-29', FEAST), 'Nat'],
    ['temps de l’Épiphanie (7 au 13 janvier)', '2026-01-08', sanctoral('01-08', FEAST), 'Epi'],
    ['Carême', '2026-02-24', temporal('Tempora/Quad1-2', FERIA), 'Quad'],
    ['temps de la Passion', '2026-03-24', temporal('Tempora/Quad5-2', FERIA), 'Quad5'],
    ['temps pascal', '2026-04-14', temporal('Tempora/Pasc1-2', FERIA), 'Pasch'],
    ['mercredi avant l’Ascension', '2026-05-13', temporal('Tempora/Pasc5-3', FERIA), 'Pasch'],
    ['Ascension', '2026-05-14', temporal('Tempora/Pasc5-4', FERIA), 'Asc'],
    ['octave de la Pentecôte', '2026-05-26', temporal('Tempora/Pasc7-2', FERIA), 'Spiritu'],
    [
      'Vierge (rang « Beata Maria Virgo »)',
      '2026-07-07',
      sanctoral('07-07', 'Beata Maria Virgo ficta;;Duplex;;3'),
      'Maria',
    ],
    [
      'apôtre (commun C4b)',
      '2026-07-07',
      sanctoral('07-07', 'Festum fictum;;Duplex;;3;;vide C4b'),
      'Apostolis',
    ],
    [
      'messe des défunts',
      '2026-07-07',
      sanctoral('07-07', 'Missa Defunctorum ficta;;Duplex;;3'),
      'Defunctorum',
    ],
    [
      'dimanche',
      '2026-07-05',
      temporal('Tempora/Pent06-0', 'Dominica;;Semiduplex Dominica minor;;5'),
      'Trinitate',
    ],
    ['férie', '2026-07-07', temporal('Tempora/Pent06-2', FERIA), 'Communis'],
  ])('%s', (_, date, input, preface) => {
    expect(readFirstMass(planTestMass(date, input)).preface).toBe(preface);
  });

  it('préface du commun (« ex C… » ; la messe lit un commun C<chiffre> dans l’office)', () => {
    const input = {
      headers: [
        ...officeHeaders('Sancti/07-07', 'Festum fictum;;Duplex;;3;;ex C5'),
        ...officeHeaders('Commune/C5', 'Commune fictum;;Duplex;;3', 'Prefatio=Sanctis'),
      ],
      fixedEntries: [{ monthDay: '07-07', file: 'Sancti/07-07' }],
    };
    const mass = readFirstMass(planTestMass('2026-07-07', input));
    expect(mass.commune).toBe('Commune/C5');
    expect(mass.preface).toBe('Sanctis');
  });

  it('section absente de Ordo/Prefationes : clé nulle, phrase « aucune »', () => {
    const planned = planTestMass('2026-07-07', sanctoral('07-07', FEAST, 'Prefatio=Inexistens'));
    expect(readFirstMass(planned).preface).toBeNull();
    const step = planned.steps.find((candidate) => candidate.ruleId === 'mass.preface');
    const phrase = getRuleCatalogueEntry('mass.preface').summary.replace(/\{(\w+)\}/gu, (_, name: string) =>
      String(step?.parameters[name]),
    );
    expect(phrase).toBe('Messe 1 : préface aucune (Inexistens absente).');
  });
});
