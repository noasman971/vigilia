// Point de décision saintJamesEpistleBeginning (en attente ; réglage do ; CR n. 212, 220a) : dimanche du temps pascal dont
// la veille civile ouvrait déjà l'épître, au fichier de la fête de l'apôtre. DO dit les leçons du lundi ; option
// epistle-beginning : le début de l'épître. Textes de remplissage.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { buildTestLessons, createTestMatins, showLessons, type TestMatins } from '../support/matins.ts';
import { officeSections } from '../support/office-texts.ts';

const EPISTLE_BEGINNING: EngineSettings = {
  policy: 'divinum-officium',
  overrides: { saintJamesEpistleBeginning: 'epistle-beginning' },
};

const FILE = 'Tempora/Pasc4-0';
const HEADERS = [
  ...officeSections(FILE, {
    Lectio1: 'Incipit.\n!Jas 1:1-6',
    Lectio2: '!Jas 1:7-11',
    Lectio3: '!Jas 1:12-16',
    Lectio7: 'Homilia.',
  }),
  ...buildTestLessons(FILE, 'Dominica', [], [1, 3]),
  ...officeSections('Tempora/Pasc4-1', {
    Lectio1: '!Jas 1:17-20',
    Lectio2: '!Jas 1:21-25',
    Responsory1: 'R. Lunæ',
  }),
  // La fête de l'apôtre, au fichier du 1er mai : elle ouvrait l'épître.
  ...officeSections('Sancti/05-01', { Lectio1: 'Incipit.\n!Jas 1:1-6' }),
  ...officeSections('Sancti/05-02', { Lectio1: 'Alia.\n!Jas 2:1-6' }),
];

/** Dimanche 2 mai 2021. */
function read(settings?: EngineSettings, day: TestMatins['day'] = {}, rule = 'StJamesRule=Jas') {
  const context = createTestMatins({
    day: {
      file: FILE,
      title: 'Dominica IV Post Pascha Semiduplex',
      date: parseCivilDate('2021-05-02'),
      dayOfWeek: 0,
      week: 'Pasc4',
      ...day,
    },
    rank: 5,
    rule,
    headers: HEADERS,
    hasAlleluiaWord: false,
    ...(settings === undefined ? {} : { settings }),
  });
  const lessons = showLessons(context);
  const { recorder } = context.texts.reader.decisions;
  return { lessons, traces: listAppliedDecisions(recorder), steps: listRecordedSteps(recorder) };
}

describe('saintJamesEpistleBeginning', () => {
  it('do : les deux leçons du lundi, la 2e réunie à la 3e du dimanche ; les répons restent', () => {
    const { lessons, traces, steps } = read();
    expect(lessons).toEqual([
      '!Jas 1:17-20 / Dominica 1',
      '!Jas 1:21-25 & !Jas 1:12-16 / Dominica 3+',
      'Homilia. / Te Deum',
    ]);
    expect(traces).toMatchObject([
      { option: 'do', outcomes: { do: '!Jas 1:17-20', 'epistle-beginning': '!Jas 1:1-6' } },
      { option: 'do', outcomes: { do: '!Jas 1:21-25', 'epistle-beginning': '!Jas 1:7-11' } },
    ]);
    expect(steps.filter(({ decision }) => decision !== null)).toMatchObject([
      { ruleId: 'matins.epistle-beginning', decision: { decisionId: 'saintJamesEpistleBeginning' } },
    ]);
    // La règle de la décision dit seule d'où viennent les deux leçons : elles ne sont pas « celles de l'office ».
    expect(steps.map(({ ruleId }) => ruleId)).not.toContain('matins.lessons-of-office');
  });

  it('epistle-beginning : le début de l’épître, comme les autres années', () => {
    const { lessons, traces, steps } = read(EPISTLE_BEGINNING);
    expect(steps.map(({ ruleId }) => ruleId)).toContain('matins.lessons-of-office');
    expect(lessons.slice(0, 2)).toEqual([
      'Incipit. !Jas 1:1-6 / Dominica 1',
      '!Jas 1:7-11 & !Jas 1:12-16 / Dominica 3+',
    ]);
    expect(traces).toMatchObject([
      { option: 'epistle-beginning', optionsDisagree: true },
      { option: 'epistle-beginning', optionsDisagree: true },
    ]);
  });

  it.each<[string, TestMatins['day'], string]>([
    ['la veille n’ouvrait pas le livre', { date: parseCivilDate('2021-05-03') }, 'StJamesRule=Jas'],
    ['la veille ouvrait un autre livre', {}, 'StJamesRule=1 Joannes'],
    ['aucun office la veille', { date: parseCivilDate('2023-01-01') }, 'StJamesRule=Jas'],
    ['une règle sans ce mot', {}, ''],
  ])('non consultée : %s', (_, day, rule) => {
    const { lessons, traces } = read(undefined, day, rule);
    expect(lessons[0]).toBe('Incipit. !Jas 1:1-6 / Dominica 1');
    expect(traces).toEqual([]);
  });
});
