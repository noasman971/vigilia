// Point de décision singleNocturnSundayVersicle (en attente ; réglage do ; CR n. 166c, 204) : verset du nocturne unique
// d'un dimanche. DO dit le premier aux temps qui ont leurs versets (Avent, Carême, Passion), le troisième ailleurs. Option
// first-nocturn : toujours le premier. Consultée tout dimanche au psautier, hors du temps pascal et du 24 décembre.
// Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { selectMatinsPsalmody } from '../../src/office/matins/nocturns.ts';
import type { EngineSettings } from '../../src/settings.ts';
import {
  buildTestList,
  createTestMatins,
  showNocturns,
  TEST_MATINS_PSALTER,
  type TestMatins,
} from '../support/matins.ts';
import { listRules } from '../support/minor-hours.ts';
import { officeSections } from '../support/office-texts.ts';

const FIRST_NOCTURN: EngineSettings = {
  policy: 'divinum-officium',
  overrides: { singleNocturnSundayVersicle: 'first-nocturn' },
};

const sunday = (week: string, date = '2026-07-05') =>
  ({
    file: `Tempora/${week}-0`,
    title: 'Dominica ficta Semiduplex',
    week,
    dayOfWeek: 0,
    date: parseCivilDate(date),
  }) as const;

/** Verset du nocturne, règles des versets, et traces de la décision. */
function readVersicle(
  day: TestMatins['day'],
  settings?: EngineSettings,
  headers: TestMatins['headers'] = [],
  psalter = TEST_MATINS_PSALTER,
) {
  const options = settings === undefined ? {} : { settings };
  const context = createTestMatins({ day, headers, psalter, ...options });
  const found = selectMatinsPsalmody(context);
  if ('kind' in found) throw new Error('Tableau absent.');
  return {
    versicle: showNocturns(found.nocturns)[0]!.versicle,
    rules: listRules(context).filter((id) => id.includes('versicle')),
    traces: listAppliedDecisions(context.texts.reader.decisions.recorder),
  };
}

describe('singleNocturnSundayVersicle', () => {
  it('do : hors des temps qui ont leurs versets, le troisième du psautier', () => {
    const { versicle, rules, traces } = readVersicle(sunday('Pent06'));
    expect(versicle).toBe('V. Versus Dies0 3.');
    expect(rules).toEqual(['matins.versicle-of-sunday']);
    expect(traces).toMatchObject([
      { decisionId: 'singleNocturnSundayVersicle', option: 'do', isDoOption: true, optionsDisagree: true },
    ]);
  });

  it('first-nocturn : le premier du psautier', () => {
    const { versicle, traces } = readVersicle(sunday('Pent06'), FIRST_NOCTURN);
    expect(versicle).toBe('V. Versus Dies0 1.');
    expect(traces).toMatchObject([{ option: 'first-nocturn', isDoOption: false, optionsDisagree: true }]);
    expect(readVersicle(sunday('Quadp1'), FIRST_NOCTURN).versicle).toBe('V. Versus Dies0 1.');
  });

  it.each([
    ['Avent', 'Adv2', 'V. Versus Adv 1.'],
    ['Carême', 'Quad3', 'V. Versus Quad 1.'],
    ['Passion', 'Quad5', 'V. Versus Quad5 1.'],
  ])('%s : le premier du temps, sous les deux options, qui s’accordent', (_, week, expected) => {
    for (const settings of [undefined, FIRST_NOCTURN]) {
      const { versicle, traces } = readVersicle(sunday(week), settings);
      expect(versicle).toBe(expected);
      expect(traces).toMatchObject([{ optionsDisagree: false }]);
    }
  });

  it('l’étape du verset porte la décision qui l’a choisi', () => {
    const context = createTestMatins({ day: sunday('Pent06'), settings: FIRST_NOCTURN });
    selectMatinsPsalmody(context);
    const steps = listRecordedSteps(context.texts.reader.decisions.recorder);
    expect(steps.filter(({ decision }) => decision !== null)).toMatchObject([
      {
        ruleId: 'matins.versicle-of-sunday',
        decision: { decisionId: 'singleNocturnSundayVersicle', option: 'first-nocturn' },
      },
    ]);
  });

  it('un verset que la base n’a pas se lit comme une absence, sous les deux options', () => {
    const psalter = officeSections('Psalterium/Psalmi/Psalmi matutinum', { Day0: 'Antiphona ficta.;;1' });
    for (const settings of [undefined, FIRST_NOCTURN]) {
      expect(readVersicle(sunday('Pent06'), settings, [], psalter).versicle).toBe('<Day0>');
    }
  });

  it('non consultée : en semaine, au temps pascal, le 24 décembre, ni avec des antiennes propres', () => {
    const own = officeSections('Tempora/Pent06-0', { 'Ant Matutinum': buildTestList('Propria', 9) });
    const cases = [
      readVersicle({ ...sunday('Pent06'), file: 'Tempora/Pent06-1', dayOfWeek: 1 }),
      readVersicle(sunday('Pasc2')),
      readVersicle(sunday('Adv4', '2028-12-24')),
      readVersicle(sunday('Pent06'), undefined, own),
    ];
    expect(cases.map(({ versicle }) => versicle)).toEqual([
      'V. Versus Dies1 3.',
      'V. Versus Pasch 1, allelúja.',
      'V. Versus Nat24.',
      'V. Versus Propria 3.',
    ]);
    expect(cases.flatMap(({ traces }) => traces)).toEqual([]);
  });
});
