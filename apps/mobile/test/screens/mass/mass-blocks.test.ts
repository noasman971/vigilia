// La page à plat : ce qui précède le texte, les sources, les prières repliées, et des repères qui ont tous un bloc.
import { describe, expect, test } from 'vitest';
import { findMarkBlocks } from '../../../src/reading/reading-marks.ts';
import {
  buildMassBlocks,
  findMarkAt,
  isInsideFold,
  type MassBlocksOptions,
} from '../../../src/screens/mass/mass-blocks.ts';
import { buildMassPage } from '../../../src/screens/mass/mass-page.ts';
import { massHeading } from './mass-day-fixtures.ts';
import { LOREM, mass, NO_TEXTS, omittedPart, paragraph, part, piece, SETTINGS } from './mass-fixtures.ts';

const page = buildMassPage(
  mass([
    part('introit', [paragraph(piece(LOREM))]),
    omittedPart('gloria'),
    part('leonine-prayers', [paragraph(piece(LOREM)), paragraph(piece(LOREM))]),
  ]),
  NO_TEXTS,
  SETTINGS,
);

const build = (options: Partial<MassBlocksOptions> = {}) =>
  buildMassBlocks({
    ...{ heading: massHeading(), page, language: 'latin', keepsPreviousVersion: false, isFoldOpen: false },
    ...options,
  });
const listKinds = (options: Partial<MassBlocksOptions> = {}) =>
  build(options).blocks.map(({ kind, partId }) => `${partId} ${kind}`);

describe('buildMassBlocks', () => {
  test('la tête, puis chaque partie et sa source ; une partie omise n’en a pas', () => {
    expect(listKinds()).toEqual([
      'head massHeading',
      'introit partTitle',
      'introit text',
      'introit source',
      'gloria omission',
      'leonine-prayers partTitle',
      'leonine-prayers fold',
      'leonine-prayers source',
    ]);
  });

  test('un Gloria dit plus loin garde sa ligne à sa place, sans partie', () => {
    const collect = part('collect', [paragraph(piece('!!Gloria\nv. Glória in excélsis Deo.'))]);
    const parts = [part('kyrie', [paragraph(piece(LOREM))]), omittedPart('gloria'), collect];
    const moved = buildMassPage(mass(parts), NO_TEXTS, SETTINGS);
    expect(listKinds({ page: moved }).slice(1, 6)).toEqual([
      ...['kyrie partTitle', 'kyrie text', 'kyrie source', 'gloria omission', 'collect partTitle'],
    ]);
  });

  test('les prières dépliées viennent entre le bouton et la source', () => {
    const inFold = listKinds({ isFoldOpen: true }).filter((kind) => kind.startsWith('leonine'));
    expect(inFold.slice(0, 2)).toEqual(['leonine-prayers partTitle', 'leonine-prayers fold']);
    expect(inFold).toHaveLength(5);
    expect(inFold.at(-1)).toBe('leonine-prayers source');
  });

  test('la traduction absente se dit une fois, et seulement si on la demande', () => {
    expect(listKinds({ language: 'both' }).filter((kind) => kind.endsWith('translationNote'))).toHaveLength(
      1,
    );
    expect(listKinds({ language: 'french' })[1]).toBe('head translationNote');
    expect(listKinds()).not.toContain('head translationNote');
  });

  test('l’encart d’installation passe avant la tête ; l’action liturgique a sa phrase', () => {
    const heading = massHeading({ celebration: 'Action liturgique' });
    expect(listKinds({ keepsPreviousVersion: true, heading }).slice(0, 3)).toEqual([
      'head previousVersion',
      'head massHeading',
      'head liturgicalActionNote',
    ]);
  });

  test('les blocs du texte gardent leur identité, et chaque identifiant est unique', () => {
    const { blocks } = build({ isFoldOpen: true });
    expect(blocks).toEqual(expect.arrayContaining([...page.blocks]));
    expect(page.blocks.every((block) => blocks.includes(block))).toBe(true);
    expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
  });

  test('un repère replié est ôté, et revient avec son texte', () => {
    const hidden = page.blocks.findLast(({ partId }) => partId === 'leonine-prayers')!;
    const mark = { id: hidden.id, title: 'Oratio', titleLanguage: 'la', parentId: hidden.partId } as const;
    const marked = { ...page, marks: [...page.marks, mark] };
    const closed = build({ page: marked });
    expect(closed.marks).toEqual(page.marks);
    expect(findMarkBlocks(closed.marks, closed.blocks)).not.toContain(-1);
    expect(build({ page: marked, isFoldOpen: true }).marks).toEqual(marked.marks);
  });
});

describe('place à reprendre', () => {
  const last = page.blocks.at(-1)!;

  test('dans les prières repliées, elle les ouvre', () => {
    expect(isInsideFold(page.blocks, last.id)).toBe(true);
    expect(isInsideFold(page.blocks, 'leonine-prayers-title')).toBe(false);
    expect(isInsideFold(page.blocks, undefined)).toBe(false);
  });

  test('donne le repère d’où elle dépend, ou le premier', () => {
    const whole = build({ isFoldOpen: true });
    expect(findMarkAt(whole, last.id)).toBe('leonine-prayers');
    expect(findMarkAt(whole, 'introit-source')).toBe('introit');
    expect(findMarkAt(whole, undefined)).toBe('introit');
    expect(findMarkAt({ blocks: [], marks: [] }, undefined)).toBeNull();
  });
});
