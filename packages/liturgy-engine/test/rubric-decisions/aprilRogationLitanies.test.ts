// Point de décision aprilRogationLitanies (en attente ; réglage do ; CR n. 88, 90 ; VAR n. 27) : litanies des saints à la fin de
// Laudes, le lundi des Rogations qui tombe en avril. DO les dit (il ne regarde que le mois) ; option none-in-office : rien
// dans l'office, avril ou mai. Consultée par l'assemblage d'une heure (lot L8), pas encore vue par la comparaison
// (`DECISION_POINTS_NOT_MEASURED`). Gabarits et textes de remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { composeHour } from '../../src/office/compose-hour.ts';
import { listScriptSections } from '../../src/office/hour-script-section.ts';
import { buildHourScript } from '../../src/office/hour-script.ts';
import { createTestHourContext, type TestHour } from '../support/hour-context.ts';
import { createTestProviders } from '../support/hour-providers.ts';

/** Lundi des Rogations, 28 avril 2008. */
const APRIL = {
  date: '2008-04-28',
  office: { week: 'Pasc5', dayOfWeek: 1, file: 'Tempora/Pasc5-1', origin: 'temporal' },
  rule: ['Laudes Litania'],
} as const satisfies TestHour;

const OUTCOMES = { do: 'litanies à la fin de Laudes', 'none-in-office': 'pas de litanies à l’office' };

/** Dernière section, règles suivies (et l'issue de chacune), traces de la décision. */
function describeLauds(given: TestHour) {
  const context = createTestHourContext(given);
  const script = buildHourScript(context, createTestProviders().providers);
  const { recorder } = context.reader.decisions;
  return {
    last: listScriptSections(script.sections).at(-1),
    rules: listRecordedSteps(recorder).map(({ ruleId, parameters }) => [ruleId, parameters]),
    traces: listAppliedDecisions(recorder),
  };
}

/** Étiquettes de l'heure à lire (`composeHour`). */
const listComposedTitles = (given: TestHour) =>
  composeHour(createTestHourContext(given), createTestProviders().providers).parts.map(({ title }) => title);

describe('aprilRogationLitanies', () => {
  it('do : les litanies finissent Laudes', () => {
    const given = { ...APRIL, overrides: { aprilRogationLitanies: 'do' } };
    const { last, rules, traces } = describeLauds(given);
    expect(last?.label).toBe('Litaniæ');
    expect(listComposedTitles(given).at(-1)).toBe('Litaniæ');
    expect(rules).toEqual([['hour.april-rogation-litanies', { outcome: 'dites' }]]);
    expect(traces).toMatchObject([
      { decisionId: 'aprilRogationLitanies', option: 'do', outcomes: OUTCOMES, optionsDisagree: true },
    ]);
  });

  it('none-in-office : rien, et la conclusion ordinaire revient', () => {
    const given = { ...APRIL, overrides: { aprilRogationLitanies: 'none-in-office' } };
    const { last, rules, traces } = describeLauds(given);
    expect(last).toEqual({ label: 'Conclusio', text: '&Dominus_vobiscum' });
    expect(listComposedTitles(given)).not.toContain('Litaniæ');
    expect(rules).toEqual([['hour.april-rogation-litanies', { outcome: 'non dites' }]]);
    expect(traces).toMatchObject([
      {
        decisionId: 'aprilRogationLitanies',
        option: 'none-in-office',
        isDoOption: false,
        outcomes: OUTCOMES,
        optionsDisagree: true,
      },
    ]);
  });

  it.each([
    ['la règle de la mémoire', { ...APRIL, rule: [], commemorationRule: APRIL.rule }],
    ['la règle de l’Écriture', { ...APRIL, rule: [], scriptureRule: APRIL.rule }],
  ])('consultée aussi pour %s', (_, given) => {
    expect(describeLauds(given).traces).toHaveLength(1);
  });

  it.each([
    ['sans « Laudes Litania »', { ...APRIL, rule: [] }],
    ['la règle d’un saint', { ...APRIL, office: { week: 'Pasc5', dayOfWeek: 1 } }],
    ['en mai', { ...APRIL, date: '2026-05-11' }],
    [
      'le 25 avril : litanies majeures',
      { ...APRIL, date: '2008-04-25', office: { ...APRIL.office, dayOfWeek: 5 } },
    ],
  ] as const satisfies readonly (readonly [string, TestHour])[])('non consultée : %s', (_, given) => {
    expect(describeLauds(given).traces).toEqual([]);
  });

  it('la règle d’un saint vaut le 25 avril, seul jour où DO ne l’oublie pas', () => {
    // Lundi de Pâques le 25 : les litanies majeures passent au mardi, et la règle du saint reste lue.
    const office = { week: 'Pasc0', dayOfWeek: 1 } as const;
    expect(describeLauds({ ...APRIL, date: '2011-04-25', office }).traces).toHaveLength(1);
  });
});
