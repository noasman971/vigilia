// La page à plat : ce qui précède le texte, le texte entier, et des repères qui ont tous un bloc.
import { describe, expect, test } from 'vitest';
import { findMarkAt, findMarkBlocks } from '../../../src/reading/reading-marks.ts';
import {
  buildMassBlocks,
  listShownParts,
  type MassBlocksOptions,
} from '../../../src/screens/mass/mass-blocks.ts';
import { buildMassPage, type MassPage } from '../../../src/screens/mass/mass-page.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { NO_MASS_WORDS } from '../../../src/companion/mass-words.ts';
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

/** La messe d'une app sans texte français. */
const accompanyInLatin = (anchors: MassPage['blocks']) => ({
  anchors,
  words: NO_MASS_WORDS,
  settings: { ...DEFAULT_SETTINGS, bishopFrench: null },
});

const build = (options: Partial<MassBlocksOptions> = {}) =>
  buildMassBlocks({
    ...{ heading: massHeading(), page, keepsPreviousVersion: false },
    companion: accompanyInLatin((options.page ?? page).blocks),
    ...options,
  });
const listKinds = (options: Partial<MassBlocksOptions> = {}) =>
  build(options).blocks.map(({ kind, partId }) => `${partId} ${kind}`);

describe('buildMassBlocks', () => {
  test('la tête, puis chaque partie, rien de replié ; une partie omise n’a que sa ligne', () => {
    expect(listKinds()).toEqual([
      ...['head massHeading', 'introit partTitle', 'introit text', 'gloria omission'],
      ...['leonine-prayers partTitle', 'leonine-prayers text', 'leonine-prayers text'],
    ]);
  });

  test('un Gloria dit plus loin garde sa ligne à sa place, sans partie', () => {
    const collect = part('collect', [paragraph(piece('!!Gloria\nv. Glória in excélsis Deo.'))]);
    const parts = [part('kyrie', [paragraph(piece(LOREM))]), omittedPart('gloria'), collect];
    const moved = buildMassPage(mass(parts), NO_TEXTS, SETTINGS);
    expect(listKinds({ page: moved }).slice(1, 5)).toEqual([
      ...['kyrie partTitle', 'kyrie text', 'gloria omission', 'collect partTitle'],
    ]);
  });

  test('sans les notes, messe chantée réglée ou non, aucune prière ne part', () => {
    const companion = {
      ...accompanyInLatin(page.blocks),
      settings: { ...DEFAULT_SETTINGS, bishopFrench: null, massForm: 'sung' },
    };
    expect(listKinds({ companion } as Partial<MassBlocksOptions>)).toEqual(listKinds());
  });

  test('des explications sans gravures : l’app pose les siennes ; avec les leurs, elle n’en ajoute pas', () => {
    const canon = buildMassPage(mass([part('canon', [paragraph(piece(LOREM))])]), NO_TEXTS, SETTINGS);
    const countEngravings = (kind: 'n' | 'i') => {
      const words = { ...NO_MASS_WORDS, notes: [{ kind, text: 'Note inventée.' }] };
      const companion = { ...accompanyInLatin(canon.blocks), words };
      const kinds = listKinds({ page: canon, showEngravings: true, companion });
      return kinds.filter((line) => line.endsWith('engraving')).length;
    };
    expect(countEngravings('n')).toBeGreaterThan(0);
    expect(countEngravings('i')).toBe(0);
  });

  test('l’encart d’installation passe avant la tête ; l’action liturgique a sa phrase', () => {
    const heading = massHeading({ celebration: 'Action liturgique' });
    expect(listKinds({ keepsPreviousVersion: true, heading }).slice(0, 3)).toEqual([
      'head previousVersion',
      'head massHeading',
      'head liturgicalActionNote',
    ]);
  });

  test('tout le texte est là, dans son ordre, et chaque identifiant est unique', () => {
    const { blocks } = build();
    expect(blocks.slice(1).map(({ id }) => id)).toEqual(page.blocks.map(({ id }) => id));
    expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
  });

  test('chaque repère a son bloc', () => {
    const { marks, blocks } = build();
    expect(marks).toEqual(page.marks);
    expect(findMarkBlocks(marks, blocks)).not.toContain(-1);
  });
});

describe('listShownParts', () => {
  const listFor = (massForm: 'low' | 'sung') => {
    const words = { ...NO_MASS_WORDS, notes: [{ kind: 'n', text: 'Note inventée.' }] } as const;
    const companion = {
      anchors: page.blocks,
      words,
      settings: { ...DEFAULT_SETTINGS, bishopFrench: null, massForm },
    };
    return listShownParts(page, build({ companion })).map(({ id }) => id);
  };

  test('à la messe basse, toutes les parties, même omises', () => {
    expect(listFor('low')).toEqual(['introit', 'gloria', 'leonine-prayers']);
  });

  test('à la messe chantée, sans les prières que la page n’a plus', () => {
    expect(listFor('sung')).toEqual(['introit', 'gloria']);
  });

  test('une partie omise sans ligne sur la page reste dans la liste', () => {
    const silent = { ...page, blocks: page.blocks.filter(({ partId }) => partId !== 'gloria') };
    expect(listShownParts(silent, build({ page: silent })).map(({ id }) => id)).toContain('gloria');
  });
});

test('une place à reprendre donne le repère d’où elle dépend, ou le premier', () => {
  const whole = build();
  expect(findMarkAt(whole, page.blocks.at(-1)!.id)).toBe('leonine-prayers');
  expect(findMarkAt(whole, undefined)).toBe('introit');
  expect(findMarkAt({ blocks: [], marks: [] }, undefined)).toBeNull();
});
