// Point de décision january12Scripture (en attente ; réglage do ; CR n. 213, VAR n. 24) : 12 janvier, veille du Ier
// dimanche après l'Épiphanie. L'office du jour a déjà le début de la Ire épître aux Corinthiens ; DO le remet à la 3e
// leçon, à la place de la suite. Option each-verse-once : les trois leçons de l'office. Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { buildTestLessons, createTestMatins, showLessons, type TestMatins } from '../support/matins.ts';
import { officeSections } from '../support/office-texts.ts';

const EACH_VERSE_ONCE: EngineSettings = {
  policy: 'divinum-officium',
  overrides: { january12Scripture: 'each-verse-once' },
};

const SCRIPTURE = 'Tempora/Nat12';
const SUNDAY = 'Tempora/Epi1-0a';
const HEADERS = [
  ...officeSections(SCRIPTURE, {
    Lectio1: 'Caput.\n!1 Cor 1:1-3',
    Lectio2: '!1 Cor 1:4-9',
    Lectio3: '!1 Cor 1:10-13',
  }),
  ...buildTestLessons(SCRIPTURE, 'Feria', [], [1, 2, 3]),
  ...officeSections(SUNDAY, { Lectio1: 'Caput.\n!1 Cor 1:1-3', Responsory1: 'R. Dominica primum' }),
];

/** Samedi 12 janvier 2030 ; `date` et `dayOfWeek` pour un autre jour. */
function read(
  settings?: EngineSettings,
  day: TestMatins['day'] = {},
  rule = 'Lectio1 tempora',
  others: TestMatins = {},
) {
  const context = createTestMatins({
    day: {
      file: 'Sancti/01-12',
      title: 'Die Duodecima Januarii',
      date: parseCivilDate('2030-01-12'),
      dayOfWeek: 6,
      week: 'Nat12',
      scriptureFile: SCRIPTURE,
      ...day,
    },
    rank: 1.8,
    rule,
    headers: HEADERS,
    ...others,
    ...(settings === undefined ? {} : { settings }),
  });
  const lessons = showLessons(context);
  const { recorder } = context.texts.reader.decisions;
  return { lessons, traces: listAppliedDecisions(recorder), steps: listRecordedSteps(recorder) };
}

describe('january12Scripture', () => {
  it('do : la 3e leçon redit la première', () => {
    const { lessons, traces, steps } = read();
    expect(lessons).toEqual([
      'Caput. !1 Cor 1:1-3 / Feria 1',
      '!1 Cor 1:4-9 / Feria 2+',
      'Caput. !1 Cor 1:1-3 / Te Deum',
    ]);
    expect(traces).toMatchObject([
      {
        decisionId: 'january12Scripture',
        option: 'do',
        optionsDisagree: true,
        outcomes: { do: '!1 Cor 1:1-3', 'each-verse-once': '!1 Cor 1:10-13' },
      },
    ]);
    expect(steps.filter(({ decision }) => decision !== null)).toMatchObject([
      { ruleId: 'matins.scripture-before-january-13', decision: { option: 'do' } },
    ]);
  });

  it('do : sans *Te Deum*, le répons du dimanche suit la leçon qu’il remet', () => {
    const lent = 'Lectio1 tempora\nno Te Deum';
    expect(read(undefined, {}, lent).lessons[2]).toBe('Caput. !1 Cor 1:1-3 / Dominica+');
    expect(read(EACH_VERSE_ONCE, {}, lent).lessons[2]).toBe('!1 Cor 1:10-13 / Feria 3+');
  });

  it('each-verse-once : la suite de l’épître, chaque verset une fois', () => {
    const { lessons, traces } = read(EACH_VERSE_ONCE);
    expect(lessons[2]).toBe('!1 Cor 1:10-13 / Te Deum');
    expect(traces).toMatchObject([{ option: 'each-verse-once', isDoOption: false }]);
  });

  it.each<[string, TestMatins['day']]>([
    ['un 12 janvier en semaine', { date: parseCivilDate('2026-01-12'), dayOfWeek: 1 }],
    ['un samedi 11 janvier', { date: parseCivilDate('2031-01-11') }],
    ['un samedi 12 décembre', { date: parseCivilDate('2026-12-12') }],
  ])('non consultée : %s', (_, day) => {
    const { lessons, traces } = read(undefined, day);
    expect(lessons[2]).toBe('!1 Cor 1:10-13 / Te Deum');
    expect(traces).toEqual([]);
  });

  // Réglage courant de saturdayJanuary12Office : ce samedi a l'office de la Vierge, dont la 3e leçon est celle du mois.
  it('non consultée : le samedi de la Vierge, dont la 3e leçon est celle du mois', () => {
    const file = 'Commune/C10';
    const { lessons, traces, steps } = read(
      undefined,
      { file, title: 'Sanctæ Mariæ Sabbato', commune: { type: 'vide', file } },
      '',
      {
        communeRule: 'Special Lectio 3',
        headers: [
          ...HEADERS,
          ...officeSections(file, { 'Lectio M011': 'Mensis Januarii.', 'Lectio M01': 'Mensis Januarii.' }),
        ],
      },
    );
    expect(lessons).toEqual([
      'Caput. !1 Cor 1:1-3 / Feria 1',
      '!1 Cor 1:4-9 & !1 Cor 1:10-13 / Feria 3+',
      'Mensis Januarii. / Te Deum',
    ]);
    expect(traces).toEqual([]);
    expect(steps.map(({ ruleId }) => ruleId)).not.toContain('matins.scripture-before-january-13');
  });
});
