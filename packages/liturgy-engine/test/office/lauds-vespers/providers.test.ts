// Script de Laudes et de Vêpres : les lignes que DO aurait avant de les développer, par titre du gabarit.
import { describe, expect, test } from 'vitest';
import type { HourScriptItem, HourSectionContent } from '../../../src/office/hour-provider.ts';
import { LAUDS_VESPERS_PROVIDERS } from '../../../src/office/lauds-vespers/providers.ts';
import { buildMajorPsalmodyScript } from '../../../src/office/lauds-vespers/psalmody-script.ts';
import type { PsalmAntiphon, PsalmAssignment } from '../../../src/office/office-types.ts';
import { officeSections } from '../../support/office-texts.ts';
import { createTestMajorHour } from '../../support/major-hours.ts';

const readItem = (item: HourScriptItem): string => {
  if (item.kind === 'script') return item.text;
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
  const headers = [
    ...officeSections('Psalterium/Special/Major Special', {
      'Feria Laudes': '!Fict 1:1\nCapitulum.',
      'Hymnus Day2 Laudes': 'Hymnus ficta.',
      'Feria Versum 2': 'V. Ficta.\nR. Ficta.',
      'Feria Ant 2': 'Una * ficta.',
      'Preces feriales Laudes': '$Kyrie',
    }),
    ...officeSections('Psalterium/Common/Translate', { Hymnus: 'Hymnus fictus' }),
  ];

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

  test('capitule, hymne sous son titre, verset', () => {
    const context = createTestMajorHour({ headers });
    const content = LAUDS_VESPERS_PROVIDERS.lauds['Capitulum Hymnus Versus'](context);
    expect(readSection(content)).toEqual([
      ['chapter', '!Fict 1:1\nv. Capitulum.\n$Deo gratias'],
      ['hymn', '_', '!Hymnus fictus', 'v. Hymnus ficta.\n'],
      ['versicle', '_\nV. Ficta.\nR. Ficta.\n'],
    ]);
  });

  test('cantique entre son antienne et sa reprise', () => {
    const content = LAUDS_VESPERS_PROVIDERS.lauds['Canticum: Benedictus'](createTestMajorHour({ headers }));
    expect(readSection(content)).toEqual([
      ['gospel-canticle', 'Ant. Una * ficta.', '&psalm(231)', 'Ant. Una ficta.'],
    ]);
  });

  test('preces : dites, l’oraison qui suit le sait ; pas dites, une omission du n. 260', () => {
    const provide = LAUDS_VESPERS_PROVIDERS.lauds['Preces Feriales'];
    const day = { file: 'Tempora/Adv1-3', week: 'Adv1', title: 'Feria ficta', dayOfWeek: 3 } as const;
    const said = provide(createTestMajorHour({ headers, day }));
    expect(readSection(said)).toEqual([['preces', '$Kyrie\n']]);
    expect(said.progress).toEqual({ hasPreces: true });
    const omitted = provide(createTestMajorHour({ headers }));
    expect(omitted.parts[0]?.omission).toMatchObject({
      part: 'preces',
      reason: 'season',
      codeNumbers: ['260'],
    });
    expect(omitted.progress).toBeUndefined();
  });

  test('tableau des psaumes absent : une absence', () => {
    const context = createTestMajorHour();
    const missing = { ...context, office: { ...context.office, dayOfWeek: 9 as 0 } };
    expect(readSection(LAUDS_VESPERS_PROVIDERS.lauds.Psalmi(missing))).toEqual([
      ['psalmody', '<Day9 Laudes1>'],
    ]);
  });
});
