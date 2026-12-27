// Le français et les gestes de la messe se posent près du latin, sans en ôter un mot.
import { describe, expect, it } from 'vitest';
import type { MassWords } from '../../../src/companion/mass-words.ts';
import { accompany, type AccompanySettings } from '../../../src/screens/mass/accompany.ts';
import { keyOf, normalize } from '../../../src/screens/mass/companion-keys.ts';
import { cutRuns, readFrenchWords } from '../../../src/screens/mass/companion-text.ts';
import type { MassPageBlock } from '../../../src/screens/mass/mass-page.ts';
import { RUN_STYLES } from '../../../src/prayer-text/runs.ts';

const text = (id: string, words: string): MassPageBlock => ({
  ...{ id, partId: 'lorem', isPartTitle: false, kind: 'text', spaceBefore: 1, spoken: words },
  runs: [{ ...RUN_STYLES.text, text: words }],
});
const BLOCKS = [text('a', 'Lorem ipsum dolor.'), text('b', 'Sit amet.')];
const KEY = `lorem|${keyOf(BLOCKS[0]!)}`;
const WORDS: MassWords = {
  french: { [KEY]: [[99, ['Traduction inventée.']]] },
  aids: {
    [`${KEY}|1`]: [
      [
        99,
        [
          [-1, '', 'debout', 'assis'],
          [0, ''],
          [1, 'c'],
        ],
      ],
    ],
  },
  notes: [
    { kind: 'g', text: 'Geste inventé.' },
    { kind: 'n', text: 'Note de la messe chantée.' },
  ],
};
const SETTINGS: AccompanySettings = {
  ...{ language: 'both', massForm: 'low', showGestures: true, showExplanations: true },
  ...{ showServerCues: false, showRubrics: false, showEngravings: false },
};
const run = (settings: Partial<AccompanySettings> = {}, words = WORDS) =>
  accompany(BLOCKS, BLOCKS, words, { ...SETTINGS, ...settings }, 'white');
const kinds = (settings?: Partial<AccompanySettings>) => run(settings).blocks.map(({ kind }) => kind);

describe('accompany', () => {
  it('l’attitude et le geste, puis le latin, puis son français', () => {
    expect(kinds()).toEqual(['posture', 'gesture', 'text', 'french', 'text']);
  });

  it('la messe chantée a son attitude et ses notes', () => {
    const { blocks } = run({ massForm: 'sung' });
    expect(blocks[0]).toMatchObject({ kind: 'posture', text: 'Assis' });
    expect(blocks.map(({ kind }) => kind)).toContain('explanation');
  });

  it('en latin seul, aucun français ; en français seul, ce qui n’est pas traduit reste en latin', () => {
    expect(kinds({ language: 'latin' })).not.toContain('french');
    expect(kinds({ language: 'french' })).toEqual(['posture', 'gesture', 'french', 'text']);
  });

  it('gestes et notes se cachent', () => {
    expect(kinds({ showGestures: false, showExplanations: false })).toEqual(['text', 'french', 'text']);
  });

  it('un bloc remplacé dit par qui : un lien vers lui mène à son français', () => {
    const { standIns, blocks } = run({ language: 'french' });
    for (const id of standIns.values()) expect(blocks.map((block) => block.id)).toContain(id);
    expect(standIns.has('a')).toBe(true);
  });

  it('sans texte dans la bibliothèque, le latin reste tel quel', () => {
    const { blocks } = run({}, { french: {}, aids: {}, notes: [] });
    expect(blocks).toEqual(BLOCKS);
  });
});

it('couper un texte n’en perd pas une lettre', () => {
  const runs = [{ ...RUN_STYLES.text, text: 'Lorem ipsum, dolor sit amet.' }];
  const pieces = cutRuns(runs, [normalize('Lorem ipsum').length, 99]);
  expect(pieces).toHaveLength(2);
  expect(
    normalize(
      pieces
        .flat()
        .map((piece) => piece.text)
        .join(''),
    ),
  ).toBe(normalize(runs[0]!.text));
});

it('le lecteur d’écran ne dit pas les marques', () => {
  expect(readFrenchWords('Un <i>mot</i> {rouge}.')).toBe('Un mot rouge.');
});
