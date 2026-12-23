// Côté Vigilia branché sur le moteur : clé temporal (lot P07), candidats du calendrier et traces de leurs
// décisions (lot P09), gagnant et classe de l'office (lot P10), mémoires de Laudes et de chaque messe
// (lot P11), plan de la messe et nombre de messes calculés par le moteur (lot P12), propres (lot P13),
// couleur de l'office et de chaque messe (lot P14), parties ajoutées à l'Ordo, rang et titre. Instantané
// en mémoire : ni base, ni texte liturgique (titres et libellés de remplissage).
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData, createMemoryTextLookup } from '@vigilia/content-reader';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import { createEngineVigiliaSide } from '../../src/liturgy/engine-vigilia-side.ts';
import {
  collectVigiliaValues,
  type VigiliaSettings,
  type VigiliaSide,
} from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };
const CURRENT: VigiliaSettings = { policy: 'current', overrides: {} };
const TEMPORAL: ReadonlySet<KeyFamily> = new Set(['horas.temporal', 'missa.temporal']);
const EMPTY_DATA = createMemoryCalendarData({});
const NO_TEXTS = createMemoryTextLookup([]);

function decisionIds(values: ReturnType<typeof collectVigiliaValues>): string[] {
  return values.appliedDecisions.map((trace) => trace.decisionId);
}

function describeValues(values: ReturnType<typeof collectVigiliaValues>): Record<string, unknown> {
  return Object.fromEntries([...values.values].map(([unit, { value }]) => [unit, value]));
}

describe('createEngineVigiliaSide', () => {
  it('calcule la clé temporal de l’office et de chaque messe', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA, NO_TEXTS);
    const values = collectVigiliaValues(side, '2043-11-01', DIVINUM_OFFICIUM, TEMPORAL);
    expect(describeValues(values)).toEqual({
      '2043-11-01|horas|temporal': 'Epi4-0',
      '2043-11-01|missa:1|temporal': 'PentEpi4-0',
    });
  });

  it('calcule le gagnant et la classe de l’office (lot P10)', () => {
    const festa = ['Feria', 'IV. classis', 'III. classis', 'III. classis', 'III. classis', 'II. classis'];
    const data = createMemoryCalendarData({
      fixedEntries: [
        {
          monthDay: '07-07',
          position: 0,
          file: 'Sancti/07-07',
          title: 'Titulus',
          rank: '3',
          sourceId: 'test',
        },
      ],
      texts: [
        { domain: 'horas', file: 'Tempora/Pent06-2', section: 'Rank', text: 'Feria;;Feria;;1' },
        { domain: 'horas', file: 'Sancti/07-07', section: 'Rank', text: 'Titulus;;Duplex;;3;;vide C4' },
        {
          domain: 'horas',
          file: 'Psalterium/Comment',
          section: 'Festa',
          text: festa.join(String.fromCharCode(10)),
        },
      ],
    });
    const active: ReadonlySet<KeyFamily> = new Set(['horas.winner', 'horas.classNumber', 'horas.classLabel']);
    const values = collectVigiliaValues(
      createEngineVigiliaSide(data, NO_TEXTS),
      '2026-07-07',
      DIVINUM_OFFICIUM,
      active,
    );
    expect(describeValues(values)).toEqual({
      '2026-07-07|horas|winner': 'Sancti/07-07',
      '2026-07-07|horas|classNumber': 3,
      '2026-07-07|horas|classLabel': 'III. classis',
    });
  });

  it('calcule les mémoires de Laudes et de la messe (lot P11)', () => {
    const entry = (file: string, position: number) => ({
      monthDay: '07-07',
      position,
      file,
      title: 'Titulus',
      rank: '3',
      sourceId: 'test',
    });
    const sections = (file: string, rank: string) =>
      (['horas', 'missa'] as const).flatMap((domain) => [
        { domain, file, section: 'Rank', text: rank },
        { domain, file, section: 'Oratio', text: 'Oratio' },
        { domain, file, section: 'Ant 2', text: 'Antiphona' },
      ]);
    const data = createMemoryCalendarData({
      fixedEntries: [entry('Sancti/07-07', 0), entry('Sancti/07-07c', 1)],
      texts: [
        { domain: 'horas', file: 'Tempora/Pent06-2', section: 'Rank', text: 'Feria;;Feria;;1' },
        ...sections('Sancti/07-07', 'Titulus;;Duplex;;3;;vide C4'),
        ...sections('Sancti/07-07c', 'Titulus;;Simplex;;1.1;;vide C2'),
      ],
    });
    const active: ReadonlySet<KeyFamily> = new Set(['horas.laudesCommemorations', 'missa.commemorations']);
    const side = createEngineVigiliaSide(data, NO_TEXTS);
    const values = collectVigiliaValues(side, '2026-07-07', DIVINUM_OFFICIUM, active);
    expect(describeValues(values)).toEqual({
      '2026-07-07|horas|laudesCommemorations': ['Sancti/07-07c'],
      '2026-07-07|missa:1|commemorations': ['Sancti/07-07c'],
    });
  });

  it('calcule les messes du jour et leurs clés (lot P12 : règle « multiple2 »)', () => {
    const entry = { monthDay: '07-07', position: 0, file: 'Sancti/07-07', title: 'Titulus', rank: '5' };
    const data = createMemoryCalendarData({
      fixedEntries: [{ ...entry, sourceId: 'test' }],
      texts: [
        ...(['horas', 'missa'] as const).flatMap((domain) => [
          { domain, file: 'Tempora/Pent06-2', section: 'Rank', text: 'Feria;;Feria;;1' },
          { domain, file: 'Sancti/07-07', section: 'Rank', text: 'Titulus;;Duplex;;5;;vide C4' },
        ]),
        { domain: 'missa', file: 'Sancti/07-07', section: 'Rule', text: 'multiple2' },
        { domain: 'missa', file: 'Sancti/07-07m2', section: 'Rule', text: 'no Gloria' },
      ],
    });
    const active: ReadonlySet<KeyFamily> = new Set(['missa.winner', 'missa.gloria', 'missa.coronatio']);
    const values = collectVigiliaValues(
      createEngineVigiliaSide(data, NO_TEXTS),
      '2026-07-07',
      DIVINUM_OFFICIUM,
      active,
    );
    expect(describeValues(values)).toEqual({
      '2026-07-07|missa:1|winner': 'Sancti/07-07',
      '2026-07-07|missa:1|gloria': true,
      '2026-07-07|missa:1|coronatio': false,
      '2026-07-07|missa:2|winner': 'Sancti/07-07m2',
      '2026-07-07|missa:2|gloria': false,
      '2026-07-07|missa:2|coronatio': false,
    });
    // Jour à deux messes ; fête de IIe classe du sanctoral (Credo), à chaque messe.
    expect(decisionIds(values)).toEqual([
      'massNumbersShown',
      'credoSecondClassFeasts',
      'credoSecondClassFeasts',
    ]);
  });

  it('rend le formulaire de chaque messe : nom, rang, règle, commun (relecture de P12)', () => {
    const entry = { monthDay: '07-07', position: 0, file: 'Sancti/07-07', title: 'Titulus', rank: '3' };
    const rank = 'Titulus;;Duplex;;3;;ex C4';
    const data = createMemoryCalendarData({
      fixedEntries: [{ ...entry, sourceId: 'test' }],
      texts: [
        ...(['horas', 'missa'] as const).flatMap((domain) => [
          { domain, file: 'Tempora/Pent06-2', section: 'Rank', text: 'Feria;;Feria;;1' },
          { domain, file: 'Sancti/07-07', section: 'Rank', text: rank },
          { domain, file: 'Commune/C4', section: 'Rank', text: 'Commune;;Duplex;;3' },
        ]),
        {
          domain: 'missa',
          file: 'Sancti/07-07',
          section: 'Rule',
          text: [
            'celebranda aut forma longior aut forma brevior',
            '(si missa brevior) LectioL1',
            'LectioL5',
          ].join(String.fromCharCode(10)),
          isDayDependent: true,
        },
      ],
    });
    const active: ReadonlySet<KeyFamily> = new Set([
      'missa.massChoice',
      'missa.rankLine',
      'missa.rule',
      'missa.commune',
    ]);
    const values = collectVigiliaValues(
      createEngineVigiliaSide(data, NO_TEXTS),
      '2026-07-07',
      DIVINUM_OFFICIUM,
      active,
    );
    const choice = 'celebranda aut forma longior aut forma brevior';
    expect(describeValues(values)).toEqual({
      '2026-07-07|missa:1|massChoice': 'forma longior',
      '2026-07-07|missa:1|rankLine': rank,
      '2026-07-07|missa:1|rule': [choice, 'LectioL5'],
      '2026-07-07|missa:1|commune': 'Commune/C4',
      '2026-07-07|missa:2|massChoice': 'forma brevior',
      '2026-07-07|missa:2|rankLine': rank,
      '2026-07-07|missa:2|rule': [choice, 'LectioL1', 'LectioL5'],
      '2026-07-07|missa:2|commune': 'Commune/C4',
    });
  });

  it('compose les propres de chaque messe (lot P13), normalisés comme ceux de l’oracle', () => {
    const entry = { monthDay: '07-07', position: 0, file: 'Sancti/07-07', title: 'Titulus', rank: '3' };
    const texts = [
      ...(['horas', 'missa'] as const).map((domain) => ({
        domain,
        file: 'Sancti/07-07',
        section: 'Rank',
        text: 'Titulus;;Duplex;;3',
      })),
      { domain: 'missa' as const, file: 'Sancti/07-07', section: 'Introitus', text: 'Introitus fictus' },
      {
        domain: 'missa' as const,
        file: 'Sancti/07-07',
        section: 'Oratio',
        text: 'Oratio ficta.\n$Per Dominum',
      },
    ];
    const data = createMemoryCalendarData({ fixedEntries: [{ ...entry, sourceId: 'test' }], texts });
    const active: ReadonlySet<KeyFamily> = new Set([
      'missa.propers.Introitus',
      'missa.propers.Oratio',
      'missa.propers.Offertorium',
    ]);
    const side = createEngineVigiliaSide(data, createMemoryTextLookup(texts));
    expect(describeValues(collectVigiliaValues(side, '2026-07-07', DIVINUM_OFFICIUM, active))).toEqual({
      '2026-07-07|missa:1|propers.Introitus': 'Introitus fictus\n',
      '2026-07-07|missa:1|propers.Oratio': '$Oremus\n\nOratio ficta.\n$Per Dominum\n',
      '2026-07-07|missa:1|propers.Offertorium': '⟦manquant Sancti/07-07:Offertorium⟧\n',
    });
    // Messe « Full text » : toutes les sections de l'Ordo à null, comme l’oracle.
    const fullText = createMemoryCalendarData({
      fixedEntries: [{ ...entry, sourceId: 'test' }],
      texts: [...texts, { domain: 'missa', file: 'Sancti/07-07', section: 'Rule', text: 'Full text' }],
    });
    const fullSide = createEngineVigiliaSide(fullText, createMemoryTextLookup(texts));
    const values = describeValues(collectVigiliaValues(fullSide, '2026-07-07', DIVINUM_OFFICIUM, active));
    expect(Object.values(values)).toEqual([null, null, null]);
    // Gloria et Credo aussi : DO les évalue sans les montrer, l'oracle rend `null`.
    const keys = new Set<KeyFamily>(['missa.gloria', 'missa.credo', 'missa.preface', 'missa.isFullText']);
    expect(describeValues(collectVigiliaValues(fullSide, '2026-07-07', DIVINUM_OFFICIUM, keys))).toEqual({
      '2026-07-07|missa:1|gloria': null,
      '2026-07-07|missa:1|credo': null,
      '2026-07-07|missa:1|isFullText': true,
      '2026-07-07|missa:1|preface': null,
    });
  });

  it('rend les parties que la règle ajoute, chacune sous sa section, null sinon', () => {
    const entry = { monthDay: '07-07', position: 0, file: 'Sancti/07-07', title: 'Titulus', rank: '3' };
    const own = (section: string, text: string) => ({
      domain: 'missa' as const,
      file: 'Sancti/07-07',
      section,
      text,
    });
    const texts = [
      own('Rank', 'Titulus;;Duplex;;3'),
      own('Prelude', '!Rubrica\nPrima.\n_\n&Gloria'),
      own('Post Missam', 'Ultima.'),
    ];
    const readParts = (rule: string) => {
      const data = createMemoryCalendarData({
        fixedEntries: [{ ...entry, sourceId: 'test' }],
        texts: [{ ...own('Rank', 'Titulus;;Duplex;;3'), domain: 'horas' }, ...texts, own('Rule', rule)],
      });
      const side = createEngineVigiliaSide(data, createMemoryTextLookup(texts));
      const active = new Set<KeyFamily>(['missa.propers.Prelude', 'missa.propers.PostMissam']);
      return Object.values(
        describeValues(collectVigiliaValues(side, '2026-07-07', DIVINUM_OFFICIUM, active)),
      );
    };
    const prelude = '!Rubrica\nPrima.\n_\n&Gloria\n';
    expect(readParts('Gloria')).toEqual([null, null]);
    expect(readParts('Prelude')).toEqual([prelude, null]);
    expect(readParts('Post Missam')).toEqual([null, 'Ultima.\n']);
    expect(readParts('Full text\nPost Missam')).toEqual([prelude, null]);
  });

  it('rend le rang du jour et le titre de [Rank], office et messe', () => {
    const entry = { monthDay: '07-07', position: 0, file: 'Sancti/07-07', title: 'Titulus', rank: '3' };
    const data = createMemoryCalendarData({
      fixedEntries: [{ ...entry, sourceId: 'test' }],
      texts: (['horas', 'missa'] as const).map((domain) => ({
        domain,
        file: 'Sancti/07-07',
        section: 'Rank',
        text: `Titulus ${domain} ;;Duplex;;${domain === 'horas' ? '3' : '3.1'}`,
      })),
    });
    const active = new Set<KeyFamily>(['horas.rank', 'horas.title', 'missa.rank', 'missa.title']);
    const side = createEngineVigiliaSide(data, NO_TEXTS);
    expect(describeValues(collectVigiliaValues(side, '2026-07-07', DIVINUM_OFFICIUM, active))).toEqual({
      '2026-07-07|horas|rank': '3',
      '2026-07-07|horas|title': 'Titulus horas',
      '2026-07-07|missa:1|rank': '3.1',
      '2026-07-07|missa:1|title': 'Titulus missa',
    });
    // Seconde messe du jour : son propre titre, et le rang du jour.
    const missa = (file: string, section: string, text: string) => ({
      domain: 'missa' as const,
      file,
      section,
      text,
    });
    const twoMasses = createMemoryCalendarData({
      fixedEntries: [{ ...entry, sourceId: 'test' }],
      texts: [
        missa('Sancti/07-07', 'Rank', 'Prima;;Duplex;;5'),
        missa('Sancti/07-07', 'Rule', 'multiple2'),
        missa('Sancti/07-07m2', 'Rank', 'Secunda;;Duplex;;6'),
      ],
    });
    const masses = collectVigiliaValues(
      createEngineVigiliaSide(twoMasses, NO_TEXTS),
      '2026-07-07',
      DIVINUM_OFFICIUM,
      new Set<KeyFamily>(['missa.rank', 'missa.title']),
    );
    expect(describeValues(masses)).toEqual({
      '2026-07-07|missa:1|rank': '5',
      '2026-07-07|missa:1|title': 'Prima',
      '2026-07-07|missa:2|rank': '5',
      '2026-07-07|missa:2|title': 'Secunda',
    });
    // Jour sans gagnant : aucun titre.
    const empty = collectVigiliaValues(
      createEngineVigiliaSide(EMPTY_DATA, NO_TEXTS),
      '2026-07-07',
      DIVINUM_OFFICIUM,
      new Set<KeyFamily>(['horas.title', 'missa.title']),
    );
    expect(Object.values(describeValues(empty))).toEqual([null, null]);
  });

  it('calcule la couleur de l’office et de chaque messe, avec ses décisions (lot P14)', () => {
    const data = createMemoryCalendarData({
      texts: (['horas', 'missa'] as const).map((domain) => ({
        domain,
        file: 'Tempora/Adv3-0',
        section: 'Rank',
        text: ';;Semiduplex Dominica I classis;;6',
      })),
    });
    const active: ReadonlySet<KeyFamily> = new Set(['horas.color', 'missa.color']);
    const side = createEngineVigiliaSide(data, NO_TEXTS);
    const fidelity = collectVigiliaValues(side, '2026-12-13', DIVINUM_OFFICIUM, active);
    expect(describeValues(fidelity)).toEqual({
      '2026-12-13|horas|color': 'rose',
      '2026-12-13|missa:1|color': 'rose',
    });
    expect(decisionIds(fidelity).filter((id) => id === 'roseVestments')).toHaveLength(2);
    const settings = collectVigiliaValues(side, '2026-12-13', CURRENT, active);
    expect(describeValues(settings)).toEqual({
      '2026-12-13|horas|color': 'violet-or-rose',
      '2026-12-13|missa:1|color': 'violet-or-rose',
    });
  });

  it('trace les décisions du calendrier, office et messe, sous les réglages de la passe', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA, NO_TEXTS);
    // 2026-10-18 : dimanche des Missions (missionSundayCollect), office puis messe.
    const fidelity = collectVigiliaValues(side, '2026-10-18', DIVINUM_OFFICIUM, TEMPORAL);
    expect(decisionIds(fidelity)).toEqual(['missionSundayCollect', 'missionSundayCollect']);
    expect(fidelity.appliedDecisions.map((trace) => trace.option)).toEqual(['do', 'do']);
    expect(fidelity.appliedDecisions[0]?.optionsDisagree).toBe(true);
    const settings = collectVigiliaValues(side, '2026-10-18', CURRENT, TEMPORAL);
    expect(settings.appliedDecisions.map((trace) => trace.option)).toEqual(['sub-unica', 'sub-unica']);
    // Un jour sans transfert ni décision du calendrier.
    expect(collectVigiliaValues(side, '2026-07-07', DIVINUM_OFFICIUM, TEMPORAL).appliedDecisions).toEqual([]);
  });

  it('refuse des réglages inconnus', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA, NO_TEXTS);
    expect(() =>
      side.computeDay('2026-10-18', { policy: 'divinum-officium', overrides: { inventa: 'do' } }),
    ).toThrow(/décision inconnue/u);
  });

  it('refuse une clé active que le côté Vigilia ne rend pas', () => {
    const side: VigiliaSide = {
      ...createEngineVigiliaSide(EMPTY_DATA, NO_TEXTS),
      computeDay: () => ({ keys: {}, appliedDecisions: [] }),
      planMass: () => [{ massNumber: 1, keys: {}, appliedDecisions: [] }],
    };
    expect(() => collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, new Set(['missa.rank']))).toThrow(
      /clé active non calculée/,
    );
    expect(() =>
      collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, new Set(['horas.title'])),
    ).toThrow(/clé active non calculée/);
  });

  it('refuse une date hors du domaine du moteur', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA, NO_TEXTS);
    expect(() => side.computeDay('1582-12-31', DIVINUM_OFFICIUM)).toThrow(RangeError);
  });
});
