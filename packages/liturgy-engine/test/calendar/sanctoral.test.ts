// Candidat du sanctoral (lot P09 ; hc l. 201-266) : calendrier du jour, ligne de transfert, office
// transféré ailleurs, garde de S. Matthias, lecture, octave ôtée en Carême.
import { describe, expect, it } from 'vitest';
import {
  computeDayTransfer,
  computeSanctoralCandidate,
  computeTemporalCandidate,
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

  it('fête du calendrier transférée ailleurs : pas d’office ici, les commémoraisons restent (hc l. 225-228)', () => {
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
