import { describe, expect, test } from 'vitest';
import { isCrossedWord, spokenTextOf } from '../src/index.ts';
import { OFFICE, ORDO, parseOne, PROPER } from './support.ts';

const say = (source: string, context = PROPER) => spokenTextOf(parseOne(source, context));

describe('qui parle', () => {
  test.each([
    ['V. Dóminus vobíscum.', 'Verset : Dóminus vobíscum.'],
    ['R. Et cum spíritu tuo.', 'Répons : Et cum spíritu tuo.'],
    ['R.br. Benedícam', 'Répons : Benedícam'],
    ['S. Dóminus vobíscum.', 'Prêtre : Dóminus vobíscum.'],
    ['M. Kýrie, eléison.', 'Servant : Kýrie, eléison.'],
    ['D. Jube, domne', 'Diacre : Jube, domne'],
    ['O. Crédimus.', 'Tous : Crédimus.'],
    ['Ant. Lumen', 'Antienne : Lumen'],
    ['V. Sancta María. R. Ora pro nobis.', 'Verset : Sancta María. Répons : Ora pro nobis.'],
  ])('« %s »', (source, spoken) => expect(say(source)).toBe(spoken));

  test('sans nom français dans l’étude : la lettre du livre, telle quelle', () => {
    expect(say('C. Allelúia.')).toBe('C. Allelúia.');
    expect(say('Ps. Miserére')).toBe('Ps. Miserére');
    expect(say('Benedictio. Evangélica', OFFICE)).toBe('Benedictio. Evangélica');
  });
});

describe('rubriques', () => {
  test('seule : un mot devant, et rien d’autre ne change', () => {
    expect(say('!Tenens manus expansas super Oblata, dicit:', ORDO)).toBe(
      'Rubrique : Tenens manus expansas super Oblata, dicit:',
    );
    expect(say('(Jungit manus.)', ORDO)).toBe('Rubrique : Jungit manus.');
    expect(say('!x!!Genuflectit', ORDO)).toBe('Rubrique : Genuflectit');
  });

  test('au milieu d’un texte : un mot à chaque bout', () => {
    const line =
      'Qui prídie quam paterétur, (Accipit Hostiam,) accépit panem, (Signat super Hostiam,) bene + díxit';
    expect(say(line, ORDO)).toBe(
      'Qui prídie quam paterétur, Rubrique : Accipit Hostiam. Texte : accépit panem, ' +
        'Rubrique : Signat super Hostiam. Texte : signe de croix benedíxit',
    );
  });

  test('en tête ou en fin de texte, et après qui parle', () => {
    expect(say('(Jungit manus.) Per Christum.', ORDO)).toBe('Rubrique : Jungit manus. Texte : Per Christum.');
    expect(say('audémus dícere: (Extendit manus.)', ORDO)).toBe('audémus dícere: Rubrique : Extendit manus.');
    expect(say('S. (Sacerdos secrete dicit :) Amen.', ORDO)).toBe(
      'Prêtre : Rubrique : Sacerdos secrete dicit. Texte : Amen.',
    );
  });

  test('des morceaux qui se suivent n’en font qu’une', () => {
    expect(say('Orémus. (Jungit manus,) (et inclinat caput.) Per Dóminum.', ORDO)).toBe(
      'Orémus. Rubrique : Jungit manus, et inclinat caput. Texte : Per Dóminum.',
    );
    expect(say('Dixit <<litteram &Alpha; incidit>>, ad Noë')).toBe(
      'Dixit Rubrique : litteram Α incidit. Texte : ad Noë',
    );
  });

  test('une variante au choix se prie ; une parenthèse seule n’annonce rien', () => {
    expect(say('de mánibus tuis (vel meis) ad laudem', ORDO)).toBe('de mánibus tuis (vel meis) ad laudem');
    expect(say('/:(:/Salvum fac/:):/.', OFFICE)).toBe('(Salvum fac).');
  });

  test('masquées : plus rien ne s’annonce', () => {
    const block = parseOne('Orémus. (Jungit manus.) Per Dóminum.', ORDO);
    const pieces = block.pieces.filter(({ kind }) => kind !== 'rubric');
    expect(spokenTextOf({ ...block, pieces })).toBe('Orémus. Per Dóminum.');
  });
});

describe('ce qui ne se dit pas', () => {
  test('astérisque, numéro de verset, lettrine, marques', () => {
    expect(say('(21:2) Deus meus, * réspice in me')).toBe('Deus meus, réspice in me');
    expect(say('v. Puer natus`')).toBe('Puer natus');
    expect(say('meum † in ‡ te', OFFICE)).toBe('meum in te');
    expect(say('_')).toBe('');
    expect(say('!*D', ORDO)).toBe('');
  });

  test('un texte absent se dit absent', () => {
    expect(say('⟦manquant Sancti/05-10:Secreta⟧')).toBe('Texte absent');
    expect(say('$Inconnu')).toBe('Texte absent');
  });
});

describe('noms', () => {
  const TE_IGITUR = parseOne('Papa nostro N.p et Antístite nostro N.b et', ORDO);

  test('ceux des réglages, sinon « N. »', () => {
    expect(spokenTextOf(TE_IGITUR, { pope: 'Leone' })).toBe('Papa nostro Leone et Antístite nostro N. et');
    expect(spokenTextOf(TE_IGITUR, { pope: '', bishop: '' })).toBe(
      'Papa nostro N. et Antístite nostro N. et',
    );
  });

  test('« N. » non précisé ne prend jamais le nom du pape', () => {
    expect(spokenTextOf(parseOne('beáti N. Confessóris'), { pope: 'Leone' })).toBe('beáti N. Confessóris');
  });
});

describe('croix', () => {
  test('entre deux mots : à sa place', () => {
    expect(say('Hóstiam + puram, Deum + vivum')).toBe(
      'Hóstiam signe de croix puram, Deum signe de croix vivum',
    );
    expect(say('et Fílii, + et Spíritus')).toBe('et Fílii, signe de croix et Spíritus');
    expect(say('Sequéntia ++ sancti')).toBe('Sequéntia signe de croix sancti');
  });

  test('dans un mot sûr : le mot entier, la croix dite avant lui', () => {
    expect(say('has bene + díctas, bene + díctam')).toBe(
      'has bene signe de croix díctas, signe de croix benedíctam',
    );
    expect(say('Cor + pus et San + guis')).toBe('signe de croix Corpus et signe de croix Sanguis');
    expect(say('sanctí + ficas, viví + ficas, bene + dícis')).toBe(
      'signe de croix sanctíficas, signe de croix vivíficas, signe de croix benedícis',
    );
  });

  test('« Bene » en majuscule se joint, deux mots ou une clé d’objet non', () => {
    expect(isCrossedWord('Bene', 'dic')).toBe(true);
    expect(isCrossedWord('hæc', 'dona')).toBe(false);
    expect(isCrossedWord('constructor', 'name')).toBe(false);
  });
});
