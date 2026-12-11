// Côté Vigilia branché sur le moteur : clé temporal (lot P07), candidats du calendrier et traces de leurs
// décisions (lot P09), gagnant et classe de l'office (lot P10), mémoires de Laudes et de chaque messe
// (lot P11), plan de la messe et nombre de messes calculés par le moteur (lot P12). Instantané en
// mémoire : ni base, ni texte liturgique (titres et libellés de remplissage).
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import { createEngineVigiliaSide } from '../../src/liturgy/engine-vigilia-side.ts';
import { collectVigiliaValues, type VigiliaSettings } from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };
const CURRENT: VigiliaSettings = { policy: 'current', overrides: {} };
const TEMPORAL: ReadonlySet<KeyFamily> = new Set(['horas.temporal', 'missa.temporal']);
const EMPTY_DATA = createMemoryCalendarData({});

function decisionIds(values: ReturnType<typeof collectVigiliaValues>): string[] {
  return values.appliedDecisions.map((trace) => trace.decisionId);
}

function describeValues(values: ReturnType<typeof collectVigiliaValues>): Record<string, unknown> {
  return Object.fromEntries([...values.values].map(([unit, { value }]) => [unit, value]));
}

describe('createEngineVigiliaSide', () => {
  it('calcule la clé temporal de l’office et de chaque messe', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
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
      createEngineVigiliaSide(data),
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
    const side = createEngineVigiliaSide(data);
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
      createEngineVigiliaSide(data),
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
      createEngineVigiliaSide(data),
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

  it('trace les décisions du calendrier, office et messe, sous les réglages de la passe', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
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
    const side = createEngineVigiliaSide(EMPTY_DATA);
    expect(() =>
      side.computeDay('2026-10-18', { policy: 'divinum-officium', overrides: { inventa: 'do' } }),
    ).toThrow(/décision inconnue/u);
  });

  it('refuse une clé active que le moteur ne calcule pas encore', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    expect(() =>
      collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, new Set(['missa.color'])),
    ).toThrow(/clé active non calculée/);
    expect(() =>
      collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, new Set(['horas.color'])),
    ).toThrow(/clé active non calculée/);
  });

  it('refuse une date hors du domaine du moteur', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    expect(() => side.computeDay('1582-12-31', DIVINUM_OFFICIUM)).toThrow(RangeError);
  });
});
