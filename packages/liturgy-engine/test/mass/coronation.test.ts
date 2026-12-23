// Oraison du couronnement (lot P12) : renvoi de n. 450 (lu à la lettre) sur des numéros n. 91 imposés
// (jours empêchés fictifs), à travers le changement d'année et au début du domaine du moteur ; numéros
// qui empêchent (n. 449 : 1, 2, 3, 8, et eux seuls ; relecture de P12) ; date réglée un 28 février. Le
// point de décision a son test dans `test/rubric-decisions/papalCoronationAnniversary.test.ts`.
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

/** Numéro n. 91 d'un jour libre (IIIe classe) : il n'empêche pas l'oraison. */
const FREE_SLOT: PrecedenceSlot = 12;

/**
 * Oraison et décisions d'un jour, avec des numéros n. 91 imposés (`FREE_SLOT` pour les autres jours).
 * @param slots Numéro imposé par date « AAAA-MM-JJ ».
 */
function selectWithSlots(
  date: string,
  slots: Readonly<Record<string, PrecedenceSlot>>,
  settings: EngineSettingsInput,
) {
  const data = createTestCalendarData();
  const context = { settings: parseEngineSettings(settings), recorder: createExplanationRecorder() };
  const civil = parseCivilDate(date);
  const day = computeDayInDomain(civil, 'missa', data, context);
  const formulary = readMassFormulary(day, 1, createMassInput(day.candidates, 1, data, context));
  const readSlot = (target: typeof civil): PrecedenceSlot => slots[formatCivilDate(target)] ?? FREE_SLOT;
  const coronation = selectCoronation(formulary, { date: civil, slot: readSlot(civil), readSlot });
  return { coronation, decisions: listAppliedDecisions(context.recorder) };
}

/** Oraison et décisions d'un jour ; les jours de `impeded` ont le n° 3 (Ascension…). */
function selectOn(date: string, impeded: readonly string[], settings: EngineSettingsInput) {
  return selectWithSlots(date, Object.fromEntries(impeded.map((day) => [day, 3])), settings);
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

  it.each(Array.from({ length: 28 }, (_, index) => index + 1))(
    'anniversaire au n° %i du tableau n. 91 : omis seulement aux n° 1, 2, 3 et 8 (n. 449)',
    (slot) => {
      const isImpeded = [1, 2, 3, 8].includes(slot);
      const { coronation } = selectWithSlots('2026-12-30', { '2026-12-30': slot }, CONFIGURED);
      expect(coronation).toEqual(isImpeded ? null : { popeName: PIUS });
    },
  );

  it('n° 8 (Défunts, 2 novembre) : oraison renvoyée au 3 novembre', () => {
    const settings = { policy: 'current', papalCoronation: { month: 11, day: 2 }, popeName: PIUS };
    const slots = { '2026-11-02': 8 };
    expect(selectWithSlots('2026-11-02', slots, settings).coronation).toBeNull();
    expect(selectWithSlots('2026-11-03', slots, settings).coronation).toEqual({ popeName: PIUS });
  });

  it('date réglée au 28 février : dite les années communes et bissextiles (29 février refusé)', () => {
    const settings = { policy: 'current', papalCoronation: { month: 2, day: 28 }, popeName: PIUS };
    expect(selectOn('2027-02-28', [], settings).coronation).toEqual({ popeName: PIUS });
    expect(selectOn('2028-02-28', [], settings).coronation).toEqual({ popeName: PIUS });
    expect(selectOn('2028-02-29', [], settings).coronation).toBeNull();
  });
});
