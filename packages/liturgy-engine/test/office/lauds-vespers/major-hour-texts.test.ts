// Capitule, hymne et verset de Laudes et de Vêpres (docs/office.md, 6.2) : chaque branche, sans base.
import { describe, expect, test } from 'vitest';
import {
  readMajorHourChapter,
  readMajorHourHymn,
  readMajorHourVersicle,
} from '../../../src/office/lauds-vespers/major-hour-texts.ts';
import type { HourAbsence } from '../../../src/office/office-types.ts';
import type { OfficeText } from '../../../src/office/texts/office-texts.ts';
import { officeSections } from '../../support/office-texts.ts';
import {
  createTestMajorHour,
  listMajorRules,
  listMajorSteps,
  type TestMajorHour,
} from '../../support/major-hours.ts';

const MAJOR_SPECIAL = 'Psalterium/Special/Major Special';

/** Psautier de remplissage : le nom de chaque texte est celui de sa section. */
const PSALTER = officeSections(MAJOR_SPECIAL, {
  'Feria Laudes': '!Fict 1:1\nCapitulum Laudes.',
  'Feria Vespera': '!Fict 1:1\nCapitulum Vespera.',
  'Dominica Laudes': '!Fict 1:1\nCapitulum Dominica.',
  'Hymnus Day2 Laudes': 'Hymnus feria.\n_\nAltera.',
  'Hymnus Day2 Vespera': 'Hymnus vesper.',
  'Hymnus Day0 Laudes': 'Hymnus aestas.',
  'Hymnus Day0 Laudes hiemalis': 'Hymnus hiems.',
  'Hymnus Day0 Vespera': 'Hymnus dominica.',
  'Feria Versum 2': 'V. Laudes ficta.\nR. Ficta.',
  'Feria Versum 3': 'V. Vespera ficta.\nR. Ficta.',
});

const describeFound = (found: OfficeText | HourAbsence) =>
  'kind' in found ? `<${found.section}>` : found.text.trimEnd();

/** Lit une partie avec le psautier de remplissage : son texte, et les règles notées. */
function read(
  part: (
    context: ReturnType<typeof createTestMajorHour>,
    hour: 'lauds' | 'vespers',
  ) => OfficeText | HourAbsence,
  input: TestMajorHour,
) {
  const context = createTestMajorHour({ ...input, headers: input.headers ?? PSALTER });
  const text = describeFound(part(context, input.hour ?? 'lauds'));
  return { text, rules: listMajorRules(context) };
}

describe('l’explication dit d’où vient le texte', () => {
  const PARTS = [
    ['Capitulum Laudes', readMajorHourChapter, '!Fict 2:2\nFictum.', 'lauds.proper-chapter'],
    ['Hymnus Laudes', readMajorHourHymn, 'Fictus.', 'lauds.proper-hymn'],
    ['Versum 2', readMajorHourVersicle, 'V. Fictus.\nR. Fictum.', 'lauds.proper-versicle'],
  ] as const;

  test.each(PARTS)('[%s] : office, commun, fête reprise', (section, readPart, text, ruleId) => {
    const listSteps = (input: TestMajorHour) => {
      const context = createTestMajorHour({ ...input, headers: PSALTER });
      readPart(context, 'lauds');
      return listMajorSteps(context);
    };
    const sections = { [section]: text };
    expect(listSteps({ own: sections })).toEqual([[ruleId, { source: 'de l’office' }]]);
    expect(listSteps({ common: { type: 'ex', sections } })).toEqual([
      [ruleId, { source: 'du commun (Commune/C4a)' }],
    ]);
    expect(listSteps({ common: { type: 'ex', file: 'Sancti/12-25', sections } })).toEqual([
      [ruleId, { source: 'de Sancti/12-25, que l’office de ce jour reprend' }],
    ]);
  });
});

describe('capitule', () => {
  const readChapter = (input: TestMajorHour) => read(readMajorHourChapter, input);

  test('du temps, au psautier : « v. » et « $Deo gratias » ajoutés', () => {
    expect(readChapter({})).toEqual({
      text: '!Fict 1:1\nv. Capitulum Laudes.\n$Deo gratias',
      rules: ['lauds.season-chapter'],
    });
    expect(readChapter({ hour: 'vespers' }).text).toContain('Capitulum Vespera.');
    expect(readChapter({ day: { title: 'Dominica ficta', dayOfWeek: 0 } }).text).toContain(
      'Capitulum Dominica.',
    );
  });

  test('Vêpres disent celui de Laudes', () => {
    const own = { 'Capitulum Laudes': '!Fict 2:2\nProprium.', 'Capitulum Vespera': '!Fict 3:3\nAliud.' };
    expect(readChapter({ hour: 'vespers', own })).toEqual({
      text: '!Fict 2:2\nv. Proprium.\n$Deo gratias',
      rules: ['vespers.proper-chapter'],
    });
  });

  test('du commun, même « vide »', () => {
    const common = { type: 'vide', sections: { 'Capitulum Laudes': '!Fict 2:2\nCommune.' } } as const;
    expect(readChapter({ common }).text).toContain('Commune.');
  });

  test('Noël : un capitule pour les premières Vêpres seulement', () => {
    const own = { 'Capitulum Vespera 1': '!Fict 1:1\nPrimae.', 'Capitulum Laudes': '!Fict 2:2\nLaudes.' };
    const readOn = (file: string, side: 1 | 3) =>
      readChapter({ hour: 'vespers', own, day: { file, side } }).text.split('\n')[1];
    expect(readOn('Sancti/12-25', 1)).toBe('v. Primae.');
    expect(readOn('Sancti/12-25', 3)).toBe('v. Laudes.');
    expect(readOn('Sancti/12-26', 1)).toBe('v. Laudes.');
  });

  test('section absente du psautier : une absence', () => {
    expect(readChapter({ headers: [] }).text).toBe('<Feria Laudes>');
  });
});

describe('hymne', () => {
  const readHymn = (input: TestMajorHour) => read(readMajorHourHymn, input);
  const readText = (input: TestMajorHour) => readHymn(input).text;

  test('de la férie, au psautier, ses strophes marquées', () => {
    expect(readHymn({})).toEqual({
      text: 'v. Hymnus feria.\n_\nr. Altera.',
      rules: ['lauds.season-hymn'],
    });
    expect(readHymn({ hour: 'vespers' })).toEqual({
      text: 'v. Hymnus vesper.',
      rules: ['vespers.season-hymn'],
    });
  });

  test('de l’office, puis du commun, même « vide »', () => {
    const common = { type: 'vide', sections: { 'Hymnus Laudes': 'Communis.' } } as const;
    expect(readHymn({ common })).toEqual({ text: 'v. Communis.', rules: ['lauds.proper-hymn'] });
    expect(readText({ common, own: { 'Hymnus Laudes': 'Propria.' } })).toBe('v. Propria.');
  });

  describe('secondes Vêpres : `[Hymnus Vespera 3]`', () => {
    const own = { 'Hymnus Vespera': 'Prima.', 'Hymnus Vespera 3': 'Secunda.' };
    test('d’abord celle-là', () => {
      expect(readText({ hour: 'vespers', own })).toBe('v. Secunda.');
    });
    test('aux premières Vêpres, jamais', () => {
      expect(readText({ hour: 'vespers', own, day: { side: 1 } })).toBe('v. Prima.');
    });
    test('du commun, elle passe avant `[Hymnus Vespera]` de l’office', () => {
      const common = { type: 'ex', sections: { 'Hymnus Vespera 3': 'Communis.' } } as const;
      expect(readText({ hour: 'vespers', own: { 'Hymnus Vespera': 'Prima.' }, common })).toBe('v. Communis.');
    });
  });

  describe('confesseurs : `[Hymnus1 Vespera]` (VAR n. 59)', () => {
    const common = {
      type: 'vide',
      sections: {
        'Hymnus1 Vespera': 'Meruit ficta.',
        'Hymnus Vespera': 'Iste ficta.',
        'Hymnus Laudes': 'Laudes.',
      },
    } as const;
    const input = { hour: 'vespers', rule: 'vide C4a', common } as const;

    test('à Vêpres, quand la règle nomme C4 ou C5', () => {
      expect(readText(input)).toBe('v. Meruit ficta.');
      expect(readText({ ...input, day: { side: 1 } })).toBe('v. Meruit ficta.');
      expect(readText({ ...input, rule: 'vide C6' })).toBe('v. Iste ficta.');
      expect(readText({ ...input, hour: 'lauds' })).toBe('v. Laudes.');
    });

    test.each<[string, Readonly<Record<string, string>>, 1 | 3, string]>([
      [
        'l’office a la sienne : elle l’emporte aux secondes Vêpres',
        { 'Hymnus Vespera': 'Propria.' },
        3,
        'v. Propria.',
      ],
      ['ou `[Hymnus Vespera 3]`', { 'Hymnus Vespera 3': 'Propria 3.' }, 3, 'v. Propria 3.'],
      ['mais pas aux premières, comme DO', { 'Hymnus Vespera': 'Propria.' }, 1, 'v. Meruit ficta.'],
      [
        'ni si l’office a les deux formes',
        { 'Hymnus Vespera': 'Propria.', 'Hymnus1 Vespera': 'Propria 1.' },
        3,
        'v. Propria 1.',
      ],
      [
        'ni si la seconde forme est celle des secondes Vêpres',
        { 'Hymnus Vespera': 'Propria.', 'Hymnus1 Vespera 3': 'Propria 13.' },
        3,
        'v. Propria 13.',
      ],
      ['une hymne de Laudes ne compte pas', { 'Hymnus Laudes': 'Propria.' }, 3, 'v. Meruit ficta.'],
    ])('%s', (_name, own, side, expected) => {
      expect(readText({ ...input, own, day: { side } })).toBe(expected);
    });
  });

  describe('dimanche à Laudes : l’hymne d’hiver', () => {
    const readSunday = (week: string, monthWeek: string | null, file = `Tempora/${week}-0`) =>
      readHymn({ day: { file, week, monthWeek, dayOfWeek: 0, title: 'Dominica ficta' } });

    test.each<[string, string | null, string]>([
      ['Epi2', null, 'v. Hymnus hiems.'],
      ['Epi6', null, 'v. Hymnus hiems.'],
      ['Quadp3', null, 'v. Hymnus hiems.'],
      ['Pent19', '101-0', 'v. Hymnus hiems.'],
      ['Pent24', '114-0', 'v. Hymnus hiems.'],
      ['Pent18', '094-0', 'v. Hymnus aestas.'],
      ['Pent08', null, 'v. Hymnus aestas.'],
    ])('%s, semaine du mois %s : %s', (week, monthWeek, expected) => {
      expect(readSunday(week, monthWeek).text).toBe(expected);
    });

    test('règles notées, une à la fois', () => {
      expect(readSunday('Epi2', null).rules).toEqual(['lauds.winter-hymn']);
      expect(readSunday('Pent08', null).rules).toEqual(['lauds.season-hymn']);
    });

    test('un saint d’octobre n’a pas la semaine du mois dans son titre', () => {
      expect(readSunday('Pent19', '101-0', 'Sancti/10-04').text).toBe('v. Hymnus aestas.');
    });

    test('jamais à Vêpres, ni en semaine', () => {
      const day = { file: 'Tempora/Pent19-0', week: 'Pent19', monthWeek: '101-0', title: 'Dominica ficta' };
      expect(readText({ hour: 'vespers', day: { ...day, dayOfWeek: 0 } })).toBe('v. Hymnus dominica.');
      expect(readText({ day: { ...day, dayOfWeek: 2, title: 'Feria ficta' } })).toContain('v. Hymnus feria.');
    });
  });

  test('section absente du psautier : une absence', () => {
    expect(readText({ headers: [] })).toBe('<Hymnus Day2 Laudes>');
  });
});

describe('verset', () => {
  const readVersicle = (input: TestMajorHour) => read(readMajorHourVersicle, input);

  test('celui du côté : 2 à Laudes, 1 ou 3 à Vêpres', () => {
    const own = { 'Versum 1': 'V. Primum.', 'Versum 2': 'V. Secundum.', 'Versum 3': 'V. Tertium.' };
    expect(readVersicle({ own }).text).toBe('V. Secundum.');
    expect(readVersicle({ own, day: { side: 1 } }).text).toBe('V. Secundum.');
    expect(readVersicle({ own, hour: 'vespers' }).text).toBe('V. Tertium.');
    expect(readVersicle({ own, hour: 'vespers', day: { side: 1 } }).text).toBe('V. Primum.');
    expect(readVersicle({ own }).rules).toEqual(['lauds.proper-versicle']);
  });

  test('dimanche après l’Ascension : celui de DO, dit propre à DO ; les autres offices, non', () => {
    const own = { 'Versum 2': 'V. Secundum.', 'Versum 3': 'V. Tertium.' };
    const readRules = (input: TestMajorHour) =>
      readVersicle({ own, ...input }).rules.filter((id) => id.endsWith('versicle'));
    const day = { file: 'Tempora/Pasc6-0', week: 'Pasc6', dayOfWeek: 0 } as const;
    expect(readRules({ day })).toEqual(['lauds.sunday-after-ascension-versicle']);
    expect(readRules({ day, hour: 'vespers' })).toEqual(['vespers.sunday-after-ascension-versicle']);
    expect(readRules({ day: { ...day, file: 'Tempora/Pasc6-1' } })).toEqual(['lauds.proper-versicle']);
    // Sans verset à lui, il dirait celui du psautier : la règle ordinaire.
    expect(readRules({ day, own: {} })).toEqual(['lauds.psalter-versicle']);
  });

  test('du psautier, sinon', () => {
    expect(readVersicle({})).toEqual({
      text: 'V. Laudes ficta.\nR. Ficta.',
      rules: ['lauds.psalter-versicle'],
    });
    expect(readVersicle({ hour: 'vespers' }).rules).toEqual(['vespers.psalter-versicle']);
  });
});
