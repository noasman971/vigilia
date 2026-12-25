// Complies (docs/office.md, 9) : textes de chaque jour, cantique, antienne de la Sainte Vierge, sans base.
import { describe, expect, test } from 'vitest';
import { parseCivilDate, type DayOfWeek } from '../../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../../src/explanation/explanation-step.ts';
import {
  readComplineChapter,
  readComplineLesson,
  readComplineResponsory,
  selectComplineCanticle,
} from '../../../src/office/compline/compline-texts.ts';
import { readMarianAntiphon, selectMarianAntiphon } from '../../../src/office/compline/marian-antiphon.ts';
import { COMPLINE_PROVIDERS } from '../../../src/office/compline/providers.ts';
import { createTestMinorHour, listRules, type TestMinorHour } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const HEADERS = officeSections('Psalterium/Special/Minor Special', {
  'Lectio Completorium': '!1 Fict 5:8\nv. Lectio ficta.\n$Tu autem\n',
  Completorium: '!Fict 14:9\nv. Capitulum fictum.\n',
  'Responsory Completorium': 'R.br. Ficta.\nR. Ficta.\nV. Versus.\nR. Pars.\n&Gloria\nR. Ficta.\n',
  'Versum 4': 'V. Unus.\nR. Alter.\n',
  'Ant 4': 'Ordinaria * ficta.\n',
  'Hymnus Completorium': 'Hymnus fictus.\n',
});

/** Ce que l'office écrirait, et que Complies ne lit pas (n. 186, 241, 244). */
const OWN = officeSections(TEST_OFFICE_FILE, {
  'Lectio Completorium': 'Numquam.',
  'Capitulum Completorium': 'Numquam.',
  'Responsory Breve Completorium': 'Numquam.',
  'Versum Completorium': 'Numquam.',
  'Hymnus Completorium': 'Numquam.',
});

const createCompline = (input: TestMinorHour = {}) =>
  createTestMinorHour({
    ...input,
    hour: 'compline',
    headers: [...HEADERS, ...OWN, ...(input.headers ?? [])],
  });

const readText = (found: { readonly text: string } | { readonly section: string } | null) =>
  found === null ? null : 'text' in found ? found.text : `<${found.section}>`;

/** Ce que rend chaque fournisseur : ses parties, et leurs lignes. */
const readTable = (input: TestMinorHour) =>
  Object.fromEntries(
    Object.entries(COMPLINE_PROVIDERS.compline).map(([title, provide]) => [
      title,
      provide(createCompline(input)).parts.map(({ key, blocks }) => [
        key,
        ...blocks.flatMap(({ items }) => items.map(readText)),
      ]),
    ]),
  );

describe('textes de chaque jour', () => {
  test('leçon brève, capitule, répons et verset : ceux du psautier, jamais un propre', () => {
    const context = createCompline();
    expect(readText(readComplineLesson(context))).toBe('!1 Fict 5:8\nv. Lectio ficta.\n$Tu autem');
    expect(readText(readComplineChapter(context))).toBe('!Fict 14:9\nv. Capitulum fictum.\n$Deo gratias');
    const { responsory, versicle } = readComplineResponsory(context);
    expect(readText(responsory)).toBe('R.br. Ficta.\nR. Ficta.\nV. Versus.\nR. Pars.\n&Gloria1\nR. Ficta.');
    expect(readText(versicle)).toBe('V. Unus.\nR. Alter.');
  });

  test('le répons a ses « Allelúja » au temps pascal', () => {
    const { versicle } = readComplineResponsory(createCompline({ day: { week: 'Pasc3' } }));
    expect(readText(versicle)).toBe('V. Unus, allelúja.\nR. Alter, allelúja.');
  });

  test('… et la source du mot ajouté, au répons comme au verset', () => {
    const { responsory, versicle } = readComplineResponsory(createCompline({ day: { week: 'Pasc3' } }));
    const listSections = (found: typeof versicle | null) =>
      found === null || 'kind' in found ? null : found.sources.map(({ section }) => section);
    expect(listSections(responsory)).toEqual(['Responsory Completorium', 'Alleluia']);
    expect(listSections(versicle)).toEqual(['Versum 4', 'Alleluia']);
  });

  test('sections absentes : des absences', () => {
    const context = createTestMinorHour({ hour: 'compline' });
    expect(readText(readComplineLesson(context))).toBe('<Lectio Completorium>');
    expect(readText(readComplineChapter(context))).toBe('<Completorium>');
    expect(readText(readComplineResponsory(context).versicle)).toBe('<Versum 4>');
    expect(selectComplineCanticle(context).antiphon).toMatchObject({ kind: 'absence', section: 'Ant 4' });
  });
});

describe('Nunc dimíttis', () => {
  const readCanticle = (input: TestMinorHour) => {
    const context = createCompline(input);
    const { antiphon, closingAntiphon, psalms } = selectComplineCanticle(context);
    const describeAntiphon = (found: typeof closingAntiphon) =>
      found === null ? null : found.kind === 'said' ? found.text : `<${found.kind}>`;
    return {
      antiphons: [describeAntiphon(antiphon), describeAntiphon(closingAntiphon)],
      psalms,
      rules: listRules(context),
      steps: listRecordedSteps(context.texts.reader.decisions.recorder),
    };
  };

  test('antienne de chaque jour, la même avant et après', () => {
    const { antiphons, psalms, rules } = readCanticle({});
    expect(antiphons).toEqual(['Ordinaria * ficta.', null]);
    expect(psalms).toEqual([{ number: 233, from: null, to: null }]);
    expect(rules).toEqual([]);
    expect(readCanticle({ day: { week: 'Pasc3' } }).antiphons).toEqual([
      'Ordinaria * ficta, allelúja.',
      null,
    ]);
  });

  describe('octave de Pâques', () => {
    const headers = officeSections('Tempora/Pasc0-0', { 'Ant 43': 'Paschalis * ficta.\nHæc * ficta.\n' });
    const day = { file: 'Tempora/Pasc0-0', week: 'Pasc0', side: 3, dayOfWeek: 0 } as const;
    const readWith = (option: string) =>
      readCanticle({
        headers,
        day,
        settings: { policy: 'divinum-officium', overrides: { easterOctaveNuncDimittis: option } },
      });

    test('option « do » : une antienne avant, une autre après, sans « Allelúja » ajouté à celle-ci', () => {
      const { antiphons, rules, steps } = readWith('do');
      expect(antiphons).toEqual(['Paschalis * ficta, allelúja.', 'Hæc * ficta.']);
      expect(rules).toContain('compline.easter-canticle-antiphons');
      const step = steps.find(({ ruleId }) => ruleId === 'compline.easter-canticle-antiphons');
      expect(step?.decision).toMatchObject({
        decisionId: 'easterOctaveNuncDimittis',
        option: 'do',
        optionsDisagree: true,
      });
    });

    test('option « no-antiphon » : aucune', () => {
      const { antiphons, rules, steps } = readWith('no-antiphon');
      expect(antiphons).toEqual(['<none>', null]);
      expect(rules).toEqual(['compline.easter-canticle-without-antiphon']);
      expect(steps[0]?.decision).toMatchObject({ option: 'no-antiphon', isDoOption: false });
    });

    test('un autre côté, ou un autre jour, ne lit pas `[Ant 43]` et ne pose pas la question', () => {
      expect(readCanticle({ headers, day: { ...day, side: 1 } }).rules).not.toContain(
        'compline.easter-canticle-antiphons',
      );
      expect(readCanticle({ headers }).antiphons).toEqual(['Ordinaria * ficta.', null]);
    });

    // Aucun cas dans la base. DO garde alors la fin d'`antetpsalm` : « $s[-1] = … if $ant2 » (`ho` l. 576).
    test('une seule ligne : elle se redit après, « Allelúja » compris, sans son astérisque', () => {
      const single = officeSections('Tempora/Pasc0-0', { 'Ant 43': 'Una * ficta.' });
      const options = {
        headers: single,
        day,
        settings: { policy: 'divinum-officium', overrides: {} },
      } as const;
      const { antiphons, steps } = readCanticle(options);
      expect(antiphons).toEqual(['Una * ficta, allelúja.', null]);
      const step = steps.find(({ ruleId }) => ruleId === 'compline.easter-canticle-antiphons');
      expect(step?.decision).toMatchObject({ option: 'do', optionsDisagree: true });
      expect(readTable(options)['Canticum: Nunc dimittis']).toEqual([
        ['gospel-canticle', 'Ant. Una * ficta, allelúja.', '&psalm(233)', 'Ant. Una ficta, allelúja.'],
      ]);
    });
  });
});

describe('antienne de la Sainte Vierge (n. 181)', () => {
  const select = (date: string, week: string, dayOfWeek: DayOfWeek = 2) =>
    selectMarianAntiphon(createCompline({ day: { date: parseCivilDate(date), week, dayOfWeek } }));

  test.each([
    ['2026-11-28', 'Adv1', 'Alma Redemptoris Mater'], // Samedi soir : l'office est déjà celui de l'Avent.
    ['2026-12-24', 'Nat', 'Alma Redemptoris Mater'],
    ['2026-01-20', 'Epi2', 'Alma Redemptoris Mater'],
    ['2026-02-01', 'Quadp1', 'Alma Redemptoris Mater'],
    ['2026-02-02', 'Quadp1', 'Ave Regina caelorum'],
    ['2026-03-31', 'Quad6', 'Ave Regina caelorum'],
    ['2028-02-05', 'Epi4', 'Ave Regina caelorum'],
    ['2025-04-16', 'Quad6', 'Ave Regina caelorum'],
    ['2024-03-31', 'Pasc0', 'Regina caeli'], // Pâques en mars : le temps l'emporte sur le mois.
    ['2026-05-30', 'Pasc7', 'Regina caeli'],
    ['2026-05-31', 'Pent01', 'Salve Regina'],
    ['2026-11-27', 'Pent26', 'Salve Regina'],
  ])('%s, semaine %s : %s', (date, week, expected) => {
    expect(select(date, week)).toBe(expected);
  });

  test('texte des prières communes, et la règle notée une fois', () => {
    const headers = officeSections('Psalterium/Common/Prayers', {
      'ant Salve Regina': 'v. Ficta.\nV. Unus.',
    });
    const context = createCompline({ headers });
    expect(readText(readMarianAntiphon(context))).toContain('v. Ficta.\nV. Unus.');
    readMarianAntiphon(context);
    expect(listRecordedSteps(context.texts.reader.decisions.recorder)).toMatchObject([
      { ruleId: 'compline.marian-antiphon', parameters: { antiphon: 'Salve Regina' } },
    ]);
    expect(readText(readMarianAntiphon(createCompline()))).toBe('<ant Salve Regina>');
  });
});

describe('table de Complies', () => {
  test('titres du gabarit, et leurs parties', () => {
    const context = createCompline();
    const keys = Object.entries(COMPLINE_PROVIDERS.compline).map(([title, provide]) => [
      title,
      ...provide(context).parts.map(({ key }) => key),
    ]);
    expect(keys).toEqual([
      ['Psalmi', 'psalmody'],
      ['Hymnus', 'hymn'],
      ['Capitulum Responsorium Versus', 'chapter', 'short-responsory', 'versicle'],
      ['Canticum: Nunc dimittis', 'gospel-canticle'],
      ['Antiphona finalis', 'marian-antiphon'],
    ]);
  });

  test('contenu de chaque titre : celui de Complies, pas d’une autre heure', () => {
    expect(readTable({})).toEqual({
      Psalmi: [
        [
          'psalmody',
          'Ant. Antiphona Completorium 2 * ficta.',
          '&psalm(-21)\n',
          '&psalm(22)',
          'Ant. Antiphona Completorium 2 ficta.',
        ],
      ],
      Hymnus: [['hymn', 'v. Hymnus fictus.']],
      'Capitulum Responsorium Versus': [
        ['chapter', '!Fict 14:9\nv. Capitulum fictum.\n$Deo gratias'],
        ['short-responsory', '_\nR.br. Ficta.\nR. Ficta.\nV. Versus.\nR. Pars.\n&Gloria1\nR. Ficta.'],
        ['versicle', '_\nV. Unus.\nR. Alter.'],
      ],
      'Canticum: Nunc dimittis': [
        ['gospel-canticle', 'Ant. Ordinaria * ficta.', '&psalm(233)', 'Ant. Ordinaria ficta.'],
      ],
      'Antiphona finalis': [['marian-antiphon', '$ant Salve Regina', '&Divinum_auxilium']],
    });
  });

  test('octave de Pâques : le cantique a une antienne avant, une autre après', () => {
    const table = readTable({
      headers: officeSections('Tempora/Pasc0-0', { 'Ant 43': 'Paschalis * ficta.\nHæc * ficta.\n' }),
      day: { file: 'Tempora/Pasc0-0', week: 'Pasc0', side: 3, dayOfWeek: 0 },
      settings: { policy: 'divinum-officium', overrides: {} },
    });
    expect(table['Canticum: Nunc dimittis']).toEqual([
      ['gospel-canticle', 'Ant. Paschalis * ficta, allelúja.', '&psalm(233)', 'Ant. Hæc * ficta.'],
    ]);
  });

  test('antienne finale : l’appel par son nom, puis la bénédiction', () => {
    const [part] = COMPLINE_PROVIDERS.compline['Antiphona finalis'](createCompline()).parts;
    expect(part?.blocks[0].items).toMatchObject([
      { text: '$ant Salve Regina' },
      { text: '&Divinum_auxilium' },
    ]);
  });
});
