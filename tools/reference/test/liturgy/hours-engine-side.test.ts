// Côté Vigilia des heures (lots L6 à L14) : clés rendues, noms et formes de l'oracle, décisions du jour et de
// l'heure. Instantané en mémoire, textes de remplissage : ni base, ni texte liturgique.
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import { attributeHourDifferences, type HoursPass } from '../../src/liturgy/hours-comparison.ts';
import { createEngineHoursSide } from '../../src/liturgy/hours-engine-side.ts';
import type { HourId } from '../../src/liturgy/hours-keys.ts';
import { readHoursExpectedCounts } from '../../src/liturgy/hours-expected-counts.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from '../../src/liturgy/hours-paths.ts';
import type { VigiliaSettings } from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };
const CURRENT: VigiliaSettings = { policy: 'current', overrides: {} };

const rank = (file: string, text: string) => ({ domain: 'horas', file, section: 'Rank', text }) as const;
const lordsFeast = (file: string) =>
  ({ domain: 'horas', file, section: 'Rule', text: 'Festum Domini' }) as const;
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

const COMMENT = {
  domain: 'horas',
  file: 'Psalterium/Comment',
  section: 'Hebdomadae',
  text: 'I.\nII.\nIII.\nIV.\nV.',
} as const;

// Mercredi 8 et jeudi 9 juillet 2026 ; mercredi 15 et jeudi 16 avril 2026 (temps pascal) ; dimanche de Pâques 5 avril ; du
// vendredi 4 au lundi 7 décembre 2026 (Avent) ; samedi 10 et mardi 20 octobre 2026 ; jeudi 1er et vendredi 2 juillet 2038
// (deux fêtes du Seigneur de Ire classe).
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
  rank('Tempora/Adv1-5', 'Feria sexta;;Feria major;;2.1'),
  text('Tempora/Adv1-5', 'Ant 2', 'Antiphona Laudum.'),
  text('Tempora/Adv1-5', 'Ant 3', 'Antiphona Vesperarum.'),
  text('Tempora/Adv1-5', 'Oratio', 'Memoria ficta.\n$Per Dominum'),
  text('Sancti/12-04', 'Oratio', 'Collecta ficta.\n$Qui vivis'),
  rank('Tempora/Adv2-0', 'Dominica II Adventus;;Duplex I classis;;6.5'),
  rank('Tempora/Adv2-1', 'Feria secunda;;Feria major;;2.1'),
  rank('Sancti/12-04', 'S. Ficti;;Duplex;;3'),
  rank('Sancti/12-07', 'S. Alterius;;Duplex;;3'),
  rank('Tempora/Pent19-6', 'Sabbato;;Feria;;1'),
  rank('Tempora/Pent20-0', 'Dominica XX;;Semiduplex;;5'),
  rank('Tempora/Pent21-2', 'Feria tertia;;Feria;;1'),
  rank('Tempora/Pent21-3', 'Feria quarta;;Feria;;1'),
  rank('Sancti/07-01', 'Festum fictum;;Duplex I classis;;6'),
  lordsFeast('Sancti/07-01'),
  rank('Tempora/Pent02-5', 'Festum alterum;;Duplex I classis;;6.5'),
  lordsFeast('Tempora/Pent02-5'),
  COMMENT,
  text('Tempora/Pasc0-0', 'Rule', 'Capitulum Versum 2;\nOmit Hymnus'),
  text('Tempora/Pasc0-0', 'Versum 2', 'V. Versus fictus.'),
  text('Tempora/Pasc0-0', 'Ant 43', 'Antiphona paschalis.\nAntiphona altera.'),
  ...[
    ['Laudes', 'Benedictus'],
    ['Vespera', 'Magnificat'],
  ].map(([hour = '', canticle]) =>
    template(
      hour,
      '#Capitulum Hymnus Versus',
      '',
      `#Canticum: ${canticle}`,
      '',
      '#Preces Feriales',
      '',
      '#Oratio',
      '',
    ),
  ),
  template(
    'Matutinum',
    ...['#Invitatorium', '', '#Hymnus', '', '#Psalmi cum lectionibus', '', '#Oratio', ''],
  ),
  // Mercredi : douze psaumes d'un psautier de remplissage ; ils ne sont pas dans la base.
  text(
    'Psalterium/Psalmi/Psalmi matutinum',
    'Day3',
    [1, 2, 3]
      .flatMap((nocturn) => [
        ...[1, 2, 3].map((psalm) => `Antiphona ${nocturn}${psalm}.;;3${nocturn}${psalm}`),
        'V. Versus fictus.',
        'R. Responsum fictum.',
      ])
      .join('\n'),
  ),
  text('Psalterium/Special/Matutinum Special', 'Day3 Hymnus', 'Hymnus fictus.'),
  text('Tempora/Pent06-3', 'Lectio1', 'Lectio prima ficta.'),
  text('Tempora/Pent06-3', 'Responsory1', 'R. Responsorium fictum.'),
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
      entry('Sancti/12-04', '12-04'),
      entry('Sancti/12-07', '12-07'),
      entry('Sancti/07-01', '07-01'),
    ],
    texts: TEXTS,
  }),
  texts: createMemoryTextLookup(TEXTS),
});

/** Clés du choix de l'office, à toute heure. */
const OFFICE_KEYS = ['winner', 'rank', 'side', 'commune', 'dayOfWeek', 'laudsScheme'];

describe('createEngineHoursSide', () => {
  it('lots L6 et L7 : quel office, couleur et semaines, dans la forme de l’oracle', () => {
    expect(SIDE.computeHour('2026-07-08', 'matins', DIVINUM_OFFICIUM)).toMatchObject({
      winner: 'Tempora/Pent06-3',
      rank: 1,
      side: 2,
      commune: null,
      dayOfWeek: 3,
      laudsScheme: 1,
      color: 'green',
      week: 'Pent06',
      monthWeek: null,
      scripture: null,
    });
  });

  it('lot L7 : Écriture à Matines, mémoires à Laudes et à Vêpres, office de la concurrence le soir', () => {
    const readKeys = (hour: Parameters<typeof SIDE.computeHour>[1]) =>
      SIDE.computeHour('2026-12-04', hour, DIVINUM_OFFICIUM);
    expect(readKeys('matins')).toMatchObject({ winner: 'Sancti/12-04', scripture: 'Tempora/Adv1-5' });
    expect(readKeys('lauds')).toMatchObject({ commemorations: ['Tempora/Adv1-5'] });
    expect(readKeys('vespers')).toMatchObject({ concurrent: null, commemorations: ['Tempora/Adv1-5'] });
    expect(readKeys('compline')).toMatchObject({ concurrent: null });
    expect(Object.keys(readKeys('matins'))).not.toContain('commemorations');
    expect(Object.keys(readKeys('compline'))).not.toContain('commemorations');
  });

  it('semaine du mois : août à novembre ; le samedi soir, celle du dernier fichier lu (DO) ou de l’office dit', () => {
    const read = (hour: 'lauds' | 'vespers', settings: VigiliaSettings) =>
      SIDE.computeHour('2026-10-10', hour, settings).monthWeek;
    expect(read('lauds', DIVINUM_OFFICIUM)).toBe('101-6');
    expect(read('vespers', DIVINUM_OFFICIUM)).toBe('101-6');
    const overrides = { eveningMonthWeek: 'office-week' };
    expect(read('vespers', { policy: 'divinum-officium', overrides })).toBe('102-0');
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

  it('lots L12 et L13 : Matines ; un texte absent s’écrit, il ne passe pas pour une partie qui ne se dit pas', () => {
    const values = SIDE.computeHour('2026-07-08', 'matins', DIVINUM_OFFICIUM);
    expect(values).toMatchObject({
      invitatory: expect.stringContaining('<absence : ') as string,
      hymn: 'v. Hymnus fictus.\n',
      teDeum: false,
    });
    const listTexts = (key: string) => values[key] as readonly string[];
    // Un nocturne : ses psaumes, puis son verset.
    const [psalmody, versicle, ...others] = listTexts('nocturns');
    expect(others).toEqual([]);
    expect(psalmody?.match(/&psalm\(/gu)).toHaveLength(9);
    expect(versicle).toBe('V. Versus fictus.\nR. Responsum fictum.\n');
    expect(listTexts('lessons')).toEqual([
      'Lectio prima ficta.\n$Tu autem\n',
      expect.stringContaining('<absence : '),
      expect.stringContaining('<absence : '),
    ]);
    expect(listTexts('responsories')[0]).toBe('R. Responsorium fictum.\n');
    for (const key of ['absolutions', 'benedictions', 'responsories'] as const) {
      expect(listTexts(key).join('\n'), key).toContain('<absence : ');
    }
    // L'heure entière dit les leçons à leur place, dans les nocturnes, et l'oraison du jour.
    expect(values.text).toContain('Lectioprimaficta.');
    const script = values.script as readonly string[];
    expect(script.map((section) => section.split('\n')[0])).toEqual([
      ...['#Invitatorium', '#Hymnus', '#Psalmi cum lectionibus', '#Oratio'],
    ]);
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

  it('lot L11 : oraison et mémoires que le moteur choisit ; une liste vide sans mémoire ; les heures entières', () => {
    const read = (date: string, hour: HourId) => SIDE.computeHour(date, hour, DIVINUM_OFFICIUM);
    for (const [hour, antiphon] of [
      ['lauds', 'Antiphona Laudum.'],
      ['vespers', 'Antiphona Vesperarum.'],
    ] as const) {
      const values = read('2026-12-04', hour);
      expect(values.collect, hour).toContain('Collecta ficta.');
      expect(values.commemorationTexts, hour).toEqual([expect.stringContaining(`Ant. ${antiphon}\n`)]);
      expect(values.commonConclusion, hour).toBe('$Per Dominum\n');
      // Ce que la section « Oratio » du gabarit réunit : l'oraison, la mémoire, la conclusion.
      const script = values.script as readonly string[];
      expect(
        script.find((section) => section.startsWith('#Oratio')),
        hour,
      ).toMatch(/Collecta ficta\.\n[\s\S]*Memoria ficta\.\n[\s\S]*\$Per Dominum\n$/u);
      expect(values.text, hour).toContain('Collectaficta.');
    }
    expect(read('2026-07-08', 'lauds')).toMatchObject({
      commemorationTexts: [],
      commonConclusion: null,
      litany: null,
    });
    expect(read('2026-12-04', 'terce').collect).toContain('Collecta ficta.');
    // Prime : l'oraison du gabarit n'est demandée à aucun fournisseur.
    expect(read('2026-12-04', 'prime').collect).toBeNull();
  });

  it('décisions d’un jour : celles de Laudes ; d’une heure : celles que les heures seules y consultent', () => {
    expect(SIDE.listDayDecisions('2026-07-08', DIVINUM_OFFICIUM)).toEqual([]);
    expect(SIDE.listHourDecisions('2026-07-08', 'vespers', DIVINUM_OFFICIUM)).toEqual([]);
    const listIds = (traces: readonly { readonly decisionId: string }[]) =>
      traces.map(({ decisionId }) => decisionId);
    const ofDay = (date: string) => listIds(SIDE.listDayDecisions(date, DIVINUM_OFFICIUM));
    const ofHour = (date: string, hour: Parameters<typeof SIDE.listHourDecisions>[1]) =>
      listIds(SIDE.listHourDecisions(date, hour, DIVINUM_OFFICIUM));
    // Mardi 20 octobre 2026 : semaines omises, consultées à toute heure. Samedi 10 : une question du soir seulement.
    expect(ofDay('2026-10-20')).toEqual(['monthWeeksOctoberNovember']);
    expect(ofHour('2026-10-20', 'terce')).toEqual(['monthWeeksOctoberNovember']);
    expect(ofDay('2026-10-10')).toEqual([]);
    expect(ofHour('2026-10-10', 'lauds')).toEqual([]);
    for (const hour of ['vespers', 'compline'] as const) {
      expect(ofHour('2026-10-10', hour)).toEqual(['eveningMonthWeek']);
    }
    // Dimanche de Pâques : une décision que seul le cantique de Complies consulte, donc de Complies seulement.
    expect(ofHour('2026-04-05', 'compline')).toEqual(['easterOctaveNuncDimittis']);
    expect(ofHour('2026-04-05', 'vespers')).toEqual([]);
    expect(ofDay('2026-04-05')).toEqual([]);
    // Une décision du calendrier est du jour, jamais de l'heure.
    expect(ofHour('2026-01-10', 'vespers')).not.toContain('saturdayOfOurLadyInChristmastide');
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

  it('écart des réglages : une décision des Vêpres n’explique que les Vêpres et les Complies de ce jour', () => {
    // 1er juillet 2038 : `sameClassConcurrence` change les Vêpres et les Complies. Tous ces écarts sont simulés.
    const units = [
      '2038-06-30|vespers|winner',
      '2038-07-01|matins|scripture',
      '2038-07-01|lauds|commemorations',
      '2038-07-01|vespers|winner',
      '2038-07-01|compline|side',
      '2038-07-02|lauds|winner',
    ];
    const createPass = (settings: VigiliaSettings, differing: readonly string[]): HoursPass => ({
      settings,
      countsByFamily: new Map(),
      differences: differing.map((unit) => ({
        unit,
        family: 'hours.lauds.winner',
        referenceValue: 'Sancti/99-01',
        vigiliaValue: 'Sancti/99-02',
      })),
    });
    const fidelity = createPass(DIVINUM_OFFICIUM, []);
    const attributed = attributeHourDifferences(createPass(CURRENT, units), fidelity, SIDE);
    expect(attributed.map(({ difference, decisionIds }) => [difference.unit, decisionIds])).toEqual(
      units.map((unit) => [unit, /07-01\|(?:vespers|compline)/.test(unit) ? ['sameClassConcurrence'] : []]),
    );
  });
});
