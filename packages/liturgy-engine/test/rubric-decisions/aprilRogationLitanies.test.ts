// Point de décision aprilRogationLitanies (en attente ; réglage do ; CR n. 88, 90 ; VAR n. 27) : litanies des saints à la
// fin de Laudes, le lundi des Rogations qui tombe en avril. DO les dit (« Laudes Litania » de la [Rule]) et abrège la
// conclusion. Option none-in-office : rien dans l'office, comme en mai. Qui la lit, et quels jours :
// `test/office/hour-script.test.ts`. Gabarits de remplissage.
import { describe, expect, it } from 'vitest';
import { composeHour } from '../../src/office/compose-hour.ts';
import { createTestHourContext, type TestHour } from '../support/hour-context.ts';
import { createTestProviders } from '../support/hour-providers.ts';

const APRIL = {
  date: '2035-04-30',
  office: { week: 'Pasc5', dayOfWeek: 1, file: 'Tempora/Pasc5-1', origin: 'temporal' },
  rule: ['Laudes Litania'],
} as const satisfies TestHour;

/** Dernières étiquettes de Laudes, issue de la règle, traces de la décision. */
function readLauds(given: TestHour = {}) {
  const { parts, explanation } = composeHour(
    createTestHourContext({ ...APRIL, ...given }),
    createTestProviders().providers,
  );
  return {
    title: parts.at(-1)?.title,
    outcome: explanation.steps.find(({ ruleId }) => ruleId === 'hour.april-rogation-litanies')?.parameters,
    traces: explanation.decisions.filter(({ decisionId }) => decisionId === 'aprilRogationLitanies'),
  };
}

const OUTCOMES = { do: 'litanies à la fin de Laudes', 'none-in-office': 'pas de litanies à l’office' };

describe('aprilRogationLitanies', () => {
  it('do : les litanies finissent Laudes', () => {
    const { title, outcome, traces } = readLauds();
    expect(title).toBe('Litaniæ');
    expect(outcome).toEqual({ outcome: 'dites' });
    expect(traces).toMatchObject([{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }]);
  });

  it('none-in-office : la conclusion ordinaire finit Laudes', () => {
    const { title, outcome, traces } = readLauds({ overrides: { aprilRogationLitanies: 'none-in-office' } });
    expect(title).toBe('Conclusio');
    expect(outcome).toEqual({ outcome: 'non dites' });
    expect(traces).toMatchObject([{ option: 'none-in-office', isDoOption: false, optionsDisagree: true }]);
  });

  it.each([
    ['en mai', { date: '2026-05-11' }],
    ['le 25 avril : litanies majeures', { date: '2026-04-25', office: { week: 'Pasc2', dayOfWeek: 6 } }],
  ] as const)('non consultée : %s', (_, given) => {
    expect(readLauds(given).traces).toEqual([]);
  });
});
