// Point de décision septemberEmberUnderMatthew (désaccord, en attente ; CR n. 106, 108d ; VAR n. 37 ; OCC, code 3) :
// Quatre-Temps de septembre empêchés par S. Matthieu, un mercredi ou un vendredi. DO n'en fait mémoire qu'à Laudes
// (`hc` l. 1485, 1521). Titres et sections de remplissage.
import { describe, expect, it } from 'vitest';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { describeHourDecision, NOT_CONSULTED } from '../support/hour-decisions.ts';
import { computeTestHour, listOfficeRules, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

// Mercredi 21 septembre 2022 : S. Matthieu, sur le mercredi des Quatre-Temps.
const FERIA = 'Tempora/Pent15-3';
const RANK = 'Feria Quarta Quattuor Temporum Septembris;;Feria major;;4.9';
const INPUT = {
  headers: [
    ...commemoratedHeaders(FERIA, RANK, undefined, 'Ant 3'),
    ...officeHeaders('Tempora/Pent15-4', 'Feria Quinta;;Feria;;1'),
    ...officeHeaders('Sancti/09-21', 'S. Matthæi ficti;;Duplex II classis;;5'),
  ],
  fixedEntries: saintsOf('Sancti/09-21'),
};
const OUTCOMES = {
  do: 'mémoire à Laudes seulement',
  'laudes-and-vespers': 'mémoire à Laudes et aux Vêpres',
};
const VESPERS = ['2022-09-21', 'vespers', INPUT] as const;

describe('septemberEmberUnderMatthew', () => {
  it('do : aucune mémoire aux Vêpres, et la raison', () => {
    const office = computeTestHour(...VESPERS);
    expect(office).toMatchObject({ file: 'Sancti/09-21', side: 3, commemorations: [] });
    expect(describeHourDecision(office, 'septemberEmberUnderMatthew')).toEqual({
      traces: [{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.september-ember-without-memory'],
    });
    // La règle commune cite le Code (n. 108, mémoires ordinaires) : elle trancherait la question. Elle n'est pas notée.
    expect(listOfficeRules(office)).not.toContain('concurrence.day-memory-without-vespers');
  });

  it('laudes-and-vespers : la mémoire de la férie', () => {
    const settings = { overrides: { septemberEmberUnderMatthew: 'laudes-and-vespers' } };
    const office = computeTestHour(...VESPERS, settings);
    expect(office.commemorations).toMatchObject([{ file: FERIA, origin: 'day', side: 3 }]);
    expect(describeHourDecision(office, 'septemberEmberUnderMatthew')).toEqual({
      traces: [{ option: 'laudes-and-vespers', outcomes: OUTCOMES, optionsDisagree: true }],
      rules: ['concurrence.september-ember-memory'],
    });
  });

  it('réglage courant : do ; à Laudes, la mémoire se dit, et rien n’est demandé', () => {
    const current = computeTestHour(...VESPERS, { policy: 'current' });
    expect(describeHourDecision(current, 'septemberEmberUnderMatthew').traces).toMatchObject([
      { option: 'do' },
    ]);
    const headers = [...INPUT.headers, ...commemoratedHeaders(FERIA, RANK)];
    const lauds = computeTestHour('2022-09-21', 'lauds', { ...INPUT, headers });
    expect(lauds.commemorations).toMatchObject([{ file: FERIA, side: 2 }]);
    expect(describeHourDecision(lauds, 'septemberEmberUnderMatthew')).toEqual(NOT_CONSULTED);
  });

  it('non consultée : un samedi (l’office de la férie finit après None), ou une férie ordinaire', () => {
    // 21 septembre 2024 : samedi des Quatre-Temps. La concurrence a déjà ôté le temporal du jour, devant le dimanche.
    const saturday = computeTestHour('2024-09-21', 'vespers', {
      headers: [
        ...commemoratedHeaders('Tempora/Pent17-6', RANK, undefined, 'Ant 3'),
        ...officeHeaders('Tempora/Pent18-0', 'Dominica;;Semiduplex;;5'),
        ...officeHeaders('Sancti/09-21', 'S. Matthæi ficti;;Duplex II classis;;5'),
      ],
      fixedEntries: saintsOf('Sancti/09-21'),
    });
    expect(saturday).toMatchObject({
      file: 'Sancti/09-21',
      side: 3,
      concurrent: { file: 'Tempora/Pent18-0' },
      commemorations: [],
    });
    expect(describeHourDecision(saturday, 'septemberEmberUnderMatthew')).toEqual(NOT_CONSULTED);
    const headers = [
      ...INPUT.headers.filter(({ file }) => file !== FERIA),
      ...officeHeaders(FERIA, 'Feria Quarta;;Feria major;;4.9'),
    ];
    const ordinary = computeTestHour('2022-09-21', 'vespers', { ...INPUT, headers });
    expect(describeHourDecision(ordinary, 'septemberEmberUnderMatthew')).toEqual(NOT_CONSULTED);
  });
});
