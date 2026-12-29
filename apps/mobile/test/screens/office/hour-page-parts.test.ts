// Parties de la page d'une heure factice : nocturnes à part, étiquettes, leçons, mémoires. Textes d'aucun livre.
import type { HourItem, HourPart } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { listPageParts } from '../../../src/screens/office/hour-page-parts.ts';
import type { HourPageBlock } from '../../../src/screens/office/hour-page.ts';
import { SETTINGS } from '../mass/mass-fixtures.ts';
import { buildPage, hourPart, piece, psalm } from './hour-fixtures.ts';

const textBlock = (title: string | null, ...texts: readonly string[]): HourPart['blocks'][number] => ({
  title,
  items: texts.map((text) => piece(text)),
});
const nocturnBlock = (title: string): HourPart['blocks'][number] => ({
  title,
  items: [piece('Ant. Lorem.'), psalm('2:1 Lorem: * ipsum.')],
});
const LESSON = ['V. Jube, Lorem.', 'Benedictio. Ipsum.', 'R. Amen.'];

/** Matines factices : des nocturnes d'un psaume et d'une leçon. */
const createNocturns = (titles: readonly string[]): HourPart =>
  hourPart('nocturns', [], {
    title: 'Psalmi cum lectionibus',
    blocks: titles.flatMap((title, index) => [
      nocturnBlock(title),
      textBlock(null, 'V. Dolor.', ...LESSON),
      textBlock(`Lectio ${index + 1}`, '!Liber 2 de Lorem\nDolor sit amet.'),
    ]),
  });

const NAMES = ['Nocturnus I', 'Nocturnus II', 'Nocturnus III'];
const findBlock = (blocks: readonly HourPageBlock[], id: string) => blocks.find((block) => block.id === id);

describe('nocturnes de Matines', () => {
  test('un nocturne, une partie : nom français, étiquettes de la base, texte dans l’ordre', () => {
    const part = createNocturns(NAMES);
    const listed = listPageParts([part], 'matins');
    expect(listed.map(({ id, names }) => [id, names.title, names.latinTitle])).toEqual([
      ['nocturns', 'Premier nocturne', 'Psalmi cum lectionibus, Nocturnus I'],
      ['nocturns.2', 'Deuxième nocturne', 'Nocturnus II'],
      ['nocturns.3', 'Troisième nocturne', 'Nocturnus III'],
    ]);
    const items = listed.flatMap((page) => page.part.blocks.flatMap((block) => block.items));
    expect(items).toEqual(part.blocks.flatMap((block) => block.items));
  });

  test('un seul nocturne ne se compte pas', () => {
    const [only, ...others] = listPageParts([createNocturns(['Ad Nocturnum'])], 'matins');
    expect(only?.names).toMatchObject({
      title: 'Nocturne',
      latinTitle: 'Psalmi cum lectionibus, Ad Nocturnum',
    });
    expect(others).toEqual([]);
  });

  test('sous chaque nocturne, ses psaumes et ses leçons ; une leçon commence à la bénédiction', () => {
    const { blocks, marks } = buildPage([createNocturns(NAMES.slice(0, 2))]);
    expect(marks.map(({ title, parentId, isStep }) => [title, parentId, isStep])).toEqual([
      ['Premier nocturne', null, undefined],
      ['Psaume 4', 'nocturns', true],
      ['Leçon 1', 'nocturns', true],
      ['Deuxième nocturne', null, undefined],
      ['Psaume 4', 'nocturns.2', true],
      ['Leçon 2', 'nocturns.2', true],
    ]);
    const [, , lesson] = marks;
    expect(findBlock(blocks, lesson?.id ?? '')).toMatchObject({ kind: 'signed', sign: '℣' });
    expect(blocks.filter(({ kind }) => kind === 'heading').at(1)).toMatchObject({
      ...{ text: 'Leçon 1', latinTitle: 'Lectio 1', language: 'fr', spoken: 'Leçon 1, Lectio 1' },
    });
  });

  test('une leçon sans bénédiction (jours saints) commence à son titre', () => {
    const part = hourPart('nocturns', [], {
      blocks: [nocturnBlock('Nocturnus I'), textBlock('Lectio 1', 'Lorem.'), textBlock('Te Deum', 'Ipsum.')],
    });
    const { blocks, marks } = buildPage([part]);
    expect(marks.slice(2).map(({ id, title }) => [title, findBlock(blocks, id)?.kind])).toEqual([
      ['Leçon 1', 'heading'],
      ['Te Deum', 'heading'],
    ]);
    expect(marks.at(-1)?.titleLanguage).toBe('la');
  });

  test('l’ouvrage d’où vient une leçon reste quand on masque les rubriques', () => {
    const part = createNocturns(['Ad Nocturnum']);
    const { blocks } = buildPage([part], { ...SETTINGS, showRubrics: false });
    expect(blocks.filter(({ kind }) => kind === 'reference')).toMatchObject([{ text: 'Liber 2 de Lorem' }]);
  });
});

describe('étiquettes', () => {
  test('une partie sans étiquette prend le titre de son seul texte, qui ne se répète pas', () => {
    const blocks = [textBlock(null, '_'), textBlock('Hymnus', 'Lorem ipsum.')];
    const page = buildPage([hourPart('hymn', [], { blocks })]);
    expect(page.blocks.map(({ kind }) => kind)).not.toContain('heading');
    expect(page.blocks[0]).toMatchObject({ title: 'Hymne', latinTitle: 'Hymnus' });
  });

  test('une étiquette de la base ne se remplace pas ; ce qui tient lieu du capitule le dit', () => {
    const titled = hourPart('hymn', [], { title: 'Lorem', blocks: [textBlock('Hymnus', 'Ipsum.')] });
    const instead = hourPart('versicle', [piece('Lorem.')], { title: 'Versus (In loco Capituli)' });
    const [hymn, versicle] = listPageParts([titled, instead], 'lauds').map(({ names }) => names);
    expect(hymn?.latinTitle).toBe('Lorem');
    expect(versicle).toEqual({
      ...{ title: 'À la place du capitule', titleLanguage: 'fr', latinTitle: 'Versus (In loco Capituli)' },
    });
  });

  test('une heure écrite en entier, coupée par une partie nommée : la suite le dit', () => {
    const parts = [
      hourPart('special', [piece('Lorem.')]),
      hourPart('martyrology', [piece('Ipsum.')], { title: 'Martyrologium' }),
      hourPart('special', [piece('Dolor.')]),
    ];
    expect(listPageParts(parts, 'prime').map(({ id, names }) => [id, names.title])).toEqual([
      ['special', 'Prime'],
      ['martyrology', 'Martyrologe'],
      ['special.2', 'Prime (suite)'],
    ]);
  });

  test('le titre d’une mémoire reste quand on masque les rubriques', () => {
    const memory = piece('!Commemoratio S. Lorem\nAnt. Ipsum.');
    for (const key of ['commemorations', 'oration'] as const) {
      const { blocks } = buildPage([hourPart(key, [memory])], { ...SETTINGS, showRubrics: false });
      expect(blocks.map(({ kind }) => kind)).toEqual(['partTitle', 'caption', 'signed']);
    }
  });
});

test('« /:(genuflectitur):/ » est une rubrique, même si le moteur dit les parenthèses prononcées', () => {
  const verse = piece('v. Lorem /:(ipsum):/ dolor (sit).', { parentheses: 'said' });
  const { blocks } = buildPage([hourPart('invitatory', [verse])], { ...SETTINGS, showRubrics: false });
  expect(blocks.at(-1)?.spoken).not.toMatch(/ipsum/i);
  expect(blocks.at(-1)?.spoken).toMatch(/sit/i);
});

describe('à Matines, où commence une leçon', () => {
  const psalms = [piece('Ant. Primum.'), psalm('4:2 Lorem.'), piece('V. Gloria.', { token: '&Gloria' })];
  const bridge = [piece('V. Versus.\nR. Ipsum.'), piece('v. Pater.'), piece('Absolutio. Dolor.')];
  const blessing = [piece('V. Jube, domne.'), piece('Benedictio. Sit.')];
  /** Ce que dit d'abord le lecteur d'écran là où mène chaque repère. */
  const readStarts = (opening: readonly HourItem[]) => {
    const { blocks, marks } = buildPage([
      hourPart('nocturns', [], {
        blocks: [
          { title: null, items: [...psalms, piece('Ant. Primum ipsum.'), ...opening] },
          textBlock('Lectio 1', 'Amet.'),
          { title: null, items: [piece('R. Elit.'), ...blessing] },
          textBlock('Lectio 2', 'Tempor.'),
        ],
      }),
    ]);
    return marks.slice(1).map(({ id, title }) => {
      const words = findBlock(blocks, id)?.spoken.match(/\p{L}+/gu) ?? [];
      return [title, ...words.slice(0, 2)].join(' ');
    });
  };

  test('la première, au verset qui suit les psaumes : la flèche ne le saute pas ; les autres, à leur bénédiction', () => {
    expect(readStarts([...bridge, ...blessing])).toEqual([
      ...['Psaume 4 Antienne Primum', 'Leçon 1 Verset Versus', 'Leçon 2 Verset Jube'],
    ]);
  });

  test('sans bénédiction (triduum, défunts), au verset aussi', () => {
    expect(readStarts(bridge)).toContain('Leçon 1 Verset Versus');
  });
});

test('les heures que le Petit Office écrit en entier retrouvent leurs parties, et leurs noms français', () => {
  const special = (title: string | null) => hourPart('special', [piece('Lorem.')], { title });
  const sext = [null, 'Hymnus', 'Psalmi', 'Capitulum', 'Oratio', 'Conclusio'].map(special);
  expect(listPageParts(sext, 'sext').map(({ id, names }) => [id, names.title, names.latinTitle])).toEqual([
    ['opening', 'Début', null],
    ['hymn', 'Hymne', 'Hymnus'],
    ['psalmody', 'Psaumes', 'Psalmi'],
    ['chapter', 'Capitule', 'Capitulum'],
    ['special', 'Oraison', 'Oratio'],
    ['conclusion', 'Conclusion', 'Conclusio'],
  ]);
  const compline = ['Canticum: Nunc dimittis', 'Antiphona finalis B.M.V.'].map(special);
  expect(listPageParts(compline, 'compline').map(({ names }) => names.title)).toEqual([
    ...['Cantique de Siméon', 'Antienne à la Vierge'],
  ]);
});
