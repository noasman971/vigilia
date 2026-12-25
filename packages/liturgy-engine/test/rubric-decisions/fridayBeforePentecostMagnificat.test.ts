// Point de décision fridayBeforePentecostMagnificat (en attente ; réglage do ; CR n. 194, VAR n. 26) : antienne du
// Magníficat des vendredis entre l'Ascension et la Pentecôte. DO garde celle de l'Ascension. Option preceding-sunday :
// celle des secondes Vêpres du dimanche qui précède. Consultée aux secondes Vêpres de ces deux féries. Textes de
// remplissage.
import { describe, expect, it } from 'vitest';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { selectGospelCanticle } from '../../src/office/lauds-vespers/gospel-canticle.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { createTestMajorHour, type TestMajorHour } from '../support/major-hours.ts';
import { officeSections } from '../support/office-texts.ts';

const FRIDAY = {
  file: 'Tempora/Pasc5-5',
  week: 'Pasc5',
  side: 3,
  dayOfWeek: 5,
  title: 'Feria ficta',
  commune: { type: 'ex', file: 'Tempora/Pasc5-4' },
} as const;
const SUNDAYS = [
  ...officeSections('Tempora/Pasc5-0', { 'Ant 3': 'Dominica quinta * ficta.' }),
  ...officeSections('Tempora/Pasc6-0', { 'Ant 3': 'Dominica sexta * ficta.' }),
];
const ASCENSION = officeSections('Tempora/Pasc5-4', {
  'Ant 2': 'Laudes ficta.',
  'Ant 3': 'Ascensio * ficta.',
});
const SUNDAY_OPTION: EngineSettings = {
  policy: 'divinum-officium',
  overrides: { fridayBeforePentecostMagnificat: 'preceding-sunday' },
};

/** Antienne, règles notées, traces de la décision. */
function readCanticle(input: TestMajorHour = {}, headers = [...ASCENSION, ...SUNDAYS]) {
  const hour = input.hour ?? 'vespers';
  const context = createTestMajorHour({ ...input, hour, headers, day: { ...FRIDAY, ...input.day } });
  const { antiphon } = selectGospelCanticle(context, hour);
  const { recorder } = context.texts.reader.decisions;
  return {
    antiphon: antiphon.kind === 'said' ? antiphon.text : antiphon,
    rules: listRecordedSteps(recorder).map(({ ruleId }) => ruleId),
    traces: listAppliedDecisions(recorder),
  };
}

describe('fridayBeforePentecostMagnificat', () => {
  it('do : celle de l’Ascension', () => {
    const { antiphon, rules, traces } = readCanticle();
    expect(antiphon).toBe('Ascensio * ficta, allelúja.');
    expect(rules).toContain('vespers.ascension-antiphon');
    expect(rules).not.toContain('vespers.preceding-sunday-antiphon');
    expect(traces).toMatchObject([
      {
        decisionId: 'fridayBeforePentecostMagnificat',
        option: 'do',
        isDoOption: true,
        optionsDisagree: true,
      },
    ]);
  });

  it.each([
    ['Tempora/Pasc5-5', 'Pasc5', 'Dominica quinta * ficta, allelúja.'],
    ['Tempora/Pasc6-5', 'Pasc6', 'Dominica sexta * ficta, allelúja.'],
  ])('preceding-sunday, %s : celle du dimanche qui précède', (file, week, expected) => {
    const { antiphon, rules, traces } = readCanticle({ settings: SUNDAY_OPTION, day: { file, week } });
    expect(antiphon).toBe(expected);
    expect(rules).toContain('vespers.preceding-sunday-antiphon');
    expect(rules).not.toContain('vespers.ascension-antiphon');
    expect(traces).toMatchObject([{ option: 'preceding-sunday', isDoOption: false, optionsDisagree: true }]);
  });

  it('preceding-sunday, antienne du dimanche absente : une absence, jamais une autre antienne', () => {
    const { antiphon } = readCanticle({ settings: SUNDAY_OPTION }, ASCENSION);
    expect(antiphon).toEqual({ kind: 'absence', file: 'Tempora/Pasc5-0', section: 'Ant 3' });
  });

  it.each<[string, TestMajorHour]>([
    ['Laudes', { hour: 'lauds', day: { side: 2 } }],
    ['le jeudi de l’Ascension', { day: { file: 'Tempora/Pasc5-4', dayOfWeek: 4, commune: null } }],
    ['un saint ce vendredi', { day: { file: 'Sancti/05-22' } }],
    ['les premières Vêpres du lendemain', { day: { side: 1 } }],
  ])('non consultée : %s', (_name, input) => {
    expect(readCanticle({ settings: SUNDAY_OPTION, ...input }).traces).toEqual([]);
  });
});
