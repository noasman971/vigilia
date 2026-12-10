// Transferts d'un jour (lot P09) : fichiers d'une valeur, destination d'un office transféré
// (`transfered`), ligne du jour après les décisions.
import { describe, expect, it } from 'vitest';
import {
  computeDayTransfer,
  computeTransferTable,
  describeTransferYear,
  DIVINUM_OFFICIUM_TRANSFER_CHOICES,
  findDayTransferDestination,
  findTransferDestination,
  isMissionSunday,
  listAppliedDecisions,
  listTransferFiles,
  parseCivilDate,
} from '../../src/index.ts';
import { createDecisionContext } from '../support/calendar-data.ts';

const tableOf = (year: number) =>
  computeTransferTable(describeTransferYear(year), DIVINUM_OFFICIUM_TRANSFER_CHOICES);

describe('listTransferFiles (hc l. 106-115)', () => {
  it('« ~ » sépare les fichiers ; sans « Tempora », le fichier est dans Sancti', () => {
    expect(listTransferFiles('03-25')).toEqual(['Sancti/03-25']);
    expect(listTransferFiles('Tempora/Nat2-0')).toEqual(['Tempora/Nat2-0']);
    expect(listTransferFiles('Tempora/Nat1-0~12-29')).toEqual(['Tempora/Nat1-0', 'Sancti/12-29']);
    expect(listTransferFiles('../Commune/Propaganda')).toEqual(['Sancti/../Commune/Propaganda']);
    expect(listTransferFiles('X/X')).toEqual(['Sancti/X/X']);
  });
});

describe('findTransferDestination (transfered, Dir l. 233-290)', () => {
  it('fête transférée ailleurs : la clé d’arrivée', () => {
    expect(findTransferDestination('Sancti/03-25', tableOf(2035))).toBe('04-02');
    expect(findTransferDestination('Sancti/03-19', tableOf(2035))).toBe('04-03');
    expect(findTransferDestination('Sancti/06-24', tableOf(2022))).toBe('06-25');
  });

  it('valeur qui commence par sa clé (même jour), valeur du temporal, fichier absent : rien', () => {
    expect(findTransferDestination('Sancti/08-06', tableOf(2023))).toBeNull();
    expect(findTransferDestination('Sancti/01-01', tableOf(2026))).toBeNull();
    expect(findTransferDestination('Tempora/Nat2-0', tableOf(2026))).toBeNull();
  });
});

describe('findDayTransferDestination', () => {
  it('2035 : les deux options donnent deux jours, la décision choisit et laisse sa trace', () => {
    const context = createDecisionContext();
    const transfer = computeDayTransfer(parseCivilDate('2035-03-19'), context);
    const away = findDayTransferDestination('Sancti/03-19', transfer, context);
    expect(away).toMatchObject({ destination: '04-03', decision: { option: 'do', optionsDisagree: true } });
    const josephFirst = createDecisionContext('divinum-officium', {
      annunciationAndJosephAfterEaster: 'joseph-first',
    });
    expect(findDayTransferDestination('Sancti/03-19', transfer, josephFirst)?.destination).toBe('04-02');
  });

  it('même jour sous les deux options, ou pas de transfert : aucune décision', () => {
    const context = createDecisionContext();
    const transfer = computeDayTransfer(parseCivilDate('2022-06-24'), context);
    expect(findDayTransferDestination('Sancti/06-24', transfer, context)).toEqual({
      destination: '06-25',
      decision: null,
    });
    expect(findDayTransferDestination('Sancti/07-07', transfer, context)).toBeNull();
    expect(listAppliedDecisions(context.recorder)).toEqual([]);
  });
});

describe('isMissionSunday', () => {
  it('dimanche du 18 au 24 octobre', () => {
    expect(isMissionSunday(parseCivilDate('2026-10-18'))).toBe(true);
    expect(isMissionSunday(parseCivilDate('2026-10-25'))).toBe(false);
    expect(isMissionSunday(parseCivilDate('2026-10-20'))).toBe(false);
  });
});

describe('computeDayTransfer', () => {
  it('Saint Nom : fichier du temporal, confirmation holyNamePlacement', () => {
    const context = createDecisionContext();
    const transfer = computeDayTransfer(parseCivilDate('2026-01-04'), context);
    expect(transfer).toMatchObject({
      temporalFile: 'Tempora/Nat2-0',
      sanctoralFile: null,
      commemorations: [],
    });
    expect(transfer.decision?.decisionId).toBe('holyNamePlacement');
    expect(listAppliedDecisions(context.recorder)).toHaveLength(1);
  });

  it('jour sans ligne : rien, aucune décision', () => {
    const context = createDecisionContext();
    const transfer = computeDayTransfer(parseCivilDate('2026-07-07'), context);
    expect(transfer).toMatchObject({
      entry: null,
      temporalFile: null,
      sanctoralFile: null,
      missionSunday: null,
    });
    expect(listAppliedDecisions(context.recorder)).toEqual([]);
  });

  it('valeur du sanctoral : fichier, et commémoraisons effacées', () => {
    const transfer = computeDayTransfer(parseCivilDate('2022-06-25'), createDecisionContext());
    expect(transfer).toMatchObject({ temporalFile: null, sanctoralFile: 'Sancti/06-24', commemorations: [] });
    expect(transfer.decision).toBeNull();
  });
});
