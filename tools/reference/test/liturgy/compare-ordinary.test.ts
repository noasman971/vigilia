// Ordinaire : formes comparées, texte entier refait depuis l'oracle, et comparaison. Textes de
// remplissage ; les noms d'appels sont ceux de Divinum Officium.
import { describe, expect, it } from 'vitest';
import {
  compareOrdinaryValues,
  expandReferenceOrdinary,
  normalizeOrdinaryCalls,
  normalizeOrdinaryScript,
  normalizeOrdinaryText,
  readCallToken,
  toComparableOrdinary,
} from '../../src/liturgy/compare-ordinary.ts';
import type { OrdinaryMassTexts } from '../../src/liturgy/ordinary-output.ts';
import { createProperLine } from './oracle-fixtures.ts';

const PRAYERS = new Map([['$Per Dominum', 'Prex prima.']]);

function createMass(script: string, calls: Record<string, string> = {}): OrdinaryMassTexts {
  return {
    date: '2030-01-01',
    massNumber: 1,
    script,
    calls: new Map(Object.entries(calls)),
    finalText: null,
  };
}

describe('readCallToken', () => {
  it('lit un appel comme resolve_refs : points, « ~ » de fin et espaces ôtés', () => {
    expect(readCallToken('&Gloria')).toBe('&Gloria');
    expect(readCallToken(' $Per Dominum. ')).toBe('$Per Dominum');
    expect(readCallToken('&communicantes~')).toBe('&communicantes');
  });

  it('une ligne de texte n’est pas un appel, même avec « & » au milieu', () => {
    expect(readCallToken('Textus &Gloria')).toBeNull();
    expect(readCallToken('')).toBeNull();
    expect(readCallToken('!&Gloria')).toBeNull();
  });
});

describe('formes comparées', () => {
  it('script : lignes gardées une à une, sans lignes vides ni espaces de fin', () => {
    expect(normalizeOrdinaryScript('# Titulus  \n\n Textus.\n\n\n&collect\n')).toBe(
      '# Titulus\n Textus.\n&collect',
    );
  });

  it('script : « <<…>> » de specials ramené à l’Ordo, appel ramené à son jeton', () => {
    expect(
      normalizeOrdinaryScript('Pro <<N.>> textus.\n<<Tunc <<N.>> dicit>> alter.\n$Oratio ficta.\n'),
    ).toBe('Pro N. textus.\n(Tunc N. dicit) alter.\n$Oratio ficta');
    expect(normalizeOrdinaryScript('Pro N.p textus.')).toBe('Pro N.p textus.');
  });

  it('texte : blancs réduits à un, <<…>> en parenthèses ; « _ », « ~ » de fin et lien ôtés', () => {
    const link = '<A HREF="missa.pl?x=1" onclick="f()">Communio</A>';
    expect(normalizeOrdinaryText(`!Rubrica <<ficta>>\n_\nv. Textus~\n  alter (tertius).\n${link}\n`)).toBe(
      '!Rubrica (ficta) v. Textus alter (tertius).',
    );
    // « ~ » au milieu d'une ligne reste : seule la marque de continuation est ôtée.
    expect(normalizeOrdinaryText('a~b')).toBe('a~b');
    // Le blanc qui suit la marque d'un titre ne compte pas (« !! Gloria », « !!Secreta »).
    expect(normalizeOrdinaryText('Textus.\n!! Titulus\n# Alter')).toBe('Textus. !!Titulus #Alter');
  });

  it('texte : un blanc perdu entre deux mots, une parenthèse ôtée ou déplacée se voient', () => {
    const text = normalizeOrdinaryText('v. Textus primus (alter) tertius.');
    for (const damaged of [
      'v. Textusprimus (alter) tertius.',
      'v. Textus primus alter tertius.',
      'v. Textus (primus alter) tertius.',
    ])
      expect(normalizeOrdinaryText(damaged), damaged).not.toBe(text);
  });

  it('texte : « N.p » et « N.b » valent « N. », et rien d’autre n’est ôté après « N. »', () => {
    expect(normalizeOrdinaryText('pro N.p et N.b et N.')).toBe('pro N. et N. et N.');
    expect(normalizeOrdinaryText('pro <<N.>>p et <<N.>>b')).toBe('pro N. et N.');
    expect(normalizeOrdinaryText('N. ponitur, N. bis')).toBe('N. ponitur, N. bis');
  });

  it('appels : ceux du script, triés, sans les dix propres ni ceux que le script ne porte pas', () => {
    const calls = new Map([
      ['&Gloria', 'Glo ria.'],
      ['$Pater noster', 'Pater.'],
      ['&evangelium', 'Evangelium.'],
      ['&DominusVobiscum', 'Dominus.'],
    ]);
    expect(normalizeOrdinaryCalls('&Gloria\n&evangelium\nTextus.\n$Pater noster\n&Gloria', calls)).toBe(
      '$Pater noster Pater.\n&Gloria Glo ria.',
    );
  });

  it('appel du script sans valeur : erreur, jamais un vide', () => {
    expect(() => normalizeOrdinaryCalls('&ficta', new Map())).toThrow(/« &ficta » sans valeur/u);
  });
});

describe('expandReferenceOrdinary', () => {
  it('développe appels, propres et prières, jusque dans leurs valeurs', () => {
    const mass = createMass('Incipit.\n&introitus\n&Ultimaev', {
      '&Gloria': 'Gloria.',
      '&Ultimaev': 'Finis.\n$Per Dominum',
    });
    const propers = [createProperLine('2030-01-01', { text: 'Introitus.\n&Gloria' })];
    expect(expandReferenceOrdinary(mass, PRAYERS, propers)).toBe(
      'Incipit.\nIntroitus.\nGloria.\nFinis.\nPrex prima.',
    );
  });

  it('un propre évalué avec la messe l’emporte sur la sortie des propres (rubriques du Mandatum)', () => {
    const mass = createMass('&evangelium', { '&evangelium': '!Rubrica\nEvangelium.' });
    const propers = [createProperLine('2030-01-01', { section: 'Evangelium', text: 'Evangelium.' })];
    expect(expandReferenceOrdinary(mass, PRAYERS, propers)).toBe('!Rubrica\nEvangelium.');
  });

  it('propre sans texte : vide ; propre absent ou prière inconnue : erreur', () => {
    const silent = [createProperLine('2030-01-01', { text: null })];
    expect(expandReferenceOrdinary(createMass('&introitus'), PRAYERS, silent)).toBe('');
    expect(() => expandReferenceOrdinary(createMass('&introitus'), PRAYERS, [])).toThrow(/&introitus/u);
    expect(() => expandReferenceOrdinary(createMass('$Ignota'), PRAYERS, [])).toThrow(/\$Ignota/u);
  });

  it('un appel qui se cite lui-même est refusé', () => {
    const mass = createMass('&ficta', { '&ficta': '&ficta' });
    expect(() => expandReferenceOrdinary(mass, PRAYERS, [])).toThrow(/emboîtés/u);
  });
});

describe('compareOrdinaryValues', () => {
  it('égaux : identiques ; un morceau déplacé, perdu ou répété : différents', () => {
    const texts = (script: string) =>
      toComparableOrdinary(createMass(script, { '&Gloria': 'Gloria.' }), PRAYERS, []);
    const reference = texts('Primus.\n&Gloria\nSecundus.');
    expect(compareOrdinaryValues(reference.text, texts('Primus.\n&Gloria\nSecundus.').text).status).toBe(
      'identical',
    );
    for (const script of [
      'Primus.\nSecundus.\n&Gloria',
      'Primus.\nSecundus.',
      'Primus.\n&Gloria\n&Gloria\nSecundus.',
    ]) {
      expect(compareOrdinaryValues(reference.text, texts(script).text).status, script).toBe('different');
    }
  });

  it('d’un écart, ne garde que l’empreinte et l’extrait autour de la première différence', () => {
    const start = 'a'.repeat(5000);
    const end = 'z'.repeat(5000);
    const outcome = compareOrdinaryValues(`${start}DO${end}`, `${start}VIGILIA${end}`);
    expect(outcome.status).toBe('different');
    expect(outcome.referenceValue).toMatch(/^[0-9a-f]{16} …a{60}DOz{118}…$/u);
    expect(outcome.vigiliaValue).toMatch(/^[0-9a-f]{16} …a{60}VIGILIAz{113}…$/u);
    // Un changement loin de l'extrait change quand même la valeur gardée (classement périmé).
    const other = compareOrdinaryValues(`${start}DO${end}`, `${start}VIGILIA${end}y`);
    expect(other.vigiliaValue).not.toBe(outcome.vigiliaValue);
  });

  it('messe d’un seul côté : différente, null gardé', () => {
    expect(compareOrdinaryValues(null, 'Textus.')).toMatchObject({
      status: 'different',
      referenceValue: null,
    });
  });
});
