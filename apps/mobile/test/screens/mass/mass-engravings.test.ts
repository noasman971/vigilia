// Gravures dans le texte de la messe : un bloc de plus, devant une prière ou sous un titre, jamais dans une prière. Textes
// factices : de la messe ne paraissent que les premiers mots qui servent à trouver une prière.
import type { MassBlock, MassPartKey } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { insertEngravings } from '../../../src/screens/mass/mass-engravings.ts';
import { buildMassPage } from '../../../src/screens/mass/mass-page.ts';
import {
  LOREM,
  mass,
  NO_TEXTS,
  omission,
  paragraph,
  part,
  piece,
  proper,
  SETTINGS,
} from './mass-fixtures.ts';

const buildTexts = (key: MassPartKey, ...blocks: MassBlock[]) =>
  buildMassPage(mass([part(key, blocks)]), NO_TEXTS, SETTINGS).blocks;

/** Ordre des blocs : la gravure, ou le genre du bloc. Une prière est une prière, à lettrine ou non. */
const outline = (key: MassPartKey, ...blocks: MassBlock[]) => {
  const texts = buildTexts(key, ...blocks);
  return insertEngravings(key, texts, texts, 'violet').map((block) => {
    if (block.kind === 'engraving') return block.gravure;
    return block.kind === 'text' || block.kind === 'dropCap' ? 'prayer' : block.kind;
  });
};

const prayer = (opening: string) => paragraph(piece(`${opening} lorem ipsum.`));

const CANON = [
  prayer('Te ígitur'),
  prayer('Meménto, Dómine'),
  prayer('Communicántes'),
  paragraph(piece('!!!LOREM IPSUM.')),
  paragraph(piece('!Dolor sit.\n!Amet dicit:\nv. Símili modo lorem.')),
  prayer('Meménto étiam'),
];

describe('insertEngravings', () => {
  test('canon : sous le titre, et devant les prières qui ont la leur', () => {
    expect(outline('canon', ...CANON)).toEqual([
      ...['partTitle', 'm-crucifiement', 'prayer', 'prayer'],
      ...['f-toussaint', 'prayer', 'consecration'],
      // La première rubrique suit les paroles, la seconde annonce la prière : la gravure passe entre les deux.
      ...['rubric', 'calice', 'rubric', 'prayer', 'defunts', 'prayer'],
    ]);
  });

  test('un Communicantes propre garde contre lui le mot « propre » et sa rubrique', () => {
    const own = paragraph(proper('!Lorem :\nv. Communicántes ipsum.', { token: null }));
    expect(outline('canon', prayer('Te ígitur'), own)).toEqual([
      ...['partTitle', 'm-crucifiement', 'prayer', 'f-toussaint', 'nature', 'rubric', 'prayer'],
    ]);
  });

  test('une prière absente n’a pas de gravure ; une prière citée au milieu d’une autre non plus', () => {
    const quoted = paragraph(piece('Lorem Communicántes, símili modo, Meménto étiam.'));
    expect(outline('canon', quoted)).toEqual(['partTitle', 'm-crucifiement', 'prayer']);
  });

  test.each<[string, string]>([
    ['Joann. 1:1', 'ev-jn'],
    ['Matt 2:1-12', 'ev-mt'],
    ['Marc 16:1-7', 'ev-mc'],
    ['Luc 2:1-14', 'ev-lc'],
  ])('évangile « %s » : %s', (reference, gravure) => {
    const gospel = paragraph(proper(`!${reference}\n${LOREM}`, { token: '&evangelium' }));
    expect(outline('gospel', gospel)).toContain(gravure);
    expect(outline('last-gospel', gospel)).toContain(gravure);
  });

  test('sans évangéliste nommé, rien à l’évangile ; le dernier Évangile est de S. Jean', () => {
    expect(outline('gospel', paragraph(piece(LOREM)))).not.toContainEqual(expect.stringMatching(/^ev-/));
    expect(outline('last-gospel', paragraph(piece(LOREM)))[1]).toBe('ev-jn');
  });

  test('communion : sous la ligne qui la nomme', () => {
    const lines = [prayer('Ante'), paragraph(omission('communion-of-the-faithful')), prayer('Post')];
    expect(outline('communion-preparation', ...lines)).toEqual([
      ...['partTitle', 'prayer', 'omission', 'f-dieu', 'prayer'],
    ]);
    expect(outline('communion-preparation', prayer('Ante'), prayer('Post'))).not.toContain('f-dieu');
  });

  test.each<[MassPartKey, string]>([
    ['incensation', 'f-michel'],
    ['gloria', 'm-nativite'],
  ])('%s : sous le titre', (key, gravure) => {
    expect(outline(key, prayer('Lorem')).slice(0, 2)).toEqual(['partTitle', gravure]);
  });

  test('une partie sans gravure reste telle quelle', () => {
    const texts = buildTexts('collect', prayer('Lorem'));
    expect(insertEngravings('collect', texts, texts, 'violet')).toEqual(texts);
  });

  test('le texte ne change que par le blanc du bloc qui suit une gravure', () => {
    const texts = buildTexts('canon', ...CANON);
    const shown = insertEngravings('canon', texts, texts, 'red');
    const engravings = shown.flatMap((block) => (block.kind === 'engraving' ? [block] : []));
    expect(engravings).toHaveLength(4);
    const isAfterEngraving = (id: string) =>
      shown[shown.findIndex((block) => block.id === id) - 1]?.kind === 'engraving';
    expect(shown.filter(({ kind }) => kind !== 'engraving')).toEqual(
      texts.map((block) => (isAfterEngraving(block.id) ? { ...block, spaceBefore: 0 } : block)),
    );
    // Couleur du jour, et un nom à soi : la place de lecture s'accroche aux noms des blocs.
    expect(new Set(engravings.map(({ color }) => color))).toEqual(new Set(['red']));
    expect(new Set(shown.map(({ id }) => id)).size).toBe(shown.length);
    expect(engravings.every(({ partId, spaceBefore }) => partId === 'canon' && spaceBefore > 0)).toBe(true);
  });
});
