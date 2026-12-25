// Oraison, mémoires, conclusion et litanies lues par la table du moteur (lot L11), sans la base : forme de l'oracle, ce
// qui ne se dit pas, jour des litanies. L'office et ses mémoires sont ceux que le moteur choisit (lots L6 et L7). Puis les
// mémoires d'un office pris dans l'oracle : la liste du moteur, telle quelle. Textes de remplissage.
import { describe, expect, test } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { createOracleHourContext } from '../../src/liturgy/hours-oracle-office.ts';
import { readOrationContent } from '../../src/liturgy/orations-reading.ts';
import { createHourOpener } from '../../src/liturgy/whole-hours.ts';
import { createHour, createHourState } from './hours-fixtures.ts';

const createTexts = (file: string, sections: Readonly<Record<string, string>>) =>
  Object.entries(sections).map(([section, text]) => ({ domain: 'horas', file, section, text }) as const);

const feria = (file: string) =>
  createTexts(file, { Rank: 'Feria;;Feria;;1', Oratio: 'Feriæ.\n$Per Dominum' });
const feast = (file: string, sections: Readonly<Record<string, string>> = {}) =>
  createTexts(file, { Rank: 'S. Ficti;;Duplex;;3', Oratio: 'Collecta.\n$Qui vivis', ...sections });

// En 2026 : mardi 3, mercredi 4 et jeudi 5 février ; vendredi 24 et samedi 25 avril ; vendredi 4 décembre, une fête
// pendant l'Avent, qui fait mémoire de la férie.
const TEXTS = [
  ...['Epi4-2', 'Epi4-3', 'Epi4-4', 'Pasc2-5', 'Pasc2-6'].flatMap((name) => feria(`Tempora/${name}`)),
  ...feast('Sancti/02-03', { Rule: 'Limit Benedictiones Oratio' }),
  ...createTexts('Sancti/02-05', { Rank: 'S. Muti;;Duplex;;3' }),
  ...feast('Sancti/04-25'),
  ...feast('Sancti/12-04'),
  ...createTexts('Tempora/Adv1-5', {
    Rank: 'Feria sexta;;Feria major;;2.1',
    'Ant 2': 'Antiphona Laudum.',
    'Ant 3': 'Antiphona Vesperarum.',
    'Versum 2': 'V. Versus.\nR. Responsum.',
    Oratio: 'Memoria.\n$Per Dominum',
  }),
  ...createTexts('Psalterium/Common/Translate', { Oremus: 'Precemur.', Commemoratio: 'Memoria ficta' }),
  ...createTexts('Psalterium/Common/Prayers', { Dominus: 'V. I.\nR. II.\nV. III.\nR. IV.\n/:Nota ficta.:/' }),
  ...createTexts('Psalterium/Special/Preces', { Litania: '#Titulus\nInvocatio.\n\nVersus.' }),
];
const FEASTS = ['02-03', '02-05', '04-25', '12-04'];
const BASE = {
  data: createMemoryCalendarData({
    texts: TEXTS,
    fixedEntries: FEASTS.map((monthDay) => ({
      monthDay,
      position: 0,
      file: `Sancti/${monthDay}`,
      title: 'Titulus',
      rank: '3',
      sourceId: 'test',
    })),
  }),
  texts: createMemoryTextLookup(TEXTS),
};

const PLAIN = { isSpecial: false, hasPreces: false };
const NOTHING = { collect: null, commemorationTexts: null, commonConclusion: null, litany: null };
const open = createHourOpener(BASE, 'engine');
const read = (date: string, hour: OracleHour['hour'], circumstances: Partial<typeof PLAIN> = {}) =>
  readOrationContent(open(createHour({ date, hour })), { ...PLAIN, ...circumstances });

describe('oraison lue par la table du moteur', () => {
  test('Laudes : oraison, mémoire que le moteur choisit, sans son séparateur, conclusion à part', () => {
    const { collect, commemorationTexts, commonConclusion, litany } = read('2026-12-04', 'Laudes');
    expect(collect).toMatch(/^&Dominus_vobiscum\nv\. Precemur\.\nv\. Collecta\.\n\$Qui vivis/u);
    expect(commemorationTexts).toHaveLength(1);
    expect(commemorationTexts?.[0]).toMatch(/^!Memoria ficta Feria sexta\nAnt\. Antiphona Laudum\./u);
    expect(commemorationTexts?.[0]).not.toContain('$Per Dominum');
    expect(commonConclusion?.trim()).toBe('$Per Dominum');
    expect(litany).toBeNull();
  });

  test('Vêpres : la même mémoire, de son côté', () => {
    const { commemorationTexts, commonConclusion } = read('2026-12-04', 'Vespera');
    expect(commemorationTexts).toEqual([expect.stringContaining('Ant. Antiphona Vesperarum.')]);
    expect(commonConclusion?.trim()).toBe('$Per Dominum');
  });

  test('sans mémoire : une liste vide, et aucune conclusion ; une petite heure n’a ni l’une ni l’autre', () => {
    expect(read('2026-02-04', 'Laudes')).toMatchObject({ commemorationTexts: [], commonConclusion: null });
    expect(read('2026-12-04', 'Tertia')).toMatchObject({ commemorationTexts: null, commonConclusion: null });
  });

  test('litanies : à Laudes de leur jour, et nulle part ailleurs', () => {
    expect(read('2026-04-25', 'Laudes').litany).toMatch(/^Invocatio\.\nVersus\.\s*$/u);
    expect(read('2026-04-25', 'Vespera').litany).toBeNull();
    expect(read('2026-04-24', 'Laudes').litany).toBeNull();
  });

  test('après les preces, l’avis de DO à la place du salut', () => {
    expect(read('2026-02-04', 'Laudes', { hasPreces: true }).collect).toMatch(/^\/:Nota ficta\.:\/\nv\. /u);
  });

  test('un texte absent s’écrit : il ne passe pas pour une partie qui ne se dit pas', () => {
    expect(read('2026-02-05', 'Tertia').collect).toContain('<absence : Sancti/02-05 [Oratio]>');
  });

  test('ni heure écrite en entier, ni oraison du gabarit ; Prime, si la règle limite l’oraison', () => {
    expect(read('2026-02-04', 'Laudes', { isSpecial: true })).toEqual(NOTHING);
    expect(read('2026-02-04', 'Prima')).toEqual(NOTHING);
    expect(read('2026-02-04', 'Completorium')).toEqual(NOTHING);
    expect(read('2026-02-03', 'Prima').collect).toMatch(/^v\. Collecta\./u);
  });
});

describe('office pris dans l’oracle', () => {
  /** Le 4 décembre 2026 ; la mémoire que l'oracle nomme n'est pas lue. */
  const listMemories = (hour: OracleHour['hour']) => {
    const state = createHourState({ winner: 'Sancti/12-04.txt', dayOfWeek: 5, commune: null });
    const { office } = createOracleHourContext(createHour({ date: '2026-12-04', hour, state }), BASE);
    if (office.kind !== 'day') throw new Error('Office du jour attendu.');
    return office.commemorations.map(({ file, side, origin }) => [file, side, origin]);
  };

  test('ses mémoires sont la liste du moteur, à Laudes et à Vêpres seulement', () => {
    expect(listMemories('Laudes')).toEqual([['Tempora/Adv1-5', 2, 'day']]);
    expect(listMemories('Vespera')).toEqual([['Tempora/Adv1-5', 3, 'day']]);
    expect(listMemories('Tertia')).toEqual([]);
  });
});
