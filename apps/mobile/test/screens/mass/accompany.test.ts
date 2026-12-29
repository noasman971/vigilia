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

  it('des explications sans français ni gestes : elles se posent, et tout le latin reste', () => {
    const aids = { [`${KEY}|1`]: [[99, [[0, '']]]] } as const;
    const words: MassWords = { french: {}, aids, notes: [{ kind: 'n', text: 'Explication inventée.' }] };
    for (const language of ['latin', 'both', 'french'] as const) {
      expect(run({ language }, words).blocks.map(({ kind }) => kind)).toEqual([
        'explanation',
        'text',
        'text',
      ]);
    }
    expect(run({ showExplanations: false }, words).blocks).toEqual(BLOCKS);
  });

  it('sous un titre : le premier morceau devant lui, le second dessous', () => {
    const place = { partId: 'lorem', isPartTitle: true, kind: 'partTitle', spaceBefore: 1 } as const;
    const words = { title: 'Lorem', latin: null, nature: 'ordinaire', spoken: 'Lorem' };
    const title = { id: 'titre', ...place, ...words } as unknown as MassPageBlock;
    const blocks = [title, ...BLOCKS];
    const notes = ['Avant.', 'Dessous.'].map((note) => ({ kind: 'n', text: note }) as const);
    const pieces = [
      [5, [[0, '']]],
      [0, [[1, '']]],
    ] as const;
    const aids = { [`lorem|${keyOf(title)}|1`]: pieces };
    const shown = accompany(blocks, blocks, { french: {}, aids, notes }, SETTINGS, 'white').blocks;
    expect(shown.map((block) => ('text' in block ? block.text : block.kind))).toEqual([
      ...['Avant.', 'partTitle', 'Dessous.', 'text', 'text'],
    ]);
    expect(new Set(shown.map(({ id }) => id)).size).toBe(5);
  });

  it('sans texte dans la bibliothèque, le latin reste tel quel', () => {
    const { blocks } = run({}, { french: {}, aids: {}, notes: [] });
    expect(blocks).toEqual(BLOCKS);
  });
});

describe('les rubriques', () => {
  const rubric = (id: string, words: string): MassPageBlock => ({
    ...{ id, partId: 'lorem', isPartTitle: false, kind: 'rubric', spaceBefore: 1, spoken: words },
    runs: [{ ...RUN_STYLES.rubric, text: words }],
  });
  const page = [rubric('one', 'Rubrica prima.'), rubric('two', 'Rubrica secunda.'), BLOCKS[1]!];
  const withNote = (mass: '' | 'b' | 'c' = ''): MassWords => ({
    french: {},
    aids: { [`lorem|${keyOf(page[0]!)}|1`]: [[99, [[0, mass]]]] },
    notes: [{ kind: 'r', text: 'Rubrique inventée.' }],
  });
  /** Ce que la page montre : les réglages ôtent les rubriques latines avant que rien ne s'y pose. */
  const show = (settings: Partial<AccompanySettings>, words: MassWords) => {
    const all = { ...SETTINGS, showRubrics: true, ...settings };
    const shown = all.showRubrics ? page : page.filter(({ kind }) => kind !== 'rubric');
    return accompany(page, shown, words, all, 'white').blocks.map(({ id, kind }) => `${kind} ${id}`);
  };

  it('la française remplace la sienne ; une latine sans française reste', () => {
    for (const language of ['both', 'french'] as const)
      expect(show({ language }, withNote())).toEqual(['frenchRubric one-aid-0', 'rubric two', 'text b']);
  });

  it('en latin, aucune ne change', () => {
    expect(show({ language: 'latin' }, withNote())).toEqual(['rubric one', 'rubric two', 'text b']);
  });

  it('une française de la messe chantée ne remplace rien à la messe basse', () => {
    expect(show({ massForm: 'low' }, withNote('c'))).toEqual(['rubric one', 'rubric two', 'text b']);
    expect(show({ massForm: 'sung' }, withNote('c'))[0]).toBe('frenchRubric one-aid-0');
  });

  it('« Rubriques » éteint : ni latines, ni françaises', () => {
    for (const language of ['both', 'french', 'latin'] as const)
      expect(show({ language, showRubrics: false }, withNote())).toEqual(['text b']);
  });

  it('traduite, elle reste une rubrique, jamais un texte à dire', () => {
    const words: MassWords = {
      ...withNote(),
      ...{ aids: {}, french: { [`lorem|${keyOf(page[0]!)}`]: [[99, ['Rubrique traduite.']]] } },
    };
    expect(show({ language: 'both' }, words).slice(0, 2)).toEqual(['rubric one', 'frenchRubric one-fr']);
    expect(show({ language: 'french' }, words)[0]).toBe('frenchRubric one-fr');
  });
});

describe('le français d’une oraison, qui attend sa conclusion', () => {
  const caption = (id: string, words: string): MassPageBlock => ({
    ...{ id, partId: 'lorem', isPartTitle: false, kind: 'caption', spaceBefore: 1, spoken: words },
    runs: [{ ...RUN_STYLES.caption, text: words }],
  });
  const rubric: MassPageBlock = {
    ...{
      id: 'rubric',
      partId: 'lorem',
      isPartTitle: false,
      kind: 'rubric',
      spaceBefore: 1,
      spoken: 'Rubrica.',
    },
    runs: [{ ...RUN_STYLES.rubric, text: 'Rubrica.' }],
  };
  const [first, second] = [text('first', 'Lorem ipsum dolor.'), text('second', 'Sit amet consectetur.')];
  const [title, amen] = [caption('title', 'Commemoratio ficta'), text('amen', 'Amen.')];
  const conclusion = text('end', 'Per Dóminum nostrum lorem ipsum.');
  /** Oraisons au français marqué « après la conclusion » ; `more` : les autres textes traduits. */
  const pray = (
    page: readonly MassPageBlock[],
    settings: Partial<AccompanySettings> = {},
    more: MassWords['french'] = {},
  ) => {
    const french: MassWords['french'] = {
      [`lorem|${keyOf(first)}`]: [[99, ['Première.'], 1]],
      [`lorem|${keyOf(second)}`]: [[99, ['Seconde.'], 1]],
      ...more,
    };
    const all = { ...SETTINGS, ...settings };
    const shown = all.showRubrics ? page : page.filter(({ kind }) => kind !== 'rubric');
    const { blocks } = accompany(page, shown, { french, aids: {}, notes: [] }, all, 'white');
    return blocks.map((block) => (block.kind === 'french' ? block.paragraphs.join(' ') : block.id));
  };

  it('se pose après elle ; en français seul, il tient la place des deux', () => {
    expect(pray([first, conclusion, amen])).toEqual(['first', 'end', 'Première.', 'amen']);
    expect(pray([first, conclusion, amen], { language: 'french' })).toEqual(['Première.', 'amen']);
  });

  it.each([
    ...['Per eúndem Dóminum nostrum lorem.', 'Per eúmdem Dóminum nostrum lorem.', 'Qui tecum vivit lorem.'],
    ...['Qui vivis et regnas lorem.', 'Qui cum Pátre lorem.'],
  ])('« %s » est une conclusion', (words) => {
    expect(pray([first, text('end', words)])).toEqual(['first', 'end', 'Première.']);
  });

  it('deux oraisons, une conclusion : chacune a son français, jamais sous le titre de l’autre', () => {
    const page = [first, title, second, conclusion];
    expect(pray(page)).toEqual(['first', 'Première.', 'title', 'second', 'end', 'Seconde.']);
    expect(pray(page, { language: 'french' })).toEqual(['Première.', 'title', 'Seconde.']);
  });

  it('une conclusion qui a son propre français le garde', () => {
    const own: MassWords['french'] = { [`lorem|${keyOf(conclusion)}`]: [[99, ['Conclusion.']]] };
    expect(pray([first, conclusion], {}, own)).toEqual(['first', 'Première.', 'end', 'Conclusion.']);
  });

  it('une oraison restée en latin garde sa conclusion en latin', () => {
    const own: MassWords['french'] = { [`lorem|${keyOf(conclusion)}`]: [[0, ['Conclusion.']]] };
    const untranslated = text('other', 'Adipiscing elit.');
    for (const page of [
      [untranslated, conclusion],
      [untranslated, rubric, conclusion],
    ]) {
      expect(pray(page, {}, own)).toEqual(['other', 'end']);
      expect(pray(page, { language: 'french' }, own)).toEqual(['other', 'end']);
    }
    expect(pray([first, rubric, conclusion], {}, own)).toContain('Conclusion.');
  });

  it('devant une rubrique, montrée ou cachée, et à la fin de la page, rien ne se perd', () => {
    expect(pray([first, rubric, amen])).toEqual(['first', 'Première.', 'amen']);
    expect(pray([first, rubric, amen], { showRubrics: true })).toEqual([
      ...['first', 'Première.', 'rubric', 'amen'],
    ]);
    expect(pray([amen, first])).toEqual(['amen', 'first', 'Première.']);
  });
});

describe('un français d’un trait, sous un latin qu’une note coupe', () => {
  const read = (
    words: string,
    translation: string,
    letters: string,
    language: 'both' | 'french' = 'both',
  ) => {
    const block = text('v', words);
    const key = `lorem|${keyOf(block)}`;
    const aids: MassWords['aids'][string] = [
      [normalize(letters).length, []],
      [99, [[0, '']]],
    ];
    const note = { kind: 'n', text: 'Note inventée.' } as const;
    const all: MassWords = {
      french: { [key]: [[0, [translation]]] },
      aids: { [`${key}|1`]: aids },
      notes: [note],
    };
    const { blocks } = accompany([block], [block], all, { ...SETTINGS, language }, 'white');
    return blocks.map((shown) =>
      shown.kind === 'french'
        ? shown.paragraphs.join(' ')
        : shown.kind === 'text'
          ? shown.spoken
          : shown.kind,
    );
  };

  it('devant l’Alléluia, il se coupe comme lui', () => {
    const verse = ['Lorem ipsum. Allelúja, allelúja.', 'Verset inventé. Alleluia, alleluia.', 'Lorem ipsum.'];
    const [words, translation, letters] = verse as [string, string, string];
    expect(read(words, translation, letters)).toEqual([
      ...['Lorem ipsum. Allelúja, allelúja.', 'Verset inventé.', 'explanation'],
      ...['Allelúja, allelúja.', 'Alleluia, alleluia.'],
    ]);
    expect(read(words, translation, letters, 'french')).toEqual([
      ...['Verset inventé.', 'explanation', 'Alleluia, alleluia.'],
    ]);
  });

  it('ailleurs, le latin reste entier avec son français, et la note vient après', () => {
    expect(read('Lorem ipsum. Dolor sit.', 'Texte inventé.', 'Lorem ipsum.')).toEqual([
      ...['Lorem ipsum. Dolor sit.', 'Texte inventé.', 'explanation'],
    ]);
    // Le livre n'a pas l'Alléluia de ce latin : rien ne s'invente.
    expect(read('Lorem ipsum. Allelúja.', 'Texte inventé.', 'Lorem ipsum.', 'french')).toEqual([
      ...['Texte inventé.', 'explanation'],
    ]);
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
