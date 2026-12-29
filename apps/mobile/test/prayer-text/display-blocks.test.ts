// Mise en page d'une partie : groupes, blancs, lettrines, réglages. Textes factices : aucun n'est de la messe.
import { parseMarkup } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import {
  buildDisplayBlocks,
  MISSING_PASSAGE_TEXT,
  type DisplayBlock,
  type DisplayBlockOf,
  type DisplaySettings,
  type PartTitle,
  type PrayerPart,
} from '../../src/prayer-text/display-blocks.ts';
import { joinRuns } from '../../src/prayer-text/line-breaker.ts';

const SETTINGS: DisplaySettings = {
  showRubrics: true,
  showVerseNumbers: true,
  popeName: { accusative: '', ablative: '' },
  bishopName: { accusative: '', ablative: '' },
};
/** 70, 95 et 125 caractères environ. */
const SHORT = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod.';
const MEDIUM = `${SHORT} Tempor incididunt ut.`;
const LONG = `${SHORT} Tempor incididunt ut labore et dolore magna aliqua sit.`;

const passage = (isProper: boolean, ...lines: string[]) => ({
  isProper,
  blocks: parseMarkup(lines.join('\n'), { domain: 'missa', parentheses: 'rubric', section: 'Oratio' }),
});
const partOf = (passages: PrayerPart['passages'], options: Partial<PrayerPart> = {}): PrayerPart => ({
  ...{ id: 'part', heading: null, isCanon: false, passages },
  ...options,
});
const build = (part: PrayerPart, settings: Partial<DisplaySettings> = {}) =>
  buildDisplayBlocks(part, { ...SETTINGS, ...settings });
const buildProper = (...lines: string[]) => build(partOf([passage(true, ...lines)]));

const kinds = (blocks: readonly DisplayBlock[]) => blocks.map(({ kind }) => kind);
const pick = <Kind extends DisplayBlock['kind']>(blocks: readonly DisplayBlock[], kind: Kind) =>
  blocks.filter((block): block is DisplayBlockOf<Kind> => block.kind === kind);
const caps = (blocks: readonly DisplayBlock[]) =>
  pick(blocks, 'dropCap').map(({ cap }) => `${cap.lines} ${cap.tone}`);

describe('natures', () => {
  test('un bloc par paragraphe, avec son signe', () => {
    const blocks = buildProper('! Lorem ipsum dolor.', 'V. Lorem.', 'R. Ipsum.', 'S. Dolor.', 'Ant. Sit.');
    expect(kinds(blocks)).toEqual(['rubric', 'signed', 'signed', 'signed', 'signed']);
    expect(pick(blocks, 'signed').map(({ sign }) => sign)).toEqual(['℣', '℟', 'S.', 'Ant.']);
    expect(blocks.map(({ id }) => id)).toEqual(['part-0', 'part-1', 'part-2', 'part-3', 'part-4']);
  });

  test('des vers courts font une strophe, des lignes longues des paragraphes', () => {
    const [stanza] = buildProper('V. Lorem ipsum', 'dolor sit amet', 'consectetur elit.');
    expect(stanza).toMatchObject({ kind: 'stanza', lines: [{ sign: '℣' }, { sign: null }, { sign: null }] });
    expect(kinds(buildProper('Lorem ipsum', 'dolor sit amet', MEDIUM))).toEqual(['text', 'text', 'dropCap']);
    expect(kinds(buildProper('Lorem ipsum', 'dolor sit amet'))).toEqual(['text', 'text']);
  });

  test('le numéro d’un verset passe en marge, sans celui du psaume', () => {
    const [verse] = pick(buildProper('21:2 Lorem ipsum, * dolor sit.'), 'psalmVerse');
    expect(verse?.number).toBe('2');
    const numbers = pick(buildProper('(21:3) Lorem.', '4a Ipsum.', '5 Dolor.'), 'psalmVerse');
    expect(numbers.map(({ number }) => number)).toEqual(['3', '4a', '5']);
    expect(joinRuns(verse?.runs ?? [])).toMatch(/^Lorem ipsum,.\* dolor sit\.$/);
  });

  test('un texte absent se dit absent', () => {
    const blocks = buildProper('⟦manquant Lorem/Ipsum:Dolor⟧', '$Lorem ipsum');
    expect(blocks).toMatchObject([
      { kind: 'missing', spoken: MISSING_PASSAGE_TEXT },
      { kind: 'missing', spoken: MISSING_PASSAGE_TEXT },
    ]);
  });
});

describe('voix de la Passion', () => {
  const PASSION = ['Pássio Lorem', '! Matt 1:1', 'Lorem ipsum: J. Dolor. C. Sit. S. Amet.', 'C. Lorem.'];

  test('la légende vient juste avant la première, une seule fois', () => {
    const blocks = buildProper(...PASSION);
    expect(blocks.map(({ id, kind, spaceBefore }) => [id, kind, spaceBefore])).toEqual([
      ['part-0', 'text', 0],
      ['part-1', 'reference', 0.7],
      ['part-2-voices', 'voiceLegend', 0.6],
      ['part-2', 'text', 0.6],
      ['part-3', 'text', 0.32],
    ]);
    expect(blocks[2]?.spoken).toBe(
      'Dans la Passion, J. : le Christ. C. : le chroniqueur. S. : les autres voix.',
    );
  });

  test('rubriques masquées, elle reste : les voix aussi', () => {
    const blocks = build(partOf([passage(true, ...PASSION)]), { showRubrics: false });
    expect(kinds(blocks)).toContain('voiceLegend');
  });

  test('sans voix, pas de légende', () => {
    expect(kinds(buildProper('Lorem ipsum: S. Dolor.', 'S. Amet.'))).not.toContain('voiceLegend');
  });
});

describe('lettrines', () => {
  test('le premier texte long du propre, sur trois lignes, ou deux s’il est court', () => {
    expect(caps(buildProper(MEDIUM, LONG))).toEqual(['3 dropCap']);
    expect(caps(buildProper(SHORT))).toEqual(['2 dropCap']);
    expect(caps(buildProper('Lorem ipsum dolor.'))).toEqual([]);
  });

  test('une mémoire a la sienne, une seule', () => {
    const blocks = buildProper(LONG, '! Commemoratio Lorem', LONG, LONG);
    expect(kinds(blocks)).toEqual(['dropCap', 'caption', 'dropCap', 'text']);
  });

  test('l’ordinaire : deux lignes à l’encre, pour un long texte à initiale', () => {
    const ordinary = partOf([passage(false, `v. ${LONG}`, LONG, `v. ${SHORT}`, `v. ${LONG}`)]);
    expect(caps(build(ordinary))).toEqual(['2 ink', '2 ink']);
  });

  test('le Canon ouvre par la plus grande', () => {
    const canon = partOf([passage(false, '! Lorem ipsum dolor.', `v. ${SHORT}`, `v. ${LONG}`)], {
      isCanon: true,
    });
    expect(caps(build(canon))).toEqual(['canon dropCap', '2 ink']);
  });

  test('jamais sur une conclusion, une croix ou une minuscule', () => {
    expect(caps(buildProper(`r. ${LONG}`, `+ ${LONG}`, LONG.toLowerCase()))).toEqual([]);
  });
});

describe('blancs', () => {
  test('suivent la nature du bloc et celle d’avant', () => {
    const blocks = buildProper(
      '! Lorem ipsum dolor.',
      'v. Lorem.',
      'r. Ipsum dolor.',
      'R. Amen.',
      '! Ps 1:1',
      'v. Sit.',
      '!! Lorem',
      'v. Dolor.',
      '!!! IPSUM.',
      'v. Amet.',
    );
    expect(blocks.map(({ spaceBefore }) => spaceBefore)).toEqual([
      0, 0.45, 0.1, 0.32, 0.7, 0.15, 1.65, 0.6, 1.75, 1.75,
    ]);
  });
});

describe('réglages', () => {
  const part = partOf([
    passage(true, '! Lorem ipsum dolor.', '! Ps 1:1', `v. ${LONG} (dolor sit) amet.`, '(2) Lorem ipsum.'),
  ]);

  test('rubriques masquées : les références restent, les identifiants ne changent pas', () => {
    const [shown, hidden] = [build(part), build(part, { showRubrics: false })];
    expect(kinds(shown)).toEqual(['rubric', 'reference', 'dropCap', 'text']);
    expect(hidden.map(({ id }) => id)).toEqual(shown.slice(1).map(({ id }) => id));
    const [text] = pick(hidden, 'dropCap');
    expect(joinRuns(text?.runs ?? [])).toBe(`${LONG} amet.`);
    expect(text?.spoken).toBe(`${LONG} amet.`);
  });

  test('numéros de versets masqués', () => {
    const last = (settings: Partial<DisplaySettings>) =>
      joinRuns(pick(build(part, settings), 'text').at(-1)?.runs ?? []);
    expect(last({})).toContain('2');
    expect(last({ showVerseNumbers: false })).toBe('Lorem ipsum.');
  });

  test('noms du pape et de l’évêque, à l’ablatif', () => {
    const popeName = { accusative: 'Ipsum', ablative: 'Ipso' };
    const [block] = build(partOf([passage(false, 'Lorem N.p et N.b dolor.')]), { popeName });
    expect(block?.spoken).toBe('Lorem Ipso et N. dolor.');
  });
});

describe('titre et origine', () => {
  const heading: PartTitle = {
    ...{ title: 'Lorem', latinTitle: 'Ipsum', signLegend: null },
    titleLanguage: 'fr',
  };

  test('le titre dit d’où vient la partie', () => {
    const spoken = (passages: PrayerPart['passages']) =>
      build(partOf(passages, { heading })).map((block) => (block.isPartTitle ? block.spoken : ''))[0];
    expect(spoken([passage(true, 'Dolor.')])).toBe('Lorem, Ipsum, propre');
    expect(spoken([passage(false, 'Dolor.')])).toBe('Lorem, Ipsum');
    expect(spoken([passage(false, 'Dolor.'), passage(true, 'Sit.')])).toBe(
      'Lorem, Ipsum, ordinaire et propre',
    );
  });

  test('un nom latin égal au titre ne se répète pas', () => {
    const [title] = build(
      partOf([passage(true, 'Dolor.')], { heading: { ...heading, latinTitle: 'Lorem' } }),
    );
    expect(title).toMatchObject({ kind: 'partTitle', latinTitle: null, spoken: 'Lorem, propre' });
  });

  test('une partie mêlée dit où commence le propre et où l’ordinaire reprend', () => {
    const blocks = build(
      partOf([passage(false, 'V. Lorem.'), passage(true, '! Ps 1:1', 'Ipsum.'), passage(false, 'R. Dolor.')]),
    );
    expect(blocks).toMatchObject([
      { kind: 'signed', spaceBefore: 0 },
      { kind: 'reference', nature: 'proper', spoken: 'propre : Ps 1:1', spaceBefore: 0.9 },
      { kind: 'text' },
      { kind: 'nature', nature: 'ordinary', spoken: 'ordinaire', spaceBefore: 0.9 },
      { kind: 'signed', spaceBefore: 0 },
    ]);
  });
});
