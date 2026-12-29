// Des morceaux du moteur aux passages : phrases réunies, origine, jetons, place des omissions.
import { createMemoryTextLookup } from '@vigilia/content-reader';
import type { MassPart, MassTextPiece } from '@vigilia/liturgy-engine';
import { textOf } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import { createTokenResolver, readMassPart } from '../../../src/screens/mass/mass-passages.ts';
import { NO_TEXTS, omission, paragraph, part, piece, proper } from './mass-fixtures.ts';

const read = (source: MassPart, texts = NO_TEXTS) => readMassPart(source, createTokenResolver(texts));
/** « propre : text rubric… », un élément par passage. */
const outline = (source: MassPart) =>
  read(source).passages.map(
    ({ blocks, isProper }) =>
      `${isProper ? 'propre' : 'ordinaire'} : ${blocks.map(({ kind }) => kind).join(' ')}`,
  );

describe('origine des passages', () => {
  test('ce qu’un propre appelle en fait partie, l’Ordo non', () => {
    const items = [
      piece('v. Dolor.', { token: '$Oremus' }),
      proper('Lorem ipsum.'),
      piece('r. Per dolor.', { token: '$Per Dominum' }),
      proper('_\nSit amet.'),
      piece('R. Elit.', { token: '$Deo gratias' }),
      piece('!Sed do'),
      piece('R. Tempor.', { token: '$Deo gratias' }),
    ];
    expect(outline(part('collect', [paragraph(...items)]))).toEqual([
      'ordinaire : text',
      'propre : text',
      'propre : text',
      'propre : separator text',
      'propre : response',
      'ordinaire : rubric',
      'ordinaire : response separator',
    ]);
  });

  test('ce qu’un propre appelle n’est pourtant pas du jour : la recherche le lit avec l’ordinaire', () => {
    const items = [
      proper('Lorem.', { token: '&evangelium' }),
      piece('R. Ipsum.', { token: '$Laus tibi' }),
      proper('dolor,', { token: '&communicantes' }),
      piece('sit amet.', { isJoined: true }),
    ];
    const { passages } = read(part('gospel', [paragraph(...items)]));
    expect(passages.map(({ isProper, hasProperText }) => [isProper, hasProperText])).toEqual([
      [true, true],
      [true, false],
      [true, true],
    ]);
  });

  test('un paragraphe nouveau repart de l’ordinaire', () => {
    const blocks = [paragraph(proper('Lorem.')), paragraph(piece('Ipsum.', { token: '$Oremus' }))];
    expect(outline(part('collect', blocks))).toEqual([
      'propre : text separator',
      'ordinaire : text separator',
    ]);
  });

  test('les paroles de la consécration restent avec le récit propre qui les amène', () => {
    const blocks = [paragraph(proper('Lorem.', { token: '&communicantes' }), piece('!!!IPSUM\n!Dolor'))];
    expect(outline(part('canon', blocks))).toEqual([
      'propre : text',
      'propre : consecration rubric separator',
    ]);
    expect(outline(part('canon', [paragraph(piece('!!!IPSUM'))]))).toEqual([
      'ordinaire : consecration separator',
    ]);
  });

  test('la préface commune est de l’ordinaire', () => {
    const preface = (section: string) =>
      proper(`!Lorem\nv. Ipsum.`, {
        token: '&prefatio',
        sources: [{ domain: 'missa', file: 'Ordo/Prefationes', section, variantCondition: '', lines: null }],
      });
    expect(outline(part('preface', [paragraph(preface('Communis'))]))).toEqual([
      'ordinaire : prefaceTitle text separator',
    ]);
    expect(outline(part('preface', [paragraph(preface('Test'))]))).toEqual([
      'propre : prefaceTitle text separator',
    ]);
  });

  test('le titre d’un paragraphe ouvre son groupe', () => {
    const blocks = [{ title: 'Lorem', items: [piece('!Ipsum')] }];
    expect(outline(part('offertory', blocks))).toEqual([
      'ordinaire : heading',
      'ordinaire : rubric separator',
    ]);
  });
});

describe('phrases réunies', () => {
  const readTexts = (...items: readonly MassTextPiece[]) =>
    read(part('canon', [paragraph(...items)])).passages.map(({ blocks, isProper }) => ({
      isProper,
      texts: blocks.filter(({ kind }) => kind !== 'separator').map((block) => textOf(block)),
    }));

  test('l’insert et la suite de l’Ordo font un seul bloc', () => {
    const items = [
      proper('v. Lorem ipsum,', { token: '&communicantes' }),
      piece('dolor sit amet.', { isJoined: true }),
    ];
    expect(readTexts(...items)).toEqual([{ isProper: true, texts: ['Lorem ipsum, dolor sit amet.'] }]);
  });

  test('la rubrique d’un insert passe avant la phrase, qui se lit d’un trait', () => {
    const items = [
      piece('!Lorem\nv. Ipsum dolor,'),
      proper('!Sit amet\nconsectetur,', { token: '&hancigitur', isJoined: true }),
      piece('adipiscing elit.', { isJoined: true }),
    ];
    expect(readTexts(...items)).toEqual([
      { isProper: true, texts: ['Lorem', 'Sit amet', 'Ipsum dolor, consectetur, adipiscing elit.'] },
    ]);
  });

  test('sans insert propre, la phrase reste de l’ordinaire', () => {
    const items = [piece('v. Lorem,'), piece('ipsum.', { isJoined: true })];
    expect(readTexts(...items)).toEqual([{ isProper: false, texts: ['Lorem, ipsum.'] }]);
  });

  test('une rubrique seule suit la phrase', () => {
    const items = [piece('v. Lorem.'), piece('!Ipsum', { isJoined: true })];
    expect(readTexts(...items)).toEqual([{ isProper: false, texts: ['Lorem.', 'Ipsum'] }]);
  });
});

test('une omission se place avant le bloc qui la suit', () => {
  const blocks = [
    paragraph(piece('!Lorem'), omission('dominus-vobiscum'), piece('!Ipsum')),
    paragraph(omission('kiss-of-peace')),
    paragraph(piece('Dolor.')),
  ];
  expect(read(part('collect', blocks)).omissions.map(({ omission: { item }, rank }) => [item, rank])).toEqual(
    [
      ['dominus-vobiscum', 1],
      ['kiss-of-peace', 3],
    ],
  );
});

describe('jeton que le moteur aurait laissé', () => {
  const texts = createMemoryTextLookup([
    { domain: 'missa', file: 'Ordo/Prayers', section: 'Lorem', text: 'R. Ipsum.' },
    { domain: 'missa', file: 'Ordo/Prayers', section: 'Dolor', text: 'Sit.', isDayDependent: true },
  ]);
  const readKinds = (text: string) =>
    read(part('collect', [paragraph(piece(text))]), texts).passages.flatMap(({ blocks }) =>
      blocks.map((block) => `${block.kind} ${textOf(block)}`.trim()),
    );

  test('prend la prière commune de ce nom', () => {
    expect(readKinds('$Lorem')).toEqual(['response Ipsum.', 'separator']);
  });

  test('sinon le passage est dit absent, jamais montré brut', () => {
    for (const text of ['$Absent', '$Dolor', '&Lorem']) {
      expect(readKinds(text)).toEqual(['missing', 'separator']);
    }
  });
});
