// Candidat du temporal (lot P09 ; hc l. 136-199) : fichier du jour, remplacement de 1960, transfert
// d'un fichier du temporal, existence du fichier, semaine du XXIIIe dimanche omis.
import { describe, expect, it } from 'vitest';
import {
  computeDayTransfer,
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
} from '../support/calendar-data.ts';

function temporalOf(date: string, input: TestCalendarInput, domain: 'horas' | 'missa' = 'horas') {
  const civil = parseCivilDate(date);
  const decisions = createDecisionContext();
  const office: OfficeStringInput = {
    data: createTestCalendarData(input),
    domain,
    date: civil,
    conditions: createHeaderConditionContext(civil, domain),
    decisions,
  };
  return computeTemporalCandidate(computeDayTransfer(civil, decisions), office);
}

describe('computeTemporalCandidate', () => {
  it('fichier du jour : semaine de getweek et jour de la semaine', () => {
    const temporal = temporalOf('2026-07-07', {
      headers: rankHeaders('Tempora/Pent06-2', 'Feria III;;Feria;;1'),
    });
    expect(temporal).toMatchObject({ week: 'Pent06', dayFile: 'Tempora/Pent06-2', file: 'Tempora/Pent06-2' });
    expect(temporal).toMatchObject({ substitution: null, isTransferredIn: false, weekDecision: null });
    expect(temporal.office?.rank?.rank).toBe(1);
  });

  it('janvier : nom sans jour de la semaine (Nat02)', () => {
    expect(temporalOf('2026-01-02', {}).dayFile).toBe('Tempora/Nat02');
  });

  it('remplacement de 1960 (Generale.txt) : le fichier remplacé est lu', () => {
    const temporal = temporalOf('2026-07-07', {
      temporalSubstitutions: [['Tempora/Pent06-2', 'Tempora/Pent06-2r']],
      headers: rankHeaders('Tempora/Pent06-2r', 'Feria III;;Feria;;1'),
    });
    expect(temporal).toMatchObject({ substitution: 'Tempora/Pent06-2r', file: 'Tempora/Pent06-2r' });
    expect(temporal.office?.file).toBe('Tempora/Pent06-2r');
  });

  it('remplacement vers un fichier hors du temporal : ignoré', () => {
    const temporal = temporalOf('2026-07-07', {
      temporalSubstitutions: [['Tempora/Pent06-2', 'Sancti/07-07']],
    });
    expect(temporal).toMatchObject({ substitution: null, file: 'Tempora/Pent06-2' });
  });

  it('fichier du temporal transféré ici (Saint Nom, T1)', () => {
    const temporal = temporalOf('2026-01-04', {
      headers: rankHeaders('Tempora/Nat2-0', 'Titulus;;Duplex II classis;;5'),
    });
    expect(temporal).toMatchObject({
      dayFile: 'Tempora/Nat04',
      file: 'Tempora/Nat2-0',
      isTransferredIn: true,
    });
    expect(temporal.office?.rank?.rank).toBe(5);
  });

  it('fichier absent en latin : pas d’office', () => {
    const temporal = temporalOf('2026-07-07', {
      headers: rankHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1', ['missa']),
    });
    expect(temporal.file).toBe('Tempora/Pent06-2');
    expect(temporal.office).toBeNull();
    expect(
      temporalOf(
        '2026-07-07',
        { headers: rankHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1', ['horas']) },
        'missa',
      ).office?.readingDomain,
    ).toBe('horas');
  });
});
