// Le même signe, deux sens : cas réels de la base (domaine, fichier, section dans chaque titre).
import { describe, expect, test } from 'vitest';
import { textOf } from '../src/index.ts';
import { describePieces, describeShown, OFFICE, ORDO, parse, parseOne } from './support.ts';

describe('parenthèses', () => {
  test('dite dans un Évangile (Quad4-3) : texte, jamais une rubrique', () => {
    expect(describeShown(parseOne('Síloë (quod interpretátur Missus). Abiit'))).toEqual([
      'text:Síloë (quod interpretátur Missus). Abiit',
    ]);
  });

  test('forme dite d’une oraison (24 mars, 7 juillet, 31 mai)', () => {
    for (const word of ['commemoratiónem', 'commemoratióne', 'memória'])
      expect(textOf(parseOne(`hanc (${word}) ágimus`))).toBe(`hanc (${word}) ágimus`);
  });

  test('« <<…>> » du moteur : rubrique au milieu d’un propre', () => {
    expect(describePieces(parseOne('adorémus <<hic genuflectitur>> eum'))).toEqual([
      'text:adorémus ',
      'mark:delimiter',
      'rubric:hic genuflectitur',
      'mark:delimiter',
      'text: eum',
    ]);
  });

  test('variante à dire (Te igitur, Rameaux) : à part, signes gardés', () => {
    expect(describeShown(parseOne('fratrum (vel meis) orátio', ORDO))).toEqual([
      'text:fratrum ',
      'alternative:(vel meis)',
      'text: orátio',
    ]);
    expect(describeShown(parseOne('(seu olivárum aut aliarum arborum)', ORDO))[0]).toMatch(/^alternative:/);
  });

  test('numéro de verset du psaume 21 et du psaume 150', () => {
    expect(describeShown(parseOne('(21:2) Deus meus', ORDO))).toEqual(['verseNumber:21:2', 'text:Deus meus']);
    expect(describeShown(parseOne('Laudáte (150:1) Dóminum', ORDO))).toContain('verseNumber:150:1');
  });

  test('alléluia du temps pascal (Ordo/Post)', () => {
    expect(describeShown(parseOne('Dómino. (T. P. Allelúja.)', ORDO))).toEqual([
      'text:Dómino. ',
      'paschal:(T. P. Allelúja.)',
    ]);
  });

  test('sur deux lignes « ! » (Quad6-6r) : deux rubriques, signes gardés', () => {
    const blocks = parse('!(Instructio, tit. II,\n!n. 17), et in Baptismate', ORDO);
    expect(blocks.map((block) => [block.kind, textOf(block)])).toEqual([
      ['rubric', '(Instructio, tit. II,'],
      ['rubric', 'n. 17), et in Baptismate'],
    ]);
  });

  test('emboîtées dans une rubrique (Quad6-0r) : texte gardé tel quel', () => {
    expect(describeShown(parseOne('!ramos palmárum ((olivarum)) benedicit', ORDO))).toEqual([
      'rubric:ramos palmárum ((olivarum)) benedicit',
    ]);
  });

  test('emboîtées dans un texte : la parenthèse va jusqu’à la sienne', () => {
    expect(describeShown(parseOne('palmárum ((olivarum)) benedicit', ORDO))).toEqual([
      'text:palmárum ',
      'rubric:(olivarum)',
      'text: benedicit',
    ]);
  });

  test('jamais refermée : du texte', () => {
    expect(describeShown(parseOne('Deus (qui', ORDO))).toEqual(['text:Deus (qui']);
  });
});

describe('noms', () => {
  test('« N.p », « N.b », « N. »', () => {
    expect(describeShown(parseOne('Papa nostro N.p et Antístite nostro N.b et', ORDO))).toEqual([
      'text:Papa nostro ',
      'name:pope',
      'text: et Antístite nostro ',
      'name:bishop',
      'text: et',
    ]);
    expect(describeShown(parseOne('Papa nostro N., ut Deus'))).toContain('name:unspecified');
  });

  test('« <<N.>> » (mémoire du 7 octobre) : un nom, pas une rubrique', () => {
    expect(describeShown(parseOne('beáti <<N.>> Confessóris'))).toEqual([
      'text:beáti ',
      'name:unspecified',
      'text: Confessóris',
    ]);
  });

  test('« D.N. » (préface du Christ-Roi) : pas un nom', () => {
    expect(parseOne('!de D.N. Jesu Christi Regis', ORDO).pieces).toHaveLength(2);
    expect(describeShown(parseOne('In festo D.N. Jesu'))).toEqual(['text:In festo D.N. Jesu']);
  });
});

describe('« S. », « C. », « J. »', () => {
  const PASSION = 'Dixit illis: J. Sedéte hic. C. Et assúmpto Petro: S. Numquid ego sum?';

  test('dans une Passion : les trois voix', () => {
    expect(describeShown(parseOne(PASSION)).filter((piece) => piece.startsWith('speaker'))).toEqual([
      'speaker:christ',
      'speaker:chronicler',
      'speaker:others',
    ]);
  });

  test('dans une Passion, un signe collé au mot (mercredi saint)', () => {
    const glued = PASSION.replace('J. Sedéte', 'J.Sedéte');
    expect(
      describeShown(parseOne(`${PASSION} ${glued}`)).filter((piece) => piece === 'speaker:christ'),
    ).toHaveLength(2);
    expect(
      describeShown(parseOne(`${PASSION} J.N.R.J.`)).filter((piece) => piece === 'speaker:christ'),
    ).toHaveLength(1);
  });

  test('« C. » en tête d’une ligne de Passion : le chroniqueur ; « S. » en tête : le prêtre', () => {
    const blocks = parse(`${PASSION}\nC. Et progréssus\nS. Glória`);
    expect(blocks[1]).toMatchObject({ kind: 'text' });
    expect(describeShown(blocks[1]!)[0]).toBe('speaker:chronicler');
    expect(blocks[2]).toMatchObject({ kind: 'dialogue', role: 'S' });
  });

  test('ailleurs, « S. » dans la ligne reste « Sancti »', () => {
    expect(describeShown(parseOne('In festo S. Petri. C. Allelúia'))).toEqual([
      'text:In festo S. Petri. C. Allelúia',
    ]);
  });

  test('« R. » au milieu d’un verset de litanies : ℟ ; ailleurs : du texte', () => {
    expect(describeShown(parseOne('V. Sancta María. R. Ora pro nobis.'))).toEqual([
      'text:Sancta María. ',
      'sign:response',
      'text:Ora pro nobis.',
    ]);
    for (const prefix of ['', 'S. '])
      expect(describeShown(parseOne(`${prefix}Sancta María. R. Ora`))).toEqual(['text:Sancta María. R. Ora']);
  });
});

describe('signes et entités', () => {
  test('croix dans un mot : une pièce, espaces gardées', () => {
    expect(describeShown(parseOne('bene + díctam, adscríp + tam'))).toEqual([
      'text:bene ',
      'cross:single',
      'text: díctam, adscríp ',
      'cross:single',
      'text: tam',
    ]);
  });

  test('trois croix ; collée à une lettre, « + » reste visible', () => {
    expect(describeShown(parseOne('Sequéntia ++ sancti'))).toContain('cross:triple');
    expect(describeShown(parseOne('nos +++ Deus', OFFICE))).toContain('cross:thumb');
    expect(describeShown(parseOne('a+b'))).toEqual(['text:a+b']);
  });

  test('« * » en tête (offertoire des défunts) : l’astérisque et le texte', () => {
    expect(describeShown(parseOne('* Quam olim Abrahæ'))).toEqual(['asterisk:*', 'text: Quam olim Abrahæ']);
  });

  test('entités décodées, « wait10 » et accent grave ôtés', () => {
    expect(textOf(parseOne('qu&#509;sumus'))).toBe('quǽsumus');
    expect(textOf(parseOne('&Alpha; et &Omega;'))).toBe('Α et Ω');
    expect(textOf(parseOne('In spíritu wait10 humilitátis`'))).toBe('In spíritu humilitátis');
    // Memento des défunts : rien avant la marque, l'espace qui la suit reste.
    expect(textOf(parseOne('in somno pacis.wait10 (Jungit manus)', ORDO))).toBe(
      'in somno pacis. Jungit manus',
    );
  });

  test('office : « § » en « † », médiante « ‡ », voyelle muette, renvoi de psaume, lien', () => {
    expect(describeShown(parseOne('meum § in ‡ te', OFFICE))).toEqual([
      'text:meum ',
      'flexa:†',
      'text: in ',
      'mediant:‡',
      'text: te',
    ]);
    expect(describeShown(parseOne('sæcul[um] ætérn[æ]', OFFICE))).toContain('muteVowel:um');
    expect(textOf(parseOne('Dixit Dóminus;;109', OFFICE))).toBe('Dixit Dóminus');
    expect(textOf(parseOne('%Officium defunctorum%', ORDO))).toBe('Officium defunctorum');
  });

  test('une entité inconnue et une coquille restent telles quelles', () => {
    expect(textOf(parseOne('a &Zeta; b'))).toBe('a &Zeta; b');
    expect(textOf(parseOne('Orémus.subjungit'))).toBe('Orémus.subjungit');
  });
});
