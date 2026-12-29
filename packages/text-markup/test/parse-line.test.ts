// Une ligne, une nature : les vingt règles, dans l'ordre où elles se lisent. Fragments de quelques mots.
import { describe, expect, test } from 'vitest';
import { textOf, type BlockKind, type MarkupContext } from '../src/index.ts';
import { describePieces, describeShown, OFFICE, ORDO, parse, parseOne, PROPER } from './support.ts';

type Case = readonly [source: string, kind: BlockKind, shown: string];

/** Une ligne ailleurs qu'en tête, où « # » et le titre de préface changent de sens. */
const parseSecondLine = (source: string, context: MarkupContext) => parse(`\n${source}`, context)[1]!;

describe('natures d’une ligne', () => {
  const CASES: readonly Case[] = [
    ['', 'none', ''],
    ['wait16', 'none', ''],
    ['_', 'separator', ''],
    ['_ `', 'separator', ''],
    ['`_', 'separator', ''],
    ['_\t', 'separator', ''],
    ['⟦manquant Sancti/05-10:Secreta⟧', 'missing', ''],
    ['!x!!Rubrica', 'omittedRubric', 'Rubrica'],
    ['!x!Titulus', 'omittedTitle', 'Titulus'],
    ['!!Sequentia', 'heading', 'Sequentia'],
    ['!1', 'choir', '1'],
    ['!1 et 2', 'choir', '1 et 2'],
    ['!1 Hymnus', 'choir', '1 Hymnus'],
    ['!Isa 9:6', 'reference', 'Isa 9:6'],
    ['!Tractus', 'label', 'Tractus'],
    ['!Lectio Isaiæ', 'label', 'Lectio Isaiæ'],
    ['! Canticum', 'label', 'Canticum'],
    ['!Flectamus genua', 'rubric', 'Flectamus genua'],
    ['(Canticum David * 1 Par. 29:10-13)', 'psalmTitle', 'Canticum David * 1 Par. 29:10-13'],
    ['R.br. Benedícam', 'shortResponse', 'Benedícam'],
    ['R. Amen.', 'response', 'Amen.'],
    ['V. Notum fecit', 'versicle', 'Notum fecit'],
    ['Ant. Lumen', 'antiphon', 'Lumen'],
    ['Ps. Miserére', 'psalmIncipit', 'Miserére'],
    ['Benedictio. Evangélica', 'blessing', 'Evangélica'],
    ['Absolutio. Exáudi', 'absolution', 'Exáudi'],
    ['21:2 Deus meus', 'verse', '21:2Deus meus'],
    ['(21:2) Deus meus', 'verse', '21:2Deus meus'],
    ['3 Dóminus', 'verse', '3Dóminus'],
    ['{ Anima Christi }', 'text', 'Anima Christi '],
    ['Deus, qui salútis', 'text', 'Deus, qui salútis'],
  ];
  test.each(CASES)('« %s » : %s', (source, kind, shown) => {
    const block = parseSecondLine(source, PROPER);
    expect([block.kind, textOf(block)]).toEqual([kind, shown]);
  });

  test.each(['S', 'M', 'D', 'O', 'C', 'P', 'A'])('« %s. » en tête : qui parle', (role) => {
    expect(parseOne(`${role}. Amen.`)).toMatchObject({ kind: 'dialogue', role });
  });

  test('« v. » lettrine, « r. » première lettre ; le préfixe n’est pas montré', () => {
    expect(parseOne('v. Puer natus')).toMatchObject({ kind: 'text', opening: 'initial' });
    expect(parseOne('r. Christus heri')).toMatchObject({ kind: 'text', opening: 'firstLetter' });
    expect(textOf(parseOne('v. Puer natus'))).toBe('Puer natus');
    expect(parseOne('Puer natus')).not.toHaveProperty('opening');
  });

  test('espaces de bord et « _ » final : marques, jamais du texte', () => {
    expect(describePieces(parseOne('  Allelúia. \t_\t'))).toEqual([
      'mark:space',
      'text:Allelúia.',
      'mark:space',
    ]);
  });

  test('« {:…:} » en tête : chant ôté', () => {
    expect(describePieces(parseOne('{:H-Hymnus:}v. Te lucis', OFFICE))).toEqual([
      'mark:chant',
      'mark:prefix',
      'text:Te lucis',
    ]);
  });
});

describe('jetons', () => {
  test.each([
    ['$Per Dominum', { sigil: '$', name: 'Per Dominum', args: null }],
    ['$Per Dominum.', { sigil: '$', name: 'Per Dominum', args: null }],
    ['$Nomen. sectionis', { sigil: '$', name: 'Nomen sectionis', args: null }],
    ['&Gloria', { sigil: '&', name: 'Gloria', args: null }],
    ['&psalm(94, 1)', { sigil: '&', name: 'psalm', args: '94, 1' }],
    ['#Gloria', { sigil: '#', name: 'Gloria', args: null }],
    ['@Ordo/Prefationes:Communis', { sigil: '@', name: 'Ordo/Prefationes:Communis', args: null }],
  ] as const)('« %s »', (source, token) => {
    const block = parseSecondLine(source, PROPER);
    expect(block).toMatchObject({ kind: 'token', token });
    expect(textOf(block)).toBe('');
  });

  test('« # » en première ligne est un titre, « &Alpha; » une lettre', () => {
    expect(parseOne('##CUM SACERDOS', ORDO).kind).toBe('heading');
    expect(parseOne('&Alpha; et &Omega;')).toMatchObject({ kind: 'text' });
  });
});

describe('ce que le contexte change', () => {
  test('« !!! » : consécration à la messe, titre omis à l’office', () => {
    expect(parseOne('!!!HOC EST ENIM', ORDO).kind).toBe('consecration');
    expect(parseOne('!!!Titulus', OFFICE).kind).toBe('omittedTitle');
  });

  test('conditions de l’Ordo : le code en `role`, le reste de la ligne gardé', () => {
    const cases = [
      ['!*D', '*D', ''],
      ['!*SnD ', '*SnD', ''],
      ['!*&Introibo ', '*&Introibo', ''],
      ['!&AgnusHook', '&AgnusHook', ''],
      ['!*D Requiéscant', '*D', 'Requiéscant'],
    ] as const;
    for (const [source, role, shown] of cases) {
      const block = parseOne(source, ORDO);
      expect([block.kind, block.role, textOf(block)]).toEqual(['ordoCondition', role, shown]);
    }
    expect(parseOne('!*D', OFFICE).kind).toBe('rubric');
  });

  test('première ligne « ! » d’une préface : son titre ; ailleurs, une rubrique', () => {
    const preface = { ...ORDO, section: 'Prefatio' };
    const [title, rubric] = parse('!de Nativitate Domini\n!Junctis manibus', preface);
    expect([title!.kind, rubric!.kind]).toEqual(['prefaceTitle', 'rubric']);
    expect(parseOne('!de Nativitate Domini', PROPER).kind).toBe('rubric');
  });

  test('mémoire : dans une oraison seulement', () => {
    const source = '!Commemoratio S. Telesphori';
    for (const section of ['Oratio', 'Secreta', 'Postcommunio'])
      expect(parseOne(source, { ...PROPER, section }).kind).toBe('commemoration');
    expect(parseOne(source, { ...PROPER, section: 'Lectio' }).kind).toBe('rubric');
  });

  test('ouvrage d’où vient une leçon de Matines : une référence, à l’office seulement', () => {
    const source = '!Homilia 8 in Evangelia';
    for (const section of ['Lectio', 'Lectio7', 'Lectio 7']) {
      expect(parseOne(source, { ...OFFICE, section })).toMatchObject({ kind: 'reference' });
      expect(parseOne(source, { ...PROPER, section }).kind).toBe('rubric');
    }
    expect(parseOne(source, OFFICE).kind).toBe('rubric');
  });

  test('ligne entière entre parenthèses : dite dans un propre, rubrique dans l’Ordo', () => {
    expect(describeShown(parseOne('(Jungit manus.)', PROPER))).toEqual(['text:(Jungit manus.)']);
    const rubric = parseOne('(Jungit manus.)', ORDO);
    expect([rubric.kind, ...describePieces(rubric)]).toEqual([
      'rubric',
      'mark:delimiter',
      'rubric:Jungit manus.',
      'mark:delimiter',
    ]);
    expect(parseOne('/:Flexis genibus:/', OFFICE).kind).toBe('rubric');
  });
});
