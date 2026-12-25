// Côté Vigilia des heures (lots L6, L8 à L10 et L14) : clés rendues, noms et formes de l'oracle, décisions du jour. Instantané
// en mémoire, textes de remplissage : ni base, ni texte liturgique.
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import { createEngineHoursSide } from '../../src/liturgy/hours-engine-side.ts';
import type { HourId } from '../../src/liturgy/hours-keys.ts';
import { readHoursExpectedCounts } from '../../src/liturgy/hours-expected-counts.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from '../../src/liturgy/hours-paths.ts';
import type { VigiliaSettings } from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };

const rank = (file: string, text: string) => ({ domain: 'horas', file, section: 'Rank', text }) as const;
const entry = (file: string, monthDay: string) => ({
  monthDay,
  position: 0,
  file,
  title: 'Titulus',
  rank: '3',
  sourceId: 'test',
});

const text = (file: string, section: string, value: string) =>
  ({ domain: 'horas', file, section, text: value }) as const;

/** Tableau d'une heure : sept feries, une antienne et un psaume. */
const psalter = (name: string) =>
  text(
    'Psalterium/Psalmi/Psalmi minor',
    name,
    [0, 1, 2, 3, 4, 5, 6].map((day) => `Dies ${day} = Antiphona ficta.\n${day + 1}`).join('\n'),
  );
const template = (name: string, ...lines: readonly string[]) =>
  text(`Ordinarium/${name}`, '__preamble', lines.join('\n'));

// Mercredi 8 et jeudi 9 juillet 2026 ; mercredi 15 et jeudi 16 avril 2026 (temps pascal) ; dimanche de Pâques 5 avril.
const TEXTS = [
  rank('Tempora/Pent06-3', 'Feria;;Feria;;1'),
  rank('Tempora/Pent06-4', 'Feria;;Feria;;1'),
  rank('Sancti/07-09', 'S. Ficti;;Duplex I classis;;6;;vide C4'),
  rank('Commune/C4', 'Commune;;Duplex;;3'),
  rank('Sancti/04-15', 'S. Ficti;;Duplex;;3;;ex C2'),
  rank('Sancti/04-16', 'S. Alterius;;Duplex;;3;;ex C4'),
  rank('Commune/C2', 'Commune;;Duplex;;3'),
  rank('Commune/C2p', 'Commune;;Duplex;;3'),
  rank('Tempora/Pasc0-0', 'Dominica;;Duplex I classis;;7'),
  rank('Tempora/Pasc0-1', 'Feria;;Duplex I classis;;6.9'),
  text('Tempora/Pasc0-0', 'Rule', 'Capitulum Versum 2;\nOmit Hymnus'),
  text('Tempora/Pasc0-0', 'Versum 2', 'V. Versus fictus.'),
  text('Tempora/Pasc0-0', 'Ant 43', 'Antiphona paschalis.\nAntiphona altera.'),
  ...[
    ['Laudes', 'Benedictus'],
    ['Vespera', 'Magnificat'],
  ].map(([hour = '', canticle]) =>
    template(hour, '#Capitulum Hymnus Versus', '', `#Canticum: ${canticle}`, '', '#Preces Feriales', ''),
  ),
  template('Prima', '#Incipit', 'V. Initium fictum.'),
  template('Minor', '#Incipit', 'V. Initium fictum.', '', '#Capitulum Responsorium Versus', ''),
  template('Completorium', '#Canticum: Nunc dimittis', '', '#Conclusio', 'V. Finis fictus.', ''),
  text('Psalterium/Special/Minor Special', 'Ant 4', 'Antiphona cantici.'),
  text('Psalterium/Special/Prima Special', 'Dominica', '!Fict 1:1\nCapitulum fictum.'),
  text('Tempora/Pent06-3', 'Ant 2', 'Antiphona Laudum.'),
  text('Sancti/07-09', 'Ant 1', 'Antiphona Vesperarum.'),
  ...['Prima', 'Tertia', 'Sexta', 'Nona', 'Completorium'].map(psalter),
];
const SIDE = createEngineHoursSide({
  data: createMemoryCalendarData({
    fixedEntries: [
      entry('Sancti/07-09', '07-09'),
      entry('Sancti/04-15', '04-15'),
      entry('Sancti/04-16', '04-16'),
    ],
    texts: TEXTS,
  }),
  texts: createMemoryTextLookup(TEXTS),
});

/** Clés du choix de l'office, à toute heure. */
const OFFICE_KEYS = ['winner', 'rank', 'side', 'commune', 'dayOfWeek', 'laudsScheme'];

describe('createEngineHoursSide', () => {
  it('lot L6 : six clés, dans la forme de l’oracle', () => {
    // Matines : la seule heure dont aucun texte ne se compare encore.
    expect(SIDE.computeHour('2026-07-08', 'matins', DIVINUM_OFFICIUM)).toEqual({
      winner: 'Tempora/Pent06-3',
      rank: 1,
      side: 2,
      commune: null,
      dayOfWeek: 3,
      laudsScheme: 1,
    });
  });

  it('Vêpres et Complies : l’office du lendemain, la férie du jour civil', () => {
    for (const hour of ['vespers', 'compline'] as const) {
      expect(SIDE.computeHour('2026-07-08', hour, DIVINUM_OFFICIUM)).toMatchObject({
        winner: 'Sancti/07-09',
        rank: 6,
        side: 1,
        commune: 'Commune/C4',
        dayOfWeek: 3,
      });
    }
  });

  it('commun : sa forme pascale au temps pascal, si elle existe', () => {
    expect(SIDE.computeHour('2026-04-15', 'lauds', DIVINUM_OFFICIUM).commune).toBe('Commune/C2p');
    expect(SIDE.computeHour('2026-04-16', 'lauds', DIVINUM_OFFICIUM).commune).toBe('Commune/C4');
  });

  it('chaque clé active est rendue, et rien d’autre : une clé oubliée passerait pour une valeur vide', () => {
    const active = Object.keys(readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH).comparedKeys);
    for (const hour of [
      'matins',
      'lauds',
      'prime',
      'terce',
      'sext',
      'none',
      'vespers',
      'compline',
    ] as const) {
      const expected = active
        .filter((key) => key.startsWith(`hours.${hour}.`))
        .map((key) => key.split('.')[2]);
      const values = SIDE.computeHour('2026-07-08', hour, DIVINUM_OFFICIUM);
      expect(Object.keys(values).sort(), hour).toEqual(expected.sort());
      expect(Object.keys(values)).toEqual(expect.arrayContaining(OFFICE_KEYS));
    }
  });

  it('lots L8 et L9 : textes de l’office que le moteur a choisi, dans la forme de l’oracle', () => {
    const read = (date: string, hour: HourId) => SIDE.computeHour(date, hour, DIVINUM_OFFICIUM);
    // Mercredi : la 4e ligne du tableau.
    expect(read('2026-07-08', 'terce')).toMatchObject({
      psalmody: 'Ant. Antiphona ficta.\n&psalm(4)\nAnt. Antiphona ficta.\n',
      versicleInPlaceOfChapter: null,
    });
    expect(read('2026-07-08', 'compline')).toMatchObject({
      script: [
        '#Canticum: Nunc dimittis\nAnt. Antiphona cantici.\n&psalm(233)\nAnt. Antiphona cantici.\n',
        '#Conclusio\nV. Finis fictus.\n',
      ],
      text: 'Ant.Antiphonacantici.<absencePsalterium/Psalmorum/Psalm233>Ant.Antiphonacantici.V.Finisfictus.',
    });
    // Pâques : un verset prend la place du capitule ; la règle omet l'hymne.
    expect(read('2026-04-05', 'sext')).toMatchObject({
      hymn: null,
      chapter: null,
      shortResponsory: null,
      versicleInPlaceOfChapter: 'V. Versus fictus.\n',
    });
  });

  it('lots L10 et L14 : Laudes, Vêpres et Prime ; une partie qui ne se dit pas est vide, une absence s’écrit', () => {
    const read = (date: string, hour: HourId) => SIDE.computeHour(date, hour, DIVINUM_OFFICIUM);
    expect(read('2026-07-08', 'lauds')).toMatchObject({
      canticle: 'Ant. Antiphona Laudum.\n&psalm(231)\nAnt. Antiphona Laudum.\n',
      hymn: expect.stringContaining('<absence : ') as string,
      versicleInPlaceOfChapter: null,
      preces: [],
    });
    // L'office du soir est celui du lendemain : son antienne, pas celle du mercredi.
    expect(read('2026-07-08', 'vespers')).toMatchObject({
      canticle: 'Ant. Antiphona Vesperarum.\n&psalm(232)\nAnt. Antiphona Vesperarum.\n',
      preces: [],
    });
    expect(read('2026-04-05', 'lauds')).toMatchObject({
      hymn: null,
      chapter: null,
      versicle: null,
      versicleInPlaceOfChapter: 'V. Versus fictus.\n',
    });
    expect(read('2026-07-08', 'prime')).toMatchObject({
      chapter: '!Fict 1:1\nv. Capitulum fictum.\n$Deo gratias\n',
      martyrology: expect.stringContaining('<absence : Martyrologium/07-09') as string,
      shortLesson: expect.stringContaining('<absence : ') as string,
    });
  });

  it('décisions d’un jour : celles de Laudes, sous les réglages demandés', () => {
    expect(SIDE.listDayDecisions('2026-07-08', DIVINUM_OFFICIUM)).toEqual([]);
    // Dimanche de Pâques : une décision que seul le cantique de Complies consulte.
    const easter = SIDE.listDayDecisions('2026-04-05', DIVINUM_OFFICIUM).map(({ decisionId }) => decisionId);
    expect(easter).toContain('easterOctaveNuncDimittis');
    // Samedi 10 janvier 2026 : une décision du calendrier.
    const [decision] = SIDE.listDayDecisions('2026-01-10', DIVINUM_OFFICIUM);
    expect(decision).toMatchObject({ decisionId: 'saturdayOfOurLadyInChristmastide', option: 'do' });
    expect(Object.keys(decision ?? {}).sort()).toEqual([
      'decisionId',
      'option',
      'optionsDisagree',
      'outcomes',
    ]);
  });
});
