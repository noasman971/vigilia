// Mémoires prises dans l'oracle des heures, et lecture de l'oraison par la table du moteur (lot L11), sans la base :
// côté et origine de chaque mémoire, refus d'une mémoire sans jour connu, ce qui ne se dit pas. Textes de remplissage.
import { describe, expect, test } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { createOracleHourContext } from '../../src/liturgy/hours-oracle-office.ts';
import { readOrationContent } from '../../src/liturgy/orations-reading.ts';
import { createHour, createHourContent, createHourState } from './hours-fixtures.ts';

const createTexts = (file: string, sections: Readonly<Record<string, string>>) =>
  Object.entries(sections).map(([section, text]) => ({ domain: 'horas', file, section, text }) as const);

const MEMORY = {
  Rank: 'S. Ficti;;Simplex;;1.1',
  Rule: 'Oratio Dominica;',
  'Ant 1': 'Antiphona prima.',
  'Ant 2': 'Antiphona Laudum.',
  'Ant 3': 'Antiphona tertia.',
  'Versum 1': 'V. Versus.\nR. Responsum.',
  Oratio: 'Memoria.\n$Per Dominum',
};
const TEXTS = [
  ...createTexts('Sancti/02-03', { Oratio: 'Collecta.\n$Qui vivis' }),
  ...['Sancti/02-03r', 'Sancti/02-04r', 'Tempora/Quadp1-2', 'Tempora/Quadp1-3Feria', 'Tempora/Nat03'].flatMap(
    (file) => createTexts(file, MEMORY),
  ),
  ...createTexts('Psalterium/Common/Translate', { Oremus: 'Precemur.', Commemoratio: 'Memoria ficta' }),
  ...createTexts('Psalterium/Special/Preces', { Litania: '#Titulus\nInvocatio.\n\nVersus.' }),
];
const BASE = { data: createMemoryCalendarData({ texts: TEXTS }), texts: createMemoryTextLookup(TEXTS) };

/** Mardi 3 février 2026, à l'heure dite, avec des mémoires de cette origine. */
const createSaidHour = (
  hour: OracleHour['hour'],
  sources: readonly string[],
  state: Partial<OracleHour['state']> = {},
): OracleHour =>
  createHour({
    hour,
    state: createHourState({ winner: 'Sancti/02-03.txt', dayOfWeek: 2, commune: null, ...state }),
    commemorations: sources.map((source, index) => ({ key: String(8000 + index), source, text: null })),
    content: createHourContent(),
  });

const listMemories = (oracle: OracleHour) => {
  const { office } = createOracleHourContext(oracle, BASE);
  if (office.kind !== 'day') throw new Error('Office du jour attendu.');
  return office.commemorations.map(({ file, origin, side, key }) => [file, origin, side, key]);
};

describe('mémoires de l’oracle', () => {
  test('à Laudes : le côté 2 ; la sorte vient de l’origine', () => {
    const sources = [
      'getcommemoratio:Sancti/02-03r.txt',
      'embedded:(winner)',
      'embedded:Tempora/Quadp1-2.txt',
      'vigilia:Sancti/02-03r.txt',
    ];
    expect(listMemories(createSaidHour('Laudes', sources))).toEqual([
      ['Sancti/02-03r', 'day', 2, '8000'],
      ['Sancti/02-03', 'embedded', 2, '8001'],
      ['Tempora/Quadp1-2', 'embedded', 2, '8002'],
      ['Sancti/02-03r', 'vigil', 2, '8003'],
    ]);
  });

  test('à Vêpres : le jour du fichier, ou le côté de l’office concurrent', () => {
    const list = (file: string, state?: Partial<OracleHour['state']>) =>
      listMemories(createSaidHour('Vespera', [`getcommemoratio:${file}.txt`], state))[0]?.slice(0, 3);
    expect(list('Sancti/02-03r')).toEqual(['Sancti/02-03r', 'day', 3]);
    expect(list('Sancti/02-04r')).toEqual(['Sancti/02-04r', 'next-day', 1]);
    expect(list('Tempora/Quadp1-2')).toEqual(['Tempora/Quadp1-2', 'day', 3]);
    expect(list('Tempora/Quadp1-3Feria')).toEqual(['Tempora/Quadp1-3Feria', 'next-day', 1]);
    expect(list('Tempora/Nat03')).toEqual(['Tempora/Nat03', 'day', 3]);
    for (const concurrentSide of [1, 3] as const) {
      const state = { concurrent: 'Sancti/02-04r.txt', concurrentSide };
      expect(list('Sancti/02-04r', state)).toEqual(['Sancti/02-04r', 'concurrent', concurrentSide]);
    }
  });

  test('la [Rule] de chaque mémoire vient de la base', () => {
    const { office } = createOracleHourContext(
      createSaidHour('Laudes', ['getcommemoratio:Sancti/02-03r.txt']),
      BASE,
    );
    const [memory] = office.kind === 'day' ? office.commemorations : [];
    expect(JSON.stringify(memory?.ruleLines)).toContain('Oratio Dominica');
  });

  test('mémoire d’un autre jour, ou d’origine inconnue : une erreur, rien de supposé', () => {
    const read = (source: string) => () => listMemories(createSaidHour('Vespera', [source]));
    expect(read('getcommemoratio:Sancti/02-07.txt')).toThrow(/^Mémoire sans jour connu : Sancti\/02-07/u);
    expect(read('getcommemoratio:Tempora/Quadp1.txt')).toThrow(/^Mémoire sans jour connu/u);
    expect(read('ignota:Sancti/02-03r.txt')).toThrow(/^Origine de mémoire inconnue/u);
  });
});

describe('oraison lue par la table du moteur', () => {
  const PLAIN = { isSpecial: false, hasPreces: false, hasLitany: false };
  const read = (oracle: OracleHour, circumstances: Partial<typeof PLAIN> = {}) =>
    readOrationContent(createOracleHourContext(oracle, BASE), { ...PLAIN, ...circumstances });
  const NOTHING = { collect: null, commemorationTexts: null, commonConclusion: null, litany: null };

  test('Laudes : oraison, mémoires sans leur séparateur, conclusion à part, litanies ce jour-là', () => {
    const oracle = createSaidHour('Laudes', ['getcommemoratio:Sancti/02-03r.txt']);
    const { collect, commemorationTexts, commonConclusion, litany } = read(oracle, { hasLitany: true });
    expect(collect).toMatch(/^&Dominus_vobiscum\nv\. Precemur\.\nv\. Collecta\.\n\$Qui vivis/u);
    expect(commemorationTexts).toHaveLength(1);
    expect(commemorationTexts?.[0]).toMatch(/^!Memoria ficta S\. Ficti\nAnt\. Antiphona Laudum\./u);
    expect(commonConclusion?.trim()).toBe('$Per Dominum');
    expect(litany).toMatch(/^Invocatio\.\nVersus\.\s*$/u);
  });

  test('sans mémoire : une liste vide, et aucune conclusion', () => {
    expect(read(createSaidHour('Laudes', []))).toMatchObject({
      commemorationTexts: [],
      commonConclusion: null,
      litany: null,
    });
  });

  test('un texte absent s’écrit : il ne passe pas pour une partie qui ne se dit pas', () => {
    const { collect } = read(createSaidHour('Tertia', [], { winner: 'Sancti/02-05.txt' }));
    expect(collect).toContain('<absence : Sancti/02-05 [Oratio]>');
  });

  test('ni heure écrite en entier, ni oraison du gabarit ; Prime, si la règle limite l’oraison', () => {
    expect(read(createSaidHour('Laudes', []), { isSpecial: true })).toEqual(NOTHING);
    expect(read(createSaidHour('Prima', []))).toEqual(NOTHING);
    expect(read(createSaidHour('Completorium', []))).toEqual(NOTHING);
    const rule = ['Limit Benedictiones Oratio'];
    expect(read(createSaidHour('Prima', [], { rule })).collect).toMatch(/^v\. Collecta\./u);
  });
});
