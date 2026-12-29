// Ce que les parties d'une heure font autrement au Petit Office (lot L16 ; docs/office.md, section 12), sans base : Matines,
// capitule des Vêpres, preces, litanies. Oraison des Vêpres : rubric-decisions/littleOfficeChristmasVespersPrayer.test.ts.
import { describe, expect, it } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { isLitanySaid } from '../../../src/office/litany-days.ts';
import { hasFerialPreces, readFerialPreces } from '../../../src/office/lauds-vespers/ferial-preces.ts';
import { readMajorHourChapter } from '../../../src/office/lauds-vespers/major-hour-texts.ts';
import { selectNocturnBlessings } from '../../../src/office/matins/blessings.ts';
import { selectMatinsPsalmody } from '../../../src/office/matins/nocturns.ts';
import type { HourContext } from '../../../src/office/office-types.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../../src/explanation/explanation-step.ts';
import { createTestHourContext } from '../../support/hour-context.ts';
import { createTestMajorHour, type TestMajorHour } from '../../support/major-hours.ts';
import {
  buildTestLessons,
  buildTestList,
  createTestMatins,
  showLessons,
  showNocturns,
  showText,
  type TestMatins,
} from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections } from '../../support/office-texts.ts';

const DAY = {
  file: 'Commune/C12',
  title: 'Parvum fictum',
  votive: 'C12',
  commune: { type: 'ex', file: 'Commune/C11' },
} as const;
const COMMON = officeSections('Commune/C11', { 'Ant Matutinum': buildTestList('Virgo', 9) });

/** Matines d'un Petit Office de test. */
const openMatins = ({ day, headers = COMMON, ...given }: TestMatins = {}) =>
  createTestMatins({ rank: 1, rule: 'Votive nocturn', headers, ...given, day: { ...DAY, ...day } });

/** Nocturnes et règles notées. */
function readPsalmody(given?: TestMatins) {
  const context = openMatins(given);
  const found = selectMatinsPsalmody(context);
  if ('kind' in found) throw new Error(`Absent : ${found.section}`);
  return { ...found, nocturns: showNocturns(found.nocturns), rules: listRules(context) };
}

/** Trois psaumes d'un nocturne de la liste. */
const listThree = (nocturn: number) =>
  [1, 2, 3].map((psalm) => [`Virgo ${nocturn}${psalm} * ficta.`, Number(`9${nocturn}${psalm}`)]);

describe('Matines : un nocturne de trois psaumes', () => {
  it.each([
    [0, 1],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 1],
    [5, 2],
    [6, 3],
  ] as const)('jour %i de la semaine : les psaumes du nocturne %i', (dayOfWeek, nocturn) => {
    const { hasThreeNocturns, nocturns } = readPsalmody({ day: { dayOfWeek } });
    expect(hasThreeNocturns).toBe(false);
    expect(nocturns).toEqual([{ psalms: listThree(nocturn), versicle: 'V. Versus Virgo 3.' }]);
  });

  it('une seule règle le dit, avec son nocturne ; jamais celle des neuf psaumes', () => {
    expect(readPsalmody().rules).toEqual([
      'matins.psalms-of-office',
      'littleoffice.votive-nocturn',
      'matins.last-versicle',
    ]);
    const context = openMatins();
    selectMatinsPsalmody(context);
    const step = listRecordedSteps(context.texts.reader.decisions.recorder).find(
      ({ ruleId }) => ruleId === 'littleoffice.votive-nocturn',
    );
    expect(step?.parameters).toEqual({ nocturn: 2 });
  });

  it('au temps pascal, mêmes antiennes et même verset, sans « Allelúja »', () => {
    for (const week of ['Pasc1', 'Pasc3', 'Pasc6']) {
      const { nocturns, rules } = readPsalmody({ day: { week, dayOfWeek: 3 } });
      expect(nocturns, week).toEqual([{ psalms: listThree(3), versicle: 'V. Versus Virgo 3.' }]);
      expect(rules, week).toContain('matins.last-versicle');
    }
  });

  // DO y prend celui qui suit les trois premiers psaumes (`sm` l. 445-449), avant de choisir le nocturne du jour.
  it('octaves de Pâques et de la Pentecôte, dimanche compris : le premier verset de la liste, et sa règle', () => {
    for (const week of ['Pasc0', 'Pasc7']) {
      for (const [dayOfWeek, nocturn] of [
        [0, 1],
        [3, 3],
      ] as const) {
        const { nocturns, rules } = readPsalmody({ day: { week, dayOfWeek } });
        expect(nocturns, week).toEqual([{ psalms: listThree(nocturn), versicle: 'V. Versus Virgo 1.' }]);
        expect(rules, week).toEqual([
          'matins.psalms-of-office',
          'littleoffice.votive-nocturn',
          'littleoffice.versicle-of-paschal-octaves',
        ]);
      }
    }
  });

  it('24 décembre : le verset de la vigile de Noël, que DO met à tout office ; les psaumes restent', () => {
    const { nocturns, rules } = readPsalmody({
      day: { date: parseCivilDate('2026-12-24'), dayOfWeek: 4, week: 'Adv4', file: 'Commune/C12A' },
    });
    expect(nocturns).toEqual([{ psalms: listThree(1), versicle: 'V. Versus Nat24.' }]);
    expect(rules).toContain('matins.versicle-of-christmas-eve');
  });

  it('en Avent, en Carême, au temps de Noël : son verset, jamais celui du temps', () => {
    for (const day of [
      { week: 'Adv2', file: 'Commune/C12A' },
      { week: 'Quad2', file: 'Commune/C12Q' },
      { week: 'Quad5', file: 'Commune/C12Q' },
      { week: 'Nat05', file: 'Commune/C12N', date: parseCivilDate('2027-01-05') },
      { week: 'Nat08', file: 'Commune/C12N', date: parseCivilDate('2027-01-08') },
    ] as const) {
      const { nocturns } = readPsalmody({ day: { ...day, dayOfWeek: 2 } });
      expect(nocturns, day.week).toEqual([{ psalms: listThree(2), versicle: 'V. Versus Virgo 3.' }]);
    }
  });

  it('le dimanche : son verset, sans la question du dimanche à un nocturne', () => {
    const context = openMatins({ day: { dayOfWeek: 0 } });
    selectMatinsPsalmody(context);
    expect(listAppliedDecisions(context.texts.reader.decisions.recorder)).toEqual([]);
  });

  it('une liste sans ce nocturne : aucun psaume inventé', () => {
    const list = buildTestList('Virgo', 9).split('\n').slice(0, 5).join('\n');
    const headers = officeSections('Commune/C11', { 'Ant Matutinum': list });
    expect(readPsalmody({ headers, day: { dayOfWeek: 3 } }).nocturns[0]!.psalms).toEqual([]);
  });
});

describe('Matines : bénédictions et leçons', () => {
  const BLESSINGS = officeSections('Commune/C12', { Benedictio: 'Absolutio.\nParva 1.\nParva 2.\nParva 3.' });

  /** Absolution, puis bénédictions ; et règles notées. */
  function readBlessings(headers: TestMatins['headers'], file: string = DAY.file) {
    const context = openMatins({ headers: headers ?? [], day: { file } });
    const found = selectNocturnBlessings(context, null)!;
    return { texts: [found.absolution, ...found.blessings].map(showText), rules: listRules(context) };
  }

  it('celles du formulaire ordinaire, pour les quatre formulaires, même dimanche', () => {
    for (const file of ['Commune/C12', 'Commune/C12A', 'Commune/C12N', 'Commune/C12Q']) {
      expect(readBlessings(BLESSINGS, file), file).toEqual({
        texts: ['Absolutio.', 'Parva 1.', 'Parva 2.', 'Parva 3.'],
        rules: ['littleoffice.blessings'],
      });
    }
  });

  it('absentes de la base : des absences, jamais celles de la férie', () => {
    expect(readBlessings([]).texts).toEqual(Array.from({ length: 4 }, () => '<Benedictio>'));
  });

  it('le samedi 12 janvier : ses propres leçons, sans question sur l’Écriture du jour', () => {
    const headers = buildTestLessons('Commune/C12', 'Parva', [1, 2, 3]);
    const context = openMatins({
      headers,
      day: { date: parseCivilDate('2030-01-12'), dayOfWeek: 6, week: 'Nat12' },
    });
    expect(showLessons(context)).toEqual([
      'Parva lectio 1. / Parva 1',
      'Parva lectio 2. / Parva 2+',
      'Parva lectio 3. / Te Deum',
    ]);
    expect(listAppliedDecisions(context.texts.reader.decisions.recorder)).toEqual([]);
  });
});

describe('Laudes et Vêpres', () => {
  const OWN = { 'Capitulum Laudes': 'Laudes fictum.', 'Capitulum Vespera': 'Vespera fictum.' };

  const open = (given: TestMajorHour) =>
    createTestMajorHour({ own: OWN, ...given, day: { ...DAY, ...given.day } });
  const readChapter = (given: TestMajorHour) => {
    const context = open(given);
    return [
      showText(readMajorHourChapter(context, given.hour ?? 'lauds')).split('\n')[0],
      listRules(context as never),
    ];
  };

  it('Vêpres : leur capitule ; Laudes, et l’office du jour, celui de Laudes', () => {
    expect(readChapter({ hour: 'vespers' })).toEqual([
      expect.stringContaining('Vespera fictum.'),
      ['littleoffice.vespers-chapter', 'vespers.proper-chapter'],
    ]);
    expect(readChapter({ hour: 'lauds' })).toEqual([
      expect.stringContaining('Laudes fictum.'),
      ['lauds.proper-chapter'],
    ]);
    expect(readChapter({ hour: 'vespers', day: { votive: 'Hodie' } })[0]).toContain('Laudes fictum.');
  });

  it('capitule des Vêpres absent de la base : celui de Laudes ne le remplace pas', () => {
    const own = { 'Capitulum Laudes': 'Laudes fictum.' };
    expect(readChapter({ hour: 'vespers', own })[0]).not.toContain('Laudes fictum.');
  });

  it('jamais de preces, un vendredi de l’Avent ou du Carême comme aux Quatre-Temps', () => {
    for (const day of [
      { week: 'Adv2', dayOfWeek: 5 },
      { week: 'Adv3', dayOfWeek: 6 },
      { week: 'Quad2', dayOfWeek: 3 },
    ] as const) {
      const context = open({ day });
      expect(readFerialPreces(context, 'lauds'), day.week).toBeNull();
      expect(listRules(context as never), day.week).toEqual(['littleoffice.without-preces']);
      expect(hasFerialPreces(open({ day: { ...day, votive: 'Hodie' } }), 'lauds'), day.week).toBe(true);
    }
  });
});

describe('litanies des saints à la fin de Laudes', () => {
  // DO ne demande les litanies majeures que sans office votif (`sp` l. 346-352).
  it('25 avril : à l’office du jour, pas au Petit Office', () => {
    const isSaid = (kind: 'day' | 'little-office') => {
      const context = createTestHourContext({ date: '2026-04-25', office: { week: 'Pasc2', dayOfWeek: 6 } });
      return isLitanySaid({ ...context, office: { ...context.office, kind } as HourContext['office'] });
    };
    expect([isSaid('day'), isSaid('little-office')]).toEqual([true, false]);
  });

  // DO lit la [Rule] de l'Écriture du jour, office votif ou non (`sp` l. 364).
  it('lundi des Rogations en avril : dites par la règle de l’Écriture, sous la question aprilRogationLitanies', () => {
    const readLitany = (option: string, given: { date?: string; hour?: 'lauds' | 'vespers' } = {}) => {
      const { date = '2035-04-30', hour = 'lauds' } = given;
      const context = createTestHourContext({
        date,
        office: { week: 'Pasc5', dayOfWeek: 1, hour },
        scriptureRule: ['Laudes Litania'],
        overrides: { aprilRogationLitanies: option },
      });
      const office = { ...context.office, kind: 'little-office' } as HourContext['office'];
      const isSaid = isLitanySaid({ ...context, office });
      const { decisions } = context.reader;
      return [isSaid, listAppliedDecisions(decisions.recorder).map(({ decisionId }) => decisionId)];
    };
    expect(readLitany('do')).toEqual([true, ['aprilRogationLitanies']]);
    expect(readLitany('none-in-office')).toEqual([false, ['aprilRogationLitanies']]);
    expect(readLitany('do', { date: '2026-05-11' })).toEqual([false, []]);
    expect(readLitany('do', { hour: 'vespers' })).toEqual([false, []]);
  });
});
