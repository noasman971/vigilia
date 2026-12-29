// Benedíctus, Magníficat et leur antienne (docs/office.md, 7.1) : chaque branche, sans base. Les vendredis entre
// l'Ascension et la Pentecôte : `test/rubric-decisions/fridayBeforePentecostMagnificat.test.ts`.
import { describe, expect, test } from 'vitest';
import { parseCivilDate } from '../../../src/dates/civil-date.ts';
import { selectGospelCanticle } from '../../../src/office/lauds-vespers/gospel-canticle.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestMajorHour, listMajorRules, type TestMajorHour } from '../../support/major-hours.ts';

const PSALTER = officeSections('Psalterium/Special/Major Special', {
  'Feria Ant 2': 'Laudes ficta.',
  'Feria Ant 3': 'Vespera ficta.',
  'Adv Ant 2': 'Adventus ficta.',
  'Adv Ant 3': 'Adventus vesper.',
  ...Object.fromEntries([17, 20, 21, 22, 23].map((day) => [`Adv Ant ${day}`, `O ${day} * ficta.`])),
  'Adv Ant 21L': 'Laudes 21 ficta.',
  'Adv Ant 23L': 'Laudes 23 ficta.',
});

/** Texte de l'antienne, numéro du cantique, règles notées. */
function readCanticle(input: TestMajorHour) {
  const context = createTestMajorHour({ ...input, headers: input.headers ?? PSALTER });
  const { antiphon, psalms } = selectGospelCanticle(context, input.hour ?? 'lauds');
  return {
    antiphon:
      antiphon.kind === 'said' ? antiphon.text : antiphon.kind === 'absence' ? `<${antiphon.section}>` : null,
    psalms: psalms.map(({ number }) => number),
    rules: listMajorRules(context),
  };
}

const vespers = (input: TestMajorHour = {}): TestMajorHour => ({ hour: 'vespers', ...input });

describe('cantique', () => {
  test('Benedíctus à Laudes, Magníficat à Vêpres, en entier (n. 200)', () => {
    expect(readCanticle({}).psalms).toEqual([231]);
    expect(readCanticle(vespers()).psalms).toEqual([232]);
    const { psalms, psalmSources } = selectGospelCanticle(createTestMajorHour(), 'lauds');
    expect(psalms).toEqual([{ number: 231, from: null, to: null }]);
    expect(psalmSources).toEqual([]);
  });
});

describe('antienne', () => {
  test('du psautier', () => {
    expect(readCanticle({})).toMatchObject({
      antiphon: 'Laudes ficta.',
      rules: ['lauds.psalter-canticle-antiphon'],
    });
    expect(readCanticle(vespers())).toMatchObject({
      antiphon: 'Vespera ficta.',
      rules: ['vespers.psalter-canticle-antiphon'],
    });
  });

  test('de l’office, du côté de l’heure', () => {
    const own = { 'Ant 1': 'Prima.', 'Ant 2': 'Secunda.', 'Ant 3': 'Tertia.' };
    expect(readCanticle({ own })).toMatchObject({
      antiphon: 'Secunda.',
      rules: ['lauds.proper-canticle-antiphon'],
    });
    expect(readCanticle(vespers({ own })).antiphon).toBe('Tertia.');
    expect(readCanticle(vespers({ own, day: { side: 1 } })).antiphon).toBe('Prima.');
  });

  test('sur une seule ligne, comme DO ; « Allelúja » du temps pascal', () => {
    expect(readCanticle({ own: { 'Ant 2': 'Una * ficta\naltera ficta~\ntertia.\n' } }).antiphon).toBe(
      'Una * ficta altera ficta tertia.',
    );
    expect(readCanticle({ day: { week: 'Pasc3' }, own: { 'Ant 2': 'Una.' } }).antiphon).toBe(
      'Una, allelúja.',
    );
  });

  test('rien nulle part : une absence', () => {
    expect(readCanticle({ headers: [] }).antiphon).toBe('<Feria Ant 2>');
  });
});

describe('derniers jours de l’Avent', () => {
  const readOn = (day: number, input: TestMajorHour = {}) =>
    readCanticle({
      ...input,
      day: {
        file: 'Tempora/Adv3-4',
        week: 'Adv3',
        date: parseCivilDate(`2026-12-${day}`),
        ...input.day,
      },
    });

  test.each<[number, string, string]>([
    [16, 'Adventus vesper.', 'vespers.psalter-canticle-antiphon'],
    [17, 'O 17 * ficta.', 'vespers.great-antiphon'],
    [23, 'O 23 * ficta.', 'vespers.great-antiphon'],
    [24, 'Adventus vesper.', 'vespers.psalter-canticle-antiphon'],
  ])('Vêpres du %s décembre : %s', (day, antiphon, rule) => {
    expect(readOn(day, vespers())).toMatchObject({ antiphon, rules: [rule] });
  });

  test.each<[number, string, string]>([
    [20, 'Adventus ficta.', 'lauds.psalter-canticle-antiphon'],
    [21, 'Laudes 21 ficta.', 'lauds.late-advent-antiphon'],
    [22, 'Adventus ficta.', 'lauds.psalter-canticle-antiphon'],
    [23, 'Laudes 23 ficta.', 'lauds.late-advent-antiphon'],
  ])('Laudes du %s décembre : %s', (day, antiphon, rule) => {
    expect(readOn(day)).toMatchObject({ antiphon, rules: [rule] });
  });

  test('elles passent avant celle de la férie, jamais avant celle d’un saint', () => {
    const own = { 'Ant 2': 'Propria.', 'Ant 3': 'Propria.' };
    expect(readOn(21, vespers({ own })).antiphon).toBe('O 21 * ficta.');
    expect(readOn(21, vespers({ own, day: { file: 'Sancti/12-21' } })).antiphon).toBe('Propria.');
    expect(readOn(21, { own, day: { file: 'Sancti/12-21' } }).antiphon).toBe('Propria.');
  });
});
