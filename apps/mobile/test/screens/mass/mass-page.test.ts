// Page de la messe : parties, blocs à plat, repères, omissions, identifiants. Textes factices : de la messe ne
// paraissent que les premiers mots cherchés par les repères.
import type { ComposedOrdinary, MassPart } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { findMarkBlocks } from '../../../src/reading/reading-marks.ts';
import {
  buildMassPage,
  type MassPage,
  type MassPageBlock,
  type MassPageSettings,
} from '../../../src/screens/mass/mass-page.ts';
import {
  LOREM,
  mass,
  NO_TEXTS,
  omission,
  omittedPart,
  paragraph,
  part,
  piece,
  proper,
  SETTINGS,
} from './mass-fixtures.ts';

const build = (
  parts: readonly MassPart[],
  options: Partial<ComposedOrdinary> = {},
  settings: Partial<MassPageSettings> = {},
  isToday = true,
): MassPage => buildMassPage(mass(parts, options), NO_TEXTS, { ...SETTINGS, ...settings }, isToday);

const ids = (blocks: readonly MassPageBlock[]) => blocks.map(({ id }) => id);
const outline = ({ blocks }: MassPage) => blocks.map(({ id, kind }) => `${id} ${kind}`);
const readLegends = ({ blocks }: MassPage) =>
  blocks.flatMap((block) => (block.kind === 'partTitle' ? [block.signLegend] : []));

const KYRIE = part('kyrie', [paragraph(piece('!Lorem\nS. Ipsum.'))], { title: 'Kyrie' });
const COLLECT = part(
  'collect',
  [paragraph(piece('!Dolor'), proper(LOREM), piece('r. Per sit.', { token: '$Per Dominum' }))],
  { title: 'Oratio' },
);

describe('parties', () => {
  test('titre, nature, sources ; la partie omise garde sa ligne', () => {
    const { parts } = build([KYRIE, omittedPart('gloria'), COLLECT]);
    expect(
      parts.map(({ id, title, latinTitle, nature, isOmitted }) => [
        ...[id, title, latinTitle, nature, isOmitted],
      ]),
    ).toEqual([
      ['kyrie', 'Kyrie', null, 'ordinary', false],
      ['gloria', 'Gloria', null, 'ordinary', true],
      ['collect', 'Collecte', 'Oratio', 'mixed', false],
    ]);
    // L'Ordo est cité deux fois : une seule source, sans numéros de lignes.
    expect(parts.map(({ sources }) => sources)).toEqual([
      [{ domain: 'missa', file: 'Ordo/Ordo', section: '__preamble', variantCondition: '' }],
      [],
      [
        { domain: 'missa', file: 'Ordo/Ordo', section: '__preamble', variantCondition: '' },
        { domain: 'missa', file: 'Tempora/Test', section: 'Oratio', variantCondition: '' },
      ],
    ]);
  });

  test('la légende suit le premier titre montré, avec les signes de toute la page', () => {
    const signs = part('conclusion', [paragraph(piece('D. Lorem.\nO. Ipsum.\nV. Dolor.'))]);
    expect(readLegends(build([omittedPart('foot-of-the-altar'), KYRIE, COLLECT]))).toEqual([
      'S. : prêtre.',
      null,
    ]);
    expect(readLegends(build([KYRIE, signs]))).toEqual([
      'S. : prêtre. D. : diacre. O. : tous. ℣ : verset.',
      null,
    ]);
  });

  test('une partie dont les réglages ne laissent rien disparaît, et sa légende passe à la suivante', () => {
    const rubricOnly = part('prelude', [paragraph(proper('!Lorem', { token: null }))]);
    const parts = [rubricOnly, KYRIE];
    expect(build(parts).parts.map(({ id }) => id)).toEqual(['prelude', 'kyrie']);
    const page = build(parts, {}, { showRubrics: false });
    expect(page.parts.map(({ id }) => id)).toEqual(['kyrie']);
    expect(page.marks.map(({ id }) => id)).toEqual(['kyrie']);
    expect(outline(page)).toEqual(['kyrie-title partTitle', 'kyrie-1 signed']);
    expect(readLegends(page)).toEqual(['S. : prêtre.']);
  });

  test('sans les prières après la messe basse, rien d’autre ne change, et aucune ligne ne les dit omises', () => {
    const leonine = part('leonine-prayers', [paragraph(piece(LOREM))]);
    const others = build([KYRIE, COLLECT]);
    for (const prayers of [leonine, omittedPart('leonine-prayers')]) {
      expect(build([KYRIE, COLLECT, prayers], {}, { showLowMassPrayers: false })).toEqual(others);
      const { parts, blocks } = build([KYRIE, COLLECT, prayers], {}, { showLowMassPrayers: true });
      expect(parts.map(({ id }) => id)).toEqual(['kyrie', 'collect', 'leonine-prayers']);
      expect(blocks.slice(0, others.blocks.length)).toEqual(others.blocks);
      expect(blocks.length).toBeGreaterThan(others.blocks.length);
    }
  });

  test('le texte continu porte le nom de son jour, sans légende', () => {
    const prelude = part('prelude', [paragraph(proper(`${LOREM}\nS. Ipsum.`, { token: null }))]);
    const page = build([prelude], { isFullText: true, date: { year: 2026, month: 4, day: 3 } });
    expect(page.parts.map(({ title }) => title)).toEqual(['Action liturgique']);
    expect(page.marks.map(({ title }) => title)).toEqual(['Action liturgique']);
    expect(readLegends(page)).toEqual([null]);
  });

  test('seul le Canon a la grande lettrine et le double filet', () => {
    const text = [paragraph(piece(`v. ${LOREM} ${LOREM}`))];
    const page = build([part('canon', text), part('conclusion', text)]);
    expect(page.blocks.flatMap((block) => (block.kind === 'dropCap' ? [block.cap.lines] : []))).toEqual([
      'canon',
      2,
    ]);
  });
});

describe('omissions', () => {
  test('la partie omise tient en une ligne, sans titre', () => {
    const page = build([omittedPart('gloria')]);
    expect(page.blocks).toEqual([
      {
        ...{ id: 'gloria-omission-part', partId: 'gloria', isPartTitle: false, kind: 'omission' },
        ...{ spaceBefore: 2, text: 'Pas de Gloria aujourd’hui.', spoken: 'Pas de Gloria aujourd’hui.' },
      },
    ]);
    expect(page.marks).toEqual([]);
  });

  test('un autre jour que celui du téléphone, la page et la feuille parlent de cette messe', () => {
    const read = (isToday: boolean) => {
      const { blocks, parts } = build([omittedPart('gloria'), KYRIE], {}, {}, isToday);
      const [line] = blocks;
      return [line?.spoken, ...parts.map(({ omittedWords }) => omittedWords)];
    };
    expect(read(true)).toEqual(['Pas de Gloria aujourd’hui.', 'pas aujourd’hui', null]);
    expect(read(false)).toEqual(['Pas de Gloria à cette messe.', 'pas à cette messe', null]);
  });

  test('un Gloria dit dans la collecte : sa ligne le dit, la feuille ne le marque pas omis', () => {
    const collect = part('collect', [paragraph(proper(`${LOREM}\n_\n!!Gloria\nv. Glória in excélsis Deo.`))]);
    const page = build([KYRIE, omittedPart('gloria'), collect]);
    expect(page.blocks.find(({ kind }) => kind === 'omission')).toMatchObject({
      ...{ id: 'gloria-omission-part', text: 'Le Gloria se dit plus loin, avant la dernière collecte.' },
    });
    expect(page.parts.map(({ id }) => id)).toEqual(['kyrie', 'collect']);
    expect(page.marks.map(({ title, parentId }) => [title, parentId])).toEqual([
      ['Kyrie', null],
      ['Collecte', null],
      ['Gloria', 'collect'],
    ]);
    // Une rubrique qui le nomme ne le dit pas.
    const rubric = part('collect', [paragraph(piece('!Dicitur Glória in excélsis Deo.\nLorem.'))]);
    expect(build([omittedPart('gloria'), rubric]).parts[0]).toMatchObject({ id: 'gloria', isOmitted: true });
  });

  test('une omission se lit à sa place, avec un blanc de chaque côté', () => {
    const items = [piece('!Lorem'), omission('dominus-vobiscum', 'ember-lessons'), piece('!Ipsum')];
    const { blocks } = build([part('collect', [paragraph(...items)])]);
    expect(blocks.map(({ id, spaceBefore }) => [id, spaceBefore])).toEqual([
      ['collect-title', 0],
      ['collect-0', 0],
      ['collect-omission-dominus-vobiscum', 0.7],
      ['collect-1', 0.7],
    ]);
  });

  test('sa place ne change pas quand les rubriques sont masquées', () => {
    const items = [piece('!Lorem'), omission('dominus-vobiscum', 'ember-lessons'), piece('!Ipsum\nDolor.')];
    const page = build([part('collect', [paragraph(...items)])], {}, { showRubrics: false });
    expect(page.blocks.map(({ id, spaceBefore }) => [id, spaceBefore])).toEqual([
      ['collect-title', 0],
      ['collect-omission-dominus-vobiscum', 0],
      ['collect-2', 0.7],
    ]);
  });

  test('à la fin d’une partie, elle ferme la partie', () => {
    const page = build([part('offertory', [paragraph(piece('Lorem.'), omission('gloria-patri'))])]);
    expect(ids(page.blocks)).toEqual(['offertory-title', 'offertory-0', 'offertory-omission-gloria-patri']);
  });

  test('juste avant la première voix de la Passion, elle passe avant la légende', () => {
    const items = [
      piece('Lorem.'),
      omission('dominus-vobiscum'),
      proper('Ipsum: J. Dolor. C. Sit. S. Amet.'),
    ];
    expect(ids(build([part('gospel', [paragraph(...items)])]).blocks)).toEqual([
      'gospel-title',
      'gospel-0',
      'gospel-omission-dominus-vobiscum',
      'gospel-1-voices',
      'gospel-1-nature',
      'gospel-1',
    ]);
  });

  test('ce qui ne se dit pas ne laisse pas de trace', () => {
    const blocks = [paragraph(omission('kiss-of-peace', 'low-mass')), paragraph(piece('Lorem.'))];
    expect(ids(build([part('communion-preparation', blocks)]).blocks)).toEqual([
      'communion-preparation-title',
      'communion-preparation-0',
    ]);
  });
});

describe('passages que la base n’a pas', () => {
  test('une partie vide se dit manquante, à sa place : dans la page, les repères et la feuille', () => {
    for (const settings of [{}, { showRubrics: false }]) {
      const page = build([KYRIE, part('secret', []), COLLECT], {}, settings);
      expect(page.blocks.filter(({ partId }) => partId === 'secret')).toMatchObject([
        { id: 'secret-title', kind: 'partTitle', title: 'Secrète' },
        {
          ...{ id: 'secret-missing', kind: 'missing' },
          spoken: 'Ce passage manque dans nos textes. Prenez votre missel pour celui-ci.',
        },
      ]);
      expect(page.marks.map(({ id }) => id)).toEqual(['kyrie', 'secret', 'collect']);
      expect(page.parts.map(({ id }) => id)).toEqual(['kyrie', 'secret', 'collect']);
      expect(page.parts.every(({ isOmitted }) => !isOmitted)).toBe(true);
    }
  });

  test('une partie où rien ne se dit ce jour-là n’annonce aucun manque', () => {
    const silent = part('communion-preparation', [paragraph(omission('kiss-of-peace', 'low-mass'))]);
    expect(build([silent, KYRIE]).parts.map(({ id }) => id)).toEqual(['kyrie']);
  });

  const gradual = (file: string, section: string) => {
    const source = { domain: 'missa', file, section, variantCondition: '', lines: null } as const;
    return part('gradual', [
      paragraph(proper(`!Ps 1:1\n${LOREM}`, { token: '&graduale', sources: [source] })),
    ]);
  };

  test('un trait sans son graduel : le manque se dit au-dessus, avec son nom', () => {
    const { blocks } = build([gradual('Sancti/01-27', 'Tractus')]);
    expect(blocks.map(({ id, kind, spaceBefore }) => [id, kind, spaceBefore])).toEqual([
      ['gradual-title', 'partTitle', 0],
      ['gradual-missing', 'missing', 0],
      ['gradual-0', 'reference', 0.7],
      ['gradual-1', 'dropCap', 0.15],
    ]);
    expect(blocks[1]).toMatchObject({
      name: 'Graduel',
      spoken: 'Graduel. Ce passage manque dans nos textes. Prenez votre missel pour celui-ci.',
    });
  });

  test('ni avant la Septuagésime, ni pour un autre trait', () => {
    for (const [file, section] of [
      ['Sancti/01-27', 'Graduale'],
      ['Sancti/02-02', 'Tractus'],
    ] as const)
      expect(ids(build([gradual(file, section)]).blocks)).not.toContain('gradual-missing');
  });
});

describe('repères', () => {
  const CANON = part('canon', [
    paragraph(piece('!Lorem\nv. Te lorem ipsum.')),
    paragraph(piece('!Commemoratio pro vivis\nv. Meménto, Dómine, lorem.')),
    paragraph(proper('!Ipsum\nv. Communicántes, lorem.', { token: '&communicantes', parentheses: 'rubric' })),
    paragraph(piece('(Dolor)\nv. Hanc ígitur lorem.')),
    paragraph(piece('v. Qui prídie lorem.')),
    paragraph(piece('!Sit\n_\n!!!LOREM')),
    paragraph(piece('v. Unde et mémores lorem.')),
  ]);

  test('chaque repère mène à la rubrique qui annonce sa prière', () => {
    const page = build([CANON]);
    expect(
      page.marks.map(({ title, titleLanguage, parentId, id }) => [title, titleLanguage, parentId, id]),
    ).toEqual([
      ['Canon', 'fr', null, 'canon'],
      ['Memento des vivants', 'fr', 'canon', 'canon-3'],
      // « propre » se lit d'abord.
      ['Communicantes', 'la', 'canon', 'canon-6-nature'],
      ['Hanc igitur', 'la', 'canon', 'canon-9-nature'],
      ['Consécration', 'fr', 'canon', 'canon-12'],
      ['Unde et memores', 'la', 'canon', 'canon-18'],
    ]);
  });

  test('rubriques masquées, il mène à ce qui en reste', () => {
    const page = build([CANON], {}, { showRubrics: false });
    const place = findMarkBlocks(page.marks, page.blocks);
    expect(place.every((index) => index >= 0)).toBe(true);
    expect(page.marks.find(({ title }) => title === 'Hanc igitur')?.id).toBe('canon-10-nature');
  });

  test('les titres du texte sont des repères ; la communion des fidèles aussi', () => {
    const collect = part('collect', [paragraph(proper('Lorem.\n_\n!!Ipsum\nDolor.\n_\n!!Sit\nAmet.'))]);
    const communion = part('communion-preparation', [
      paragraph(piece('v. Agnus Dei, lorem.')),
      paragraph(omission('communion-of-the-faithful', 'linked-text')),
      paragraph(piece('!Lorem\nv. Quod ore súmpsimus lorem.')),
    ]);
    expect(build([collect, communion]).marks.map(({ title, id }) => [title, id])).toEqual([
      ['Collecte', 'collect'],
      ['Ipsum', 'collect-2'],
      ['Sit', 'collect-5'],
      ['Préparation à la communion', 'communion-preparation'],
      ['Agnus Dei', 'communion-preparation-0'],
      ['Communion des fidèles', 'communion-preparation-omission-communion-of-the-faithful'],
      ['Ablutions', 'communion-preparation-2'],
    ]);
  });
});

test('les identifiants sont uniques, et ceux qui restent sans rubriques sont les mêmes', () => {
  const parts = [KYRIE, omittedPart('gloria'), COLLECT];
  const all = ids(build(parts).blocks);
  expect(new Set(all).size).toBe(all.length);
  const without = ids(build(parts, {}, { showRubrics: false }).blocks);
  expect(without.length).toBeLessThan(all.length);
  expect(without.filter((id) => !all.includes(id))).toEqual([]);
});
