// Script de Laudes et de Vêpres : les lignes que DO aurait avant de les développer, par titre du gabarit.
import { describe, expect, test } from 'vitest';
import type { HourScriptItem, HourSectionContent } from '../../../src/office/hour-provider.ts';
import type { MajorHour, MajorHourContext } from '../../../src/office/lauds-vespers/major-hour-context.ts';
import { LAUDS_VESPERS_PROVIDERS } from '../../../src/office/lauds-vespers/providers.ts';
import { buildMajorPsalmodyScript } from '../../../src/office/lauds-vespers/psalmody-script.ts';
import type { PsalmAntiphon, PsalmAssignment } from '../../../src/office/office-types.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestMajorHour, type TestMajorHour } from '../../support/major-hours.ts';

const readItem = (item: HourScriptItem): string => {
  if (item.kind === 'script') return item.text;
  if (item.kind === 'call') return item.token;
  return item.kind === 'absence' ? `<${item.section}>` : `<${item.reason}>`;
};

/** Parties d'une section : leur clé, puis le titre et les lignes de chaque paragraphe. */
const readSection = ({ parts }: HourSectionContent) =>
  parts.map(({ key, blocks }) => [
    key,
    ...blocks.flatMap(({ title, items }) => [
      ...(title === null ? [] : [`!${title}`]),
      ...items.map(readItem),
    ]),
  ]);

const NONE: PsalmAntiphon = { kind: 'none', reason: 'season' };
const say = (text: string): PsalmAntiphon => ({ kind: 'said', text, sources: [] });
const assign = (antiphon: PsalmAntiphon, ...numbers: readonly number[]): PsalmAssignment => ({
  antiphon,
  psalms: numbers.map((number) => ({ number, from: null, to: null })),
  psalmSources: [],
});
const build = (...assignments: readonly PsalmAssignment[]) =>
  buildMajorPsalmodyScript(assignments).map(readItem).join('\n');

describe('psalmodie', () => {
  test('chaque antienne avant et après ses psaumes, deux lignes vides entre deux antiennes', () => {
    expect(build(assign(say('Una * ficta.'), 50), assign(say('Altera * ficta.'), 62))).toBe(
      [
        ...['Ant. Una * ficta.', '&psalm(50)', 'Ant. Una ficta.', '', ''],
        ...['Ant. Altera * ficta.', '&psalm(62)', 'Ant. Altera ficta.'],
      ].join('\n'),
    );
  });

  test('ligne sans antienne : sous celle d’avant, reprise après le dernier psaume', () => {
    expect(build(assign(say('Una * ficta.'), 138), assign(NONE, 139), assign(say('Altera.'), 140))).toBe(
      [
        ...['Ant. Una * ficta.', '&psalm(138)', '', '', '&psalm(139)', 'Ant. Una ficta.', '', ''],
        ...['Ant. Altera.', '&psalm(140)', 'Ant. Altera.'],
      ].join('\n'),
    );
  });

  test('plusieurs psaumes d’une même ligne : « - » devant chacun, sauf le dernier', () => {
    expect(build(assign(say('Una.'), 62, 66), assign(NONE, 148))).toBe(
      ['Ant. Una.', '&psalm(-62)', '', '', '&psalm(66)', '', '', '&psalm(148)', 'Ant. Una.'].join('\n'),
    );
  });

  test('première ligne sans antienne : les psaumes seuls ; antienne absente : l’absence, avant et après', () => {
    expect(build(assign(NONE, 4), assign(NONE, 5))).toBe('&psalm(4)\n\n\n&psalm(5)');
    const absent = { kind: 'absence', file: 'Fictus', section: 'Ant' } as const;
    expect(build(assign(absent, 4), assign(say('Una.'), 5))).toBe(
      '<Ant>\n&psalm(4)\n<Ant>\nAnt. Una.\n&psalm(5)\nAnt. Una.',
    );
  });
});

describe('table de Laudes et de Vêpres', () => {
  // Chaque heure a ses textes, tous différents : une part de Laudes servie à Vêpres se voit.
  const headers = [
    ...officeSections('Psalterium/Special/Major Special', {
      'Feria Laudes': '!Fict 1:1\nCapitulum Laudum.',
      'Feria Vespera': '!Fict 2:2\nCapitulum Vesperarum.',
      'Hymnus Day2 Laudes': 'Hymnus Laudum.',
      'Hymnus Day2 Vespera': 'Hymnus Vesperarum.',
      'Feria Versum 2': 'V. Laudum.\nR. Ficta.',
      'Feria Versum 3': 'V. Vesperarum.\nR. Ficta.',
      'Feria Ant 2': 'Laudum * ficta.',
      'Feria Ant 3': 'Vesperarum * ficta.',
      'Preces feriales Laudes': '$Kyrie',
      'Preces feriales Vespera': '$Pater noster',
    }),
    ...officeSections('Psalterium/Common/Translate', { Hymnus: 'Hymnus fictus' }),
  ];
  const { lauds, vespers } = LAUDS_VESPERS_PROVIDERS;
  const createContext = (hour: MajorHour, input: TestMajorHour = {}): MajorHourContext =>
    createTestMajorHour({ headers, hour, ...input });

  test('heures et titres du lot', () => {
    const titles = Object.entries(LAUDS_VESPERS_PROVIDERS).map(([hour, sections]) => [
      hour,
      Object.keys(sections),
    ]);
    expect(titles).toEqual([
      ['lauds', ['Psalmi', 'Capitulum Hymnus Versus', 'Canticum: Benedictus', 'Preces Feriales']],
      ['vespers', ['Psalmi', 'Capitulum Hymnus Versus', 'Canticum: Magnificat', 'Preces Feriales']],
    ]);
  });

  test.each([
    ['lauds', lauds.Psalmi, 'Laudes1', 20],
    ['vespers', vespers.Psalmi, 'Vespera', 220],
  ] as const)('psaumes, chacun sous son antienne (%s)', (hour, provide, table, psalm) => {
    const [part, ...others] = readSection(provide(createContext(hour)));
    expect(others).toEqual([]);
    expect(part?.map((line) => line.trimEnd())).toEqual([
      'psalmody',
      ...[1, 2, 3, 4, 5].flatMap((line) => [
        `Ant. ${table} ${line} * ficta.`,
        `&psalm(${psalm + line})`,
        `Ant. ${table} ${line} ficta.`,
      ]),
    ]);
  });

  test.each([
    ['lauds', lauds['Capitulum Hymnus Versus'], '!Fict 1:1', 'Laudum'],
    ['vespers', vespers['Capitulum Hymnus Versus'], '!Fict 2:2', 'Vesperarum'],
  ] as const)('capitule, hymne sous son titre, verset (%s)', (hour, provide, reference, name) => {
    expect(readSection(provide(createContext(hour)))).toEqual([
      ['chapter', `${reference}\nv. Capitulum ${name}.\n$Deo gratias`],
      ['hymn', '_', '!Hymnus fictus', `v. Hymnus ${name}.\n`],
      ['versicle', `_\nV. ${name}.\nR. Ficta.\n`],
    ]);
  });

  test.each([
    ['lauds', lauds['Canticum: Benedictus'], 'Laudum', 231],
    ['vespers', vespers['Canticum: Magnificat'], 'Vesperarum', 232],
  ] as const)('cantique entre son antienne et sa reprise (%s)', (hour, provide, name, canticle) => {
    expect(readSection(provide(createContext(hour)))).toEqual([
      ['gospel-canticle', `Ant. ${name} * ficta.`, `&psalm(${canticle})`, `Ant. ${name} ficta.`],
    ]);
  });

  describe('preces', () => {
    const PENITENTIAL = { file: 'Tempora/Adv1-3', week: 'Adv1', title: 'Feria ficta', dayOfWeek: 3 } as const;

    test.each([
      ['lauds', lauds['Preces Feriales'], '$Kyrie\n'],
      ['vespers', vespers['Preces Feriales'], '$Pater noster\n'],
    ] as const)('dites, l’oraison qui suit le sait ; pas dites, une omission du n. 260 (%s)', (...row) => {
      const [hour, provide, preces] = row;
      const said = provide(createContext(hour, { day: PENITENTIAL }));
      expect(readSection(said)).toEqual([['preces', preces]]);
      expect(said.progress).toEqual({ hasPreces: true });
      const omitted = provide(createContext(hour));
      expect(omitted.parts[0]?.omission).toMatchObject({
        part: 'preces',
        reason: 'season',
        codeNumbers: ['260'],
      });
      expect(omitted.progress).toBeUndefined();
    });

    // Même un mercredi de l'Avent, dont le temps les demande : la raison n'est ni le temps, ni le n. 260.
    test.each(['lauds', 'vespers'] as const)(
      'Petit Office : omises par l’office même, sans numéro (%s)',
      (hour) => {
        const day = { ...PENITENTIAL, file: 'Commune/C12A', votive: 'C12' } as const;
        const omitted = LAUDS_VESPERS_PROVIDERS[hour]['Preces Feriales'](createContext(hour, { day }));
        expect(omitted.parts[0]?.omission).toMatchObject({
          part: 'preces',
          reason: 'office',
          codeNumbers: [],
        });
        expect(omitted.progress).toBeUndefined();
      },
    );

    test('samedi des Quatre-Temps : à Laudes, jamais à Vêpres', () => {
      const day = { ...PENITENTIAL, file: 'Tempora/Adv3-6', week: 'Adv3', dayOfWeek: 6 } as const;
      const saturday = { day };
      expect(readSection(lauds['Preces Feriales'](createContext('lauds', saturday)))).toEqual([
        ['preces', '$Kyrie\n'],
      ]);
      const omitted = vespers['Preces Feriales'](createContext('vespers', saturday));
      expect(omitted.parts[0]?.omission?.part).toBe('preces');
    });
  });

  // Aucun texte de la base n'en a à ces heures de 2020 à 2050 (docs/office.md, 11.7) : textes fictifs.
  test.each(['lauds', 'vespers'] as const)('parenthèses : dites, jamais une rubrique (%s)', (hour) => {
    const withParentheses = headers.map((header) => ({
      ...header,
      text: header.text.replace(/\.$/gmu, ' (inquit).'),
    }));
    const context = createContext(hour, { headers: withParentheses });
    const said = Object.values(LAUDS_VESPERS_PROVIDERS[hour])
      .flatMap((provide) => provide(context).parts)
      .flatMap(({ key, blocks }) => blocks.flatMap(({ items }) => items.map((item) => ({ key, item }))))
      .flatMap(({ key, item }) =>
        item.kind === 'script' && item.text.includes('(inquit)') ? [[key, item.parentheses]] : [],
      );
    expect(said).toEqual([
      ['chapter', 'said'],
      ['hymn', 'said'],
      ['versicle', 'said'],
      ['gospel-canticle', 'said'],
      ['gospel-canticle', 'said'],
    ]);
  });

  test('tableau des psaumes absent : une absence', () => {
    const context = createTestMajorHour();
    const missing = { ...context, office: { ...context.office, dayOfWeek: 9 as 0 } };
    expect(readSection(lauds.Psalmi(missing))).toEqual([['psalmody', '<Day9 Laudes1>']]);
  });
});
