// Candidat du sanctoral (lot P09 ; hc l. 201-267) : calendrier du jour, ligne de transfert, office
// transféré ailleurs, garde de S. Matthias, lecture, octave ôtée en Carême.
import { describe, expect, it } from 'vitest';
import {
  computeDayTransfer,
  computeSanctoralCandidate,
  computeTemporalCandidate,
  computeTemporalKey,
  createHeaderConditionContext,
  parseCivilDate,
  type OfficeStringInput,
} from '../../src/index.ts';
import {
  createDecisionContext,
  createTestCalendarData,
  rankHeaders,
  type TestCalendarInput,
  type TestHeader,
} from '../support/calendar-data.ts';

function sanctoralOf(date: string, input: TestCalendarInput) {
  const civil = parseCivilDate(date);
  const decisions = createDecisionContext();
  const office: OfficeStringInput = {
    data: createTestCalendarData(input),
    domain: 'horas',
    date: civil,
    conditions: createHeaderConditionContext(civil, 'horas'),
    decisions,
  };
  const transfer = computeDayTransfer(civil, decisions);
  return computeSanctoralCandidate(transfer, computeTemporalCandidate(transfer, office), office);
}

const saint = (file: string, rank = 'Titulus;;Simplex;;1.1'): TestHeader[] => rankHeaders(file, rank);

describe('computeSanctoralCandidate', () => {
  it('calendrier du jour, par position : le premier, puis ses commémoraisons', () => {
    const sanctoral = sanctoralOf('2026-07-07', {
      fixedEntries: [
        { monthDay: '07-07', file: 'Sancti/07-07a', position: 1 },
        { monthDay: '07-07', file: 'Sancti/07-07', position: 0 },
      ],
      headers: saint('Sancti/07-07'),
    });
    expect(sanctoral).toMatchObject({
      sanctoralKey: '07-07',
      calendarFiles: ['Sancti/07-07', 'Sancti/07-07a'],
      file: 'Sancti/07-07',
      commemorations: ['Sancti/07-07a'],
      isFromTransfer: false,
      arrivalDecision: null,
    });
    expect(sanctoral.office?.rank?.rank).toBe(1.1);
  });

  it('fête transférée ici : elle remplace le calendrier du jour', () => {
    const sanctoral = sanctoralOf('2035-04-02', {
      fixedEntries: [{ monthDay: '04-02', file: 'Sancti/04-02' }],
      headers: [...saint('Sancti/03-25', 'Titulus;;Duplex I classis;;6.5'), ...saint('Sancti/04-02')],
    });
    expect(sanctoral).toMatchObject({ file: 'Sancti/03-25', commemorations: [], isFromTransfer: true });
    expect(sanctoral.arrivalDecision?.decisionId).toBe('transferArrivalDayCommemorations');
  });

  it('fête transférée sur un jour vide, vigile ôtée (X/X) : pas de décision d’arrivée', () => {
    const empty = sanctoralOf('2035-04-03', { headers: saint('Sancti/03-19') });
    expect(empty).toMatchObject({ file: 'Sancti/03-19', arrivalDecision: null });
    const vigil = sanctoralOf('2022-06-23', { fixedEntries: [{ monthDay: '06-23', file: 'Sancti/06-23' }] });
    expect(vigil).toMatchObject({ file: 'Sancti/X/X', arrivalDecision: null, office: null });
  });

  it('fête du calendrier transférée ailleurs : pas d’office ici, les commémoraisons restent (hc l. 228-231)', () => {
    const sanctoral = sanctoralOf('2035-03-25', {
      fixedEntries: [
        { monthDay: '03-25', file: 'Sancti/03-25' },
        { monthDay: '03-25', file: 'Sancti/03-25c' },
      ],
      headers: saint('Sancti/03-25'),
    });
    expect(sanctoral).toMatchObject({
      file: null,
      commemorations: ['Sancti/03-25c'],
      transferredAway: { file: 'Sancti/03-25', destination: '04-02' },
      office: null,
    });
  });

  it('garde de S. Matthias (année bissextile, 23 février) : 02-23r, vigile ôtée', () => {
    const input: TestCalendarInput = {
      fixedEntries: [
        { monthDay: '02-23', file: 'Sancti/02-23' },
        { monthDay: '02-23', file: 'Sancti/02-23o' },
      ],
      headers: [...saint('Sancti/02-23r'), ...saint('Sancti/02-23')],
    };
    expect(sanctoralOf('2024-02-23', input)).toMatchObject({
      file: 'Sancti/02-23r',
      commemorations: [],
      isLeapYearGuardApplied: true,
    });
    expect(sanctoralOf('2026-02-23', input)).toMatchObject({
      file: 'Sancti/02-23',
      commemorations: ['Sancti/02-23o'],
      isLeapYearGuardApplied: false,
    });
  });

  it('année bissextile, 25 février : clé 02-24 (leapYearFeasts)', () => {
    const sanctoral = sanctoralOf('2024-02-25', {
      fixedEntries: [{ monthDay: '02-24', file: 'Sancti/02-24' }],
    });
    expect(sanctoral.sanctoralKey).toBe('02-24');
    expect(sanctoral.keyDecision?.decisionId).toBe('leapYearFeasts');
    expect(sanctoralOf('2026-02-25', {}).keyDecision).toBeNull();
  });

  it('fichier absent en latin : pas d’office', () => {
    const sanctoral = sanctoralOf('2026-07-07', {
      fixedEntries: [{ monthDay: '07-07', file: 'Sancti/07-07' }],
    });
    expect(sanctoral).toMatchObject({ file: 'Sancti/07-07', office: null });
  });

  it('jour d’octave en Carême : ôté, la commémoraison suivante prend sa place', () => {
    const input: TestCalendarInput = {
      fixedEntries: [
        { monthDay: '03-04', file: 'Sancti/03-04oct' },
        { monthDay: '03-04', file: 'Sancti/03-04' },
      ],
      headers: [
        ...rankHeaders('Tempora/Quad2-3', 'Feria IV;;Feria major;;2.2'),
        ...saint('Sancti/03-04oct', 'Die IV infra octavam;;Semiduplex;;2'),
        ...saint('Sancti/03-04'),
      ],
    };
    expect(sanctoralOf('2026-03-04', input)).toMatchObject({
      file: 'Sancti/03-04',
      commemorations: [],
      lentOctaveRemoved: 'Sancti/03-04oct',
    });
    // Hors du Carême : gardé.
    const july = { ...input, fixedEntries: [{ monthDay: '07-07', file: 'Sancti/03-04oct' }] };
    expect(sanctoralOf('2026-07-07', july)).toMatchObject({
      file: 'Sancti/03-04oct',
      lentOctaveRemoved: null,
    });
  });
});

describe('octave ôtée en Carême : bornes (hc l. 253-267 ; CR n. 74)', () => {
  /**
   * Une octave au calendrier du jour, suivie d'un saint ; temporal du jour (nom contrôlé). Titre de
   * remplissage : « infra octavam » ou « in octava », que le motif de DO (`/in.*octava/i`) prend tous deux.
   */
  function octaveDay(date: string, temporal: string, title = 'Die IV infra octavam'): TestCalendarInput {
    expect(`Tempora/${computeTemporalKey(parseCivilDate(date), 'horas')}`).toBe(temporal);
    const monthDay = date.slice(5);
    return {
      fixedEntries: [
        { monthDay, file: 'Sancti/MM-JJoct' },
        { monthDay, file: 'Sancti/MM-JJ' },
      ],
      headers: [
        ...rankHeaders(temporal, 'Feria;;Feria major;;2.2'),
        ...saint('Sancti/MM-JJoct', `${title};;Semiduplex;;2`),
        ...saint('Sancti/MM-JJ'),
      ],
    };
  }

  it.each([
    ['mercredi des Cendres', '2026-02-18', 'Tempora/Quadp3-3'],
    ['samedi après les Cendres', '2026-02-21', 'Tempora/Quadp3-6'],
    ['lundi de la Ire semaine', '2026-02-23', 'Tempora/Quad1-1'],
    ['lundi saint', '2026-03-30', 'Tempora/Quad6-1', 'Dies II in Octava'],
  ])('%s (%s, %s) : ôtée', (_name, date, temporal, title?: string) => {
    expect(sanctoralOf(date, octaveDay(date, temporal, title))).toMatchObject({
      file: 'Sancti/MM-JJ',
      lentOctaveRemoved: 'Sancti/MM-JJoct',
    });
  });

  it.each([
    ['mardi de la Quinquagésime', '2026-02-17', 'Tempora/Quadp3-2'],
    ['lundi de Pâques', '2026-04-06', 'Tempora/Pasc0-1'],
  ])('%s (%s, %s) : gardée', (_name, date, temporal) => {
    expect(sanctoralOf(date, octaveDay(date, temporal))).toMatchObject({
      file: 'Sancti/MM-JJoct',
      lentOctaveRemoved: null,
    });
  });
});
