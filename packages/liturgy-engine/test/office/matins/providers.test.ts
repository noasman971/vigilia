// Script de Matines (docs/office.md, 5), sans base : les lignes que DO aurait avant de les développer, un paragraphe par
// nocturne, l'appel de chaque leçon ; et le plan, qui réunit les parties. Leçons : `lessons.test.ts`.
import { describe, expect, test } from 'vitest';
import type { HourSectionContent } from '../../../src/office/hour-provider.ts';
import { formatScriptPart } from '../../../src/office/hour-script-section.ts';
import { computeMatinsPlan } from '../../../src/office/matins/matins-plan.ts';
import { MATINS_PROVIDERS } from '../../../src/office/matins/providers.ts';
import {
  buildTestList,
  createTestMatins,
  TEST_MATINS_PSALTER,
  type TestMatins,
} from '../../support/matins.ts';
import { listRules } from '../../support/minor-hours.ts';
import { officeSections, TEST_OFFICE_FILE } from '../../support/office-texts.ts';

const NINE = '9 lectiones';
const FERIA = { file: 'Tempora/Pent06-2', title: 'Feria III ficta' } as const;
const OWN = officeSections(TEST_OFFICE_FILE, { 'Ant Matutinum': buildTestList('Propria', 9) });

const provide = (title: keyof typeof MATINS_PROVIDERS.matins, input: TestMatins): HourSectionContent =>
  MATINS_PROVIDERS.matins[title](createTestMatins(input));

/** Lignes du script de la seule partie d'une section. */
const readScript = ({ parts }: HourSectionContent): string => {
  expect(parts).toHaveLength(1);
  return formatScriptPart(parts[0]!);
};

/** Psaume sous son antienne, comme DO : une ligne vide après l'antienne reprise. */
const formatPsalm = (antiphon: string, psalm: number): readonly string[] => [
  `Ant. ${antiphon} * ficta.`,
  `&psalm(${psalm})`,
  `Ant. ${antiphon} ficta.`,
  '',
  '',
];

/** « Pater noster », l'absolution, puis les bénédictions des leçons, à partir de la première. */
const formatLessons = (absolution: string, blessings: readonly string[], first = 1): readonly string[] => [
  '$rubrica Pater secreto',
  '$Pater noster Et',
  `Absolutio. ${absolution}`,
  '$Amen',
  '',
  '',
  ...blessings.flatMap((blessing, index) => [
    ...['V. Jube fictum.', '', '', `Benedictio. ${blessing}`, '$Amen', `&lectio(${first + index})`, '', ''],
  ]),
];

describe('Invitatorium et Hymnus', () => {
  test('chacun sa partie ; l’hymne suit la ligne vide du capitule', () => {
    const invitatory = provide('Invitatorium', { day: FERIA });
    expect(invitatory.parts[0]!.key).toBe('invitatory');
    expect(readScript(invitatory).split('\n')[0]).toBe('Ant. Invitatio 2, * ficta.');
    const hymn = provide('Hymnus', { day: FERIA });
    expect(hymn.parts[0]!.key).toBe('hymn');
    expect(readScript(hymn).trimEnd()).toBe('\nv. Hymnus fictus 2.\nAmen.');
  });

  test('un texte absent se voit', () => {
    expect(readScript(provide('Hymnus', { day: FERIA, psalter: [] }))).toContain('Day2 Hymnus');
  });
});

test('parenthèses d’une antienne, d’un verset, de l’hymne : dites, jamais une rubrique', () => {
  const mark = (text: string) =>
    text.replaceAll('* ficta', '* (inquit) ficta').replaceAll('Versus', 'V (inquit)');
  const psalter = TEST_MATINS_PSALTER.map((header) => ({ ...header, text: mark(header.text) }));
  const { parts } = provide('Psalmi cum lectionibus', { day: FERIA, psalter });
  const said = parts[0]!.blocks.flatMap(({ items }) =>
    items.flatMap((item) =>
      item.kind === 'script' && item.text.includes('(inquit)') ? [item.parentheses] : [],
    ),
  );
  // Neuf antiennes, chacune avec sa reprise, et un verset.
  expect(said).toEqual(Array.from({ length: 19 }, () => 'said'));
});

describe('Psalmi cum lectionibus', () => {
  test('un nocturne : psaumes, verset, absolution, et trois leçons à leur place', () => {
    const content = provide('Psalmi cum lectionibus', { day: FERIA });
    expect(content.parts[0]!.key).toBe('nocturns');
    const psalms = [1, 2, 3].flatMap((nocturn) =>
      [1, 2, 3].flatMap((psalm) => formatPsalm(`Dies2 ${nocturn}${psalm}`, Number(`2${nocturn}${psalm}`))),
    );
    expect(readScript(content).split('\n')).toEqual([
      '!Ad Nocturnum',
      ...psalms,
      ...['V. Versus Dies2 3.', 'R. Responsum.', '', ''],
      ...formatLessons('Absolutio 2.', ['Secunda 1.', 'Secunda 2.', 'Secunda 3.']),
    ]);
  });

  test('trois nocturnes : un titre et un paragraphe chacun, neuf leçons', () => {
    const [part] = provide('Psalmi cum lectionibus', { rank: 5, rule: NINE, headers: OWN }).parts;
    expect(part!.blocks.map(({ title }) => title)).toEqual(['Nocturnus I', 'Nocturnus II', 'Nocturnus III']);
    const second = formatScriptPart({ blocks: [part!.blocks[1]!] }).split('\n');
    expect(second).toEqual([
      '!Nocturnus II',
      ...[1, 2, 3].flatMap((psalm) => formatPsalm(`Propria 2${psalm}`, Number(`92${psalm}`))),
      ...['V. Versus Propria 2.', 'R. Responsum.', '', ''],
      ...formatLessons('Absolutio 2.', ['Secunda 1.', 'Secunda 2.', 'Secunda 3.'], 4),
    ]);
  });

  test('une antienne pour plusieurs psaumes : dite avant le premier, reprise après le dernier', () => {
    const day = { file: 'Tempora/Pasc2-2', week: 'Pasc2' };
    const lines = readScript(provide('Psalmi cum lectionibus', { day })).split('\n');
    expect(lines.slice(1, 9)).toEqual([
      ...[
        'Ant. Allelúja, * allelúja, allelúja.',
        '&psalm(211)',
        '',
        '',
        '&psalm(212)',
        '',
        '',
        '&psalm(213)',
      ],
    ]);
    const last = lines.indexOf('&psalm(233)');
    expect(lines.slice(last, last + 4)).toEqual([
      ...['&psalm(233)', 'Ant. Allelúja, allelúja, allelúja.', '', ''],
    ]);
  });

  test('« Limit Benedictio » : le « Pater » tout en silence, puis les leçons seules (n. 208)', () => {
    const rule = 'Limit Benedictio Oratio';
    const script = readScript(provide('Psalmi cum lectionibus', { day: FERIA, rule }));
    expect(script.split('\n').slice(-15)).toEqual([
      ...['V. Versus Dies2 3.', 'R. Responsum.', '', '', '$Pater totum secreto', '', ''].slice(1),
      ...['&lectio(1)', '', '', '&lectio(2)', '', '', '&lectio(3)', '', ''],
    ]);
  });

  test('une antienne ou un « Jube, domne » que la base n’a pas se voit, et le reste se dit', () => {
    const day = { file: 'Tempora/Pasc2-2', week: 'Pasc2' };
    const lines = readScript(provide('Psalmi cum lectionibus', { day, hasAlleluiaWord: false })).split('\n');
    const missing = '⟦manquant Psalterium/Common/Prayers:Alleluia⟧';
    expect(lines.slice(1, 4)).toEqual([missing, '&psalm(211)', '']);
    const last = lines.indexOf('&psalm(233)');
    expect(lines.slice(last, last + 2)).toEqual(['&psalm(233)', missing]);

    const psalter = TEST_MATINS_PSALTER.filter(({ section }) => section !== 'Jube domne');
    const [part] = provide('Psalmi cum lectionibus', { day: FERIA, psalter }).parts;
    const absences = part!.blocks[0]!.items.filter(({ kind }) => kind === 'absence');
    expect(absences).toEqual(
      Array(3).fill({ kind: 'absence', file: 'Psalterium/Common/Prayers', section: 'Jube domne' }),
    );
    expect(readScript({ parts: [part!] })).toContain('Benedictio. Secunda 3.');
  });

  test('chaque appel porte sa leçon, à son rang ; un tableau absent se voit', () => {
    const items = provide('Psalmi cum lectionibus', { day: FERIA }).parts[0]!.blocks[0]!.items;
    expect(items.filter(({ kind }) => kind === 'call')).toMatchObject(
      [1, 2, 3].map((lesson) => ({
        token: `&lectio(${lesson})`,
        blocks: [{ title: `Lectio ${lesson}` }, { title: null }],
      })),
    );
    expect(readScript(provide('Psalmi cum lectionibus', { day: FERIA, psalter: [] }))).toContain('Day2');
  });
});

describe('computeMatinsPlan', () => {
  test('type, parties, et rangs des leçons de chaque nocturne', () => {
    const plan = computeMatinsPlan(createTestMatins({ rank: 5, rule: NINE, headers: OWN }));
    expect(plan).toMatchObject({
      type: 'as-written',
      invitatory: { text: expect.stringContaining('Invitatio 2') as string },
      hymn: { text: expect.stringContaining('Hymnus fictus 2') as string },
      psalmody: { hasThreeNocturns: true },
    });
    if ('kind' in plan.psalmody) throw new Error('Tableau absent.');
    expect(plan.psalmody.nocturns.map(({ lessons }) => lessons)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ]);
    expect(plan.psalmody.nocturns.every(({ blessings }) => blessings?.blessings.length === 3)).toBe(true);
  });

  test('une partie que la règle omet vaut null, et ne note aucune règle (n. 182, 185, 208)', () => {
    const rule = 'Omit Incipit Invitatorium Hymnus\nLimit Benedictio';
    const context = createTestMatins({ day: FERIA, rule });
    const { invitatory, hymn, psalmody } = computeMatinsPlan(context);
    expect([invitatory, hymn]).toEqual([null, null]);
    expect(psalmody).toMatchObject({ nocturns: [{ blessings: null, lessons: [1, 2, 3] }] });
    expect(listRules(context)).toEqual([
      'matins.psalms-of-weekday',
      'matins.one-nocturn',
      'matins.last-versicle',
      'matins.without-blessings',
    ]);
  });

  test('un psautier absent est une absence du plan, pas un nocturne vide', () => {
    expect(computeMatinsPlan(createTestMatins({ day: FERIA, psalter: [] })).psalmody).toMatchObject({
      kind: 'absence',
      section: 'Day2',
    });
  });
});
