// Oraison du couronnement (lot P12) : renvoi de n. 450 sur des numéros n. 91 imposés (jours empêchés
// fictifs), à travers le changement d'année et au début du domaine du moteur. Le point de décision a son
// test dans `test/rubric-decisions/papalCoronationAnniversary.test.ts`.
import { describe, expect, it } from 'vitest';
import { computeDayInDomain } from '../../src/compute-day.ts';
import { formatCivilDate, parseCivilDate } from '../../src/dates/civil-date.ts';
import { createExplanationRecorder, listAppliedDecisions } from '../../src/explanation/explanation-step.ts';
import { selectCoronation } from '../../src/mass/coronation.ts';
import { createMassInput } from '../../src/mass/mass-condition-context.ts';
import { readMassFormulary } from '../../src/mass/mass-formularies.ts';
import type { PrecedenceSlot } from '../../src/precedence/precedence-table.ts';
import { parseEngineSettings, type EngineSettingsInput } from '../../src/settings.ts';
import { createTestCalendarData } from '../support/calendar-data.ts';

/** Oraison et décisions d'un jour, avec des numéros n. 91 imposés (12 par défaut : non empêché). */
function selectOn(date: string, impeded: readonly string[], settings: EngineSettingsInput) {
  const data = createTestCalendarData();
  const context = { settings: parseEngineSettings(settings), recorder: createExplanationRecorder() };
  const civil = parseCivilDate(date);
  const day = computeDayInDomain(civil, 'missa', data, context);
  const formulary = readMassFormulary(day, 1, createMassInput(day.candidates, 1, data, context));
  const readSlot = (target: typeof civil): PrecedenceSlot =>
    impeded.includes(formatCivilDate(target)) ? 3 : 12;
  const coronation = selectCoronation(formulary, { date: civil, slot: readSlot(civil), readSlot });
  return { coronation, decisions: listAppliedDecisions(context.recorder) };
}

const PIUS = { accusative: 'Pium', ablative: 'Pio' };
const CONFIGURED = { policy: 'current', papalCoronation: { month: 12, day: 30 }, popeName: PIUS };

describe('selectCoronation', () => {
  it('renvoi à travers le changement d’année (30 et 31 décembre empêchés)', () => {
    const impeded = ['2026-12-30', '2026-12-31'];
    expect(selectOn('2026-12-30', impeded, CONFIGURED).coronation).toBeNull();
    expect(selectOn('2026-12-31', impeded, CONFIGURED).decisions).toEqual([]);
    expect(selectOn('2027-01-01', impeded, CONFIGURED).coronation).toEqual({ popeName: PIUS });
    expect(selectOn('2027-01-02', impeded, CONFIGURED).coronation).toBeNull();
  });

  it('suite de plus de 7 jours empêchés : plus de renvoi', () => {
    const impeded = Array.from({ length: 8 }, (_, index) => `2026-05-${String(18 + index).padStart(2, '0')}`);
    const overrides = { papalCoronationAnniversary: 'may-18-with-impediments' };
    expect(selectOn('2026-05-26', impeded, { policy: 'current', overrides }).coronation).toBeNull();
    const shorter = impeded.slice(0, 7);
    expect(selectOn('2026-05-25', shorter, { policy: 'current', overrides }).coronation).toEqual({
      popeName: null,
    });
  });

  it('jour réglé sans nom du pape : oraison dite avec « N. » ; nom sans jour : rien (relecture de P13)', () => {
    const settings = { policy: 'current', papalCoronation: { month: 12, day: 30 } };
    expect(selectOn('2026-12-30', [], settings).coronation).toEqual({ popeName: null });
    expect(selectOn('2026-12-30', [], { policy: 'current', popeName: PIUS }).coronation).toBeNull();
  });

  it('début du domaine (1583) : les jours d’avant 1583 ne sont pas lus', () => {
    expect(selectOn('1583-01-02', [], CONFIGURED).coronation).toBeNull();
  });
});
