// Hymne, capitule, répons bref et verset des petites heures (docs/office.md, 6.3 et 9), sans base.
import { describe, expect, test } from 'vitest';
import { listRecordedSteps } from '../../../src/explanation/explanation-step.ts';
import { completeChapter, markHymnStanzas } from '../../../src/office/minor-hours/line-initials.ts';
import type { PsalterHour } from '../../../src/office/minor-hours/minor-hour-context.ts';
import {
  finishResponsory,
  readMinorHourChapter,
  readMinorHourHymn,
  readMinorHourResponsory,
  type ResponsoryAndVersicle,
} from '../../../src/office/minor-hours/minor-hour-texts.ts';
import type { MinorHour } from '../../../src/office/office-types.ts';
import { renderPhrase } from '../../support/matins-explanation.ts';
import { createTestMinorHour, listRules, type TestMinorHour } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const SPECIAL = 'Psalterium/Special/Minor Special';

/** Texte, ou nom de la section absente. */
const readText = (found: { readonly text: string } | { readonly section: string }) =>
  'text' in found ? found.text : `<${found.section}>`;

const readResponsory = ({ responsory, versicle }: ResponsoryAndVersicle) => [
  readText(responsory),
  readText(versicle),
];

describe('lettrines', () => {
  test('hymne : « v. » en tête, « r. » à chaque strophe, sans l’astérisque de la doxologie', () => {
    expect(markHymnStanzas('Ficta prima,\nLinea.\n_\nSecunda.\n_\n* Gloria ficta.\nAmen.')).toBe(
      'v. Ficta prima,\nLinea.\n_\nr. Secunda.\n_\nr. Gloria ficta.\nAmen.',
    );
    expect(markHymnStanzas('v. Ficta.')).toBe('v. Ficta.');
  });

  test('hymne : une rubrique en tête et un titre après « _ » restent sans marque', () => {
    expect(markHymnStanzas('/:Rubrica ficta.:/\nv. Ficta.\n_\n!Titulus')).toBe(
      '/:Rubrica ficta.:/\nv. Ficta.\n_\n!Titulus',
    );
  });

  test('capitule : « v. » après la source, « $Deo gratias » une seule fois', () => {
    const expected = '!Fict 1:1\nv. Textus fictus.\n$Deo gratias';
    expect(completeChapter('!Fict 1:1\nTextus fictus.\n')).toBe(expected);
    expect(completeChapter('!Fict 1:1\nV. Textus fictus.')).toBe(expected);
    expect(completeChapter('!Fict 1:1\nv. Textus fictus.\n$Deo gratias\n')).toBe(expected);
  });
});

describe('hymne', () => {
  const headers = [
    ...officeSections(SPECIAL, {
      'Hymnus Tertia': 'Tertia ficta.',
      'Hymnus Sexta': 'Sexta ficta.',
      'Hymnus Completorium': 'Completorium ficta.',
      'Hymnus Pasc7 Tertia': 'Pentecostes ficta.',
    }),
    ...officeSections('Psalterium/Special/Prima Special', { 'Hymnus Prima': 'Prima ficta.' }),
    ...officeSections(TEST_OFFICE_FILE, { 'Hymnus Tertia': 'Numquam lecta.' }),
  ];
  const readHymn = (hour: PsalterHour, day: TestMinorHour['day'] = {}) =>
    readText(readMinorHourHymn(createTestMinorHour({ hour, day, headers }), hour));

  test('celle de l’ordinaire, jamais une propre (n. 186)', () => {
    expect(readHymn('prime')).toBe('v. Prima ficta.');
    expect(readHymn('terce')).toBe('v. Tertia ficta.');
    expect(readHymn('compline')).toBe('v. Completorium ficta.');
  });

  test('Tierce de la Pentecôte et de son octave ; pas Sexte', () => {
    expect(readHymn('terce', { week: 'Pasc7' })).toBe('v. Pentecostes ficta.');
    expect(readHymn('sext', { week: 'Pasc7' })).toBe('v. Sexta ficta.');
    expect(readHymn('terce', { week: 'Pasc6' })).toBe('v. Tertia ficta.');
    const context = createTestMinorHour({ day: { week: 'Pasc7' }, headers });
    readMinorHourHymn(context, 'terce');
    expect(listRules(context)).toEqual(['minorhour.pentecost-hymn']);
  });

  test('règle notée : l’hymne de l’ordinaire, à Prime, à Sexte et à Complies', () => {
    for (const hour of ['prime', 'sext', 'compline'] as const) {
      const context = createTestMinorHour({ hour, day: { week: 'Pasc7' }, headers });
      readMinorHourHymn(context, hour);
      expect(listRules(context), hour).toEqual(['minorhour.ordinary-hymn']);
    }
  });

  test('section absente : une absence', () => {
    expect(readHymn('none')).toBe('<Hymnus Nona>');
  });
});

describe('capitule', () => {
  const season = officeSections(SPECIAL, {
    'Feria Tertia': '!Fict 1:1\nTempus Tertia.',
    'Feria Sexta': '!Fict 1:1\nTempus Sexta.',
    'Dominica Tertia': '!Fict 1:1\nDominica Tertia.',
  });
  const own = officeSections(TEST_OFFICE_FILE, {
    'Capitulum Laudes': '!Fict 2:2\nProprium Laudes.',
    'Capitulum Tertia': '!Fict 2:2\nNumquam lectum.',
    'Capitulum Sexta': '!Fict 2:2\nProprium Sexta.',
  });
  const readChapter = (hour: MinorHour, input: TestMinorHour) =>
    readText(readMinorHourChapter(createTestMinorHour({ ...input, hour }), hour))?.split('\n')[1];
  const feria = { title: 'Feria ficta' };

  test('du temps : féries, dimanches', () => {
    expect(readChapter('terce', { headers: season, day: feria })).toBe('v. Tempus Tertia.');
    expect(readChapter('terce', { headers: season, day: { ...feria, dayOfWeek: 0 } })).toBe(
      'v. Dominica Tertia.',
    );
  });

  test('propre : Tierce prend celui de Laudes', () => {
    const headers = [...season, ...own];
    expect(readChapter('terce', { headers })).toBe('v. Proprium Laudes.');
    expect(readChapter('sext', { headers })).toBe('v. Proprium Sexta.');
  });

  test('du commun, « ex » ou « vide »', () => {
    const headers = [
      ...season,
      ...officeSections('Commune/C99', { 'Capitulum Laudes': '!Fict 3:3\nCommune.' }),
    ];
    for (const type of ['ex', 'vide']) {
      const day = { commune: { type, file: 'Commune/C99' } };
      expect(readChapter('terce', { headers, day })).toBe('v. Commune.');
    }
  });

  test('règle notée', () => {
    const noted = [season, [...season, ...own]].map((headers) => {
      const context = createTestMinorHour({ headers, day: feria });
      readMinorHourChapter(context, 'terce');
      return listRules(context);
    });
    expect(noted).toEqual([['minorhour.season-chapter'], ['minorhour.proper-chapter']]);
  });
});

describe('l’explication dit d’où vient le texte', () => {
  test.each([
    ['office', TEST_OFFICE_FILE, 'de l’office'],
    ['commun', 'Commune/C4a', 'du commun (Commune/C4a)'],
    ['fête reprise', 'Sancti/12-25', 'de Sancti/12-25, que l’office de ce jour reprend'],
  ])('%s', (_, file, source) => {
    const headers = officeSections(file, {
      // Tierce dit le capitule de Laudes.
      'Capitulum Laudes': '!Fict 1:1\nFictum.',
      'Responsory Breve Tertia': 'R.br. Fictus * Pars.',
      'Versum Tertia': 'V. Fictus.\nR. Fictum.',
    });
    const commune = file === TEST_OFFICE_FILE ? null : { type: 'ex', file };
    const context = createTestMinorHour({ headers, day: { commune } });
    readMinorHourChapter(context, 'terce');
    readMinorHourResponsory(context, 'terce');
    const steps = listRecordedSteps(context.texts.reader.decisions.recorder);
    expect(steps.map(({ ruleId, parameters }) => [ruleId, parameters])).toEqual([
      ['minorhour.proper-chapter', { source }],
      ['minorhour.proper-responsory', { source }],
    ]);
  });

  test('répons bref et verset pris en deux lieux : la phrase nomme chacun', () => {
    const headers = [
      ...officeSections(TEST_OFFICE_FILE, { 'Responsory Breve Tertia': 'R.br. Fictus * Pars.' }),
      ...officeSections('Sancti/05-03', { 'Versum Tertia': 'V. Fictus.\nR. Fictum.' }),
    ];
    const context = createTestMinorHour({ headers, day: { commune: { type: 'ex', file: 'Sancti/05-03' } } });
    readMinorHourResponsory(context, 'terce');
    const steps = listRecordedSteps(context.texts.reader.decisions.recorder);
    expect(steps.map(renderPhrase)).toEqual([
      'Répons bref : celui de l’office. Verset : celui de Sancti/05-03, que l’office de ce jour reprend.',
    ]);
  });
});

describe('répons bref et verset', () => {
  const BREVE = 'R.br. Ficta * Pars.\nR. Ficta * Pars.\nV. Versus.\nR. Pars.\n&Gloria\nR. Ficta * Pars.';
  const season = officeSections(SPECIAL, {
    'Responsory breve Feria Tertia': `${BREVE}\n`,
    'Versum Feria Tertia': 'V. Tempus.\nR. Responsum.\n',
  });
  const day = { title: 'Feria ficta' };
  const read = (input: TestMinorHour) =>
    readResponsory(readMinorHourResponsory(createTestMinorHour({ day, ...input }), 'terce'));

  test('du temps, avec le Glória Patri des répons', () => {
    expect(read({ headers: season })).toEqual([
      BREVE.replace('&Gloria', '&Gloria1'),
      'V. Tempus.\nR. Responsum.',
    ]);
  });

  test('propres, cherchés chacun à part', () => {
    const own = officeSections(TEST_OFFICE_FILE, { 'Versum Tertia': 'V. Proprius.\nR. Responsum.' });
    const common = officeSections('Commune/C99', { 'Responsory Breve Tertia': 'R.br. Communis * Pars.' });
    const commune = { type: 'vide', file: 'Commune/C99' };
    const headers = [...season, ...own, ...common];
    expect(read({ headers, day: { ...day, commune } })).toEqual([
      'R.br. Communis * Pars.',
      'V. Proprius.\nR. Responsum.',
    ]);
  });

  test('un seul des deux : l’autre est dit absent, là où le premier se lit', () => {
    const versicle = officeSections(TEST_OFFICE_FILE, { 'Versum Tertia': 'V. Proprius.\nR. Responsum.' });
    expect(read({ headers: [...season, ...versicle] })).toEqual([
      '<Responsory Breve Tertia>',
      'V. Proprius.\nR. Responsum.',
    ]);
    const responsory = officeSections(TEST_OFFICE_FILE, {
      'Responsory Breve Tertia': 'R.br. Proprius * Pars.',
    });
    expect(read({ headers: [...season, ...responsory] })).toEqual([
      'R.br. Proprius * Pars.',
      '<Versum Tertia>',
    ]);
    const common = officeSections('Commune/C99', { 'Versum Tertia': 'V. Communis.\nR. Responsum.' });
    const context = createTestMinorHour({
      headers: common,
      day: { ...day, commune: { type: 'ex', file: 'Commune/C99' } },
    });
    expect(readMinorHourResponsory(context, 'terce').responsory).toEqual({
      kind: 'absence',
      file: 'Commune/C99',
      section: 'Responsory Breve Tertia',
    });
  });

  test('temps pascal : « Allelúja » au répons et au verset', () => {
    const headers = [
      ...officeSections(SPECIAL, {
        'Responsory breve Pasch Tertia': BREVE,
        'Versum Pasch Tertia': 'V. Tempus.\nR. Responsum.',
      }),
      ...officeSections('Psalterium/Common/Prayers', { 'Alleluia Duplex': 'Allelúja, allelúja.' }),
    ];
    const [responsory, versicle] = read({ headers, day: { ...day, week: 'Pasc3' } });
    expect(responsory).toContain('R. Allelúja, allelúja.\n&Gloria1');
    expect(responsory).toMatch(/^R\.br\. Ficta pars, \* Allelúja, allelúja\./u);
    expect(versicle).toBe('V. Tempus, allelúja.\nR. Responsum, allelúja.');
  });

  describe('sources (ADR 0010, 3.2, point 6)', () => {
    /** Sections d'où viennent le répons, puis le verset. */
    const listSources = (week: string, responsory: string, versicle: string) => {
      const headers = officeSections(SPECIAL, {
        'Responsory breve Pasch Tertia': responsory,
        'Versum Pasch Tertia': versicle,
        'Responsory breve Feria Tertia': responsory,
        'Versum Feria Tertia': versicle,
      });
      const context = createTestMinorHour({ day: { ...day, week }, headers });
      const found = readMinorHourResponsory(context, 'terce');
      return [found.responsory, found.versicle].map((part) =>
        'kind' in part ? null : part.sources.map(({ section }) => section),
      );
    };
    const OWN = ['Responsory breve Pasch Tertia', 'Versum Pasch Tertia'] as const;

    test('« Allelúja » ajouté : la prière qui donne le mot suit le texte, au répons et au verset', () => {
      expect(listSources('Pasc3', BREVE, 'V. Tempus.\nR. Responsum.')).toEqual([
        [OWN[0], 'Alleluia'],
        [OWN[1], 'Alleluia'],
      ]);
    });

    test('seule la partie qui a reçu le mot en a la source', () => {
      const line = 'Ficta, * Allelúja, allelúja.';
      const full = `R.br. ${line}\nR. ${line}\nV. Versus.\nR. Allelúja, allelúja.\n&Gloria\nR. ${line}`;
      expect(listSources('Pasc3', full, 'V. Tempus.\nR. Responsum.')).toEqual([
        [OWN[0]],
        [OWN[1], 'Alleluia'],
      ]);
      expect(listSources('Pasc3', BREVE, 'V. Tempus, allelúja.\nR. Responsum, allelúja.')).toEqual([
        [OWN[0], 'Alleluia'],
        [OWN[1]],
      ]);
    });

    test('réponse au verset remplacée par le mot : sa source, même si le texte en avait déjà autant', () => {
      const [first, answer] = ['Ficta, * Allelúja, allelúja.', 'R. Pars, allelúja, allelúja.'];
      const replaced = `R.br. ${first}\nR. ${first}\nV. Versus.\n${answer}\n&Gloria\nR. ${first}`;
      expect(listSources('Pasc3', replaced, 'V. Tempus, allelúja.\nR. Responsum, allelúja.\n')).toEqual([
        [OWN[0], 'Alleluia'],
        [OWN[1]],
      ]);
    });

    test('un propre finit par un saut de ligne : l’ôter n’est pas recevoir le mot', () => {
      const versicle = { text: 'V. Unus, allelúja.\nR. Alter, allelúja.\n', sources: [] };
      const context = createTestMinorHour({ day: { week: 'Pasc3' } });
      const responsory = { kind: 'absence', file: SPECIAL, section: 'Ficta' } as const;
      const finished = finishResponsory(context, { responsory, versicle });
      expect(finished.versicle).toEqual({ text: versicle.text.trimEnd(), sources: [] });
    });

    test('hors du temps pascal : le texte seul, même si « &Gloria » y devient « &Gloria1 »', () => {
      expect(listSources('Pent06', BREVE, 'V. Tempus.\nR. Responsum.')).toEqual([
        ['Responsory breve Feria Tertia'],
        ['Versum Feria Tertia'],
      ]);
    });
  });

  test('absences gardées, sources inchangées', () => {
    const absent = { kind: 'absence', file: SPECIAL, section: 'Ficta' } as const;
    const text = { text: 'V. Unus.\nR. Alter.', sources: [] };
    const context = createTestMinorHour();
    expect(finishResponsory(context, { responsory: absent, versicle: text })).toEqual({
      responsory: absent,
      versicle: text,
    });
    expect(finishResponsory(context, { responsory: text, versicle: absent })).toEqual({
      responsory: text,
      versicle: absent,
    });
  });

  test('règle notée', () => {
    const own = officeSections(TEST_OFFICE_FILE, { 'Versum Tertia': 'V. Proprius.' });
    const noted = [season, own].map((headers) => {
      const context = createTestMinorHour({ headers, day });
      readMinorHourResponsory(context, 'terce');
      return listRules(context);
    });
    expect(noted).toEqual([['minorhour.season-responsory'], ['minorhour.proper-responsory']]);
  });
});
