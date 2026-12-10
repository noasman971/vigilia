// Côté Vigilia branché sur le moteur : clé temporal (lot P07), candidats du calendrier et traces de leurs
// décisions (lot P09), numéros de messe empruntés à l'oracle, refus des familles de la messe qui
// dépendent de la messe elle-même. Instantané en mémoire : ni base, ni texte liturgique.
import { describe, expect, it } from 'vitest';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import { createEngineVigiliaSide } from '../../src/liturgy/engine-vigilia-side.ts';
import {
  collectVigiliaValues,
  FAMILIES_WITH_BORROWED_MASS_NUMBERS,
  type VigiliaSettings,
} from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };
const CURRENT: VigiliaSettings = { policy: 'current', overrides: {} };
const TEMPORAL: ReadonlySet<KeyFamily> = new Set(['horas.temporal', 'missa.temporal']);
const EMPTY_DATA = createMemoryCalendarData({});

function decisionIds(values: ReturnType<typeof collectVigiliaValues>): string[] {
  return values.appliedDecisions.map((trace) => trace.decisionId);
}

describe('createEngineVigiliaSide', () => {
  it('calcule la clé temporal de l’office et de chaque messe', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    const values = collectVigiliaValues(side, '2043-11-01', DIVINUM_OFFICIUM, TEMPORAL, [1]).values;
    expect(Object.fromEntries([...values].map(([unit, { value }]) => [unit, value]))).toEqual({
      '2043-11-01|horas|temporal': 'Epi4-0',
      '2043-11-01|missa:1|temporal': 'PentEpi4-0',
    });
  });

  it('reprend les numéros de messe de l’oracle (Noël : trois messes)', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    const values = collectVigiliaValues(side, '2026-12-25', DIVINUM_OFFICIUM, TEMPORAL, [1, 2, 3]).values;
    expect([...values.keys()]).toEqual([
      '2026-12-25|horas|temporal',
      '2026-12-25|missa:1|temporal',
      '2026-12-25|missa:2|temporal',
      '2026-12-25|missa:3|temporal',
    ]);
    expect(values.get('2026-12-25|missa:3|temporal')?.value).toBe('Nat25');
  });

  it('trace les décisions du calendrier, office et messe, sous les réglages de la passe', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    // 2026-10-18 : dimanche des Missions (missionSundayCollect), office puis messe 1 ; messe 2 sans trace.
    const fidelity = collectVigiliaValues(side, '2026-10-18', DIVINUM_OFFICIUM, TEMPORAL, [1, 2]);
    expect(decisionIds(fidelity)).toEqual(['missionSundayCollect', 'missionSundayCollect']);
    expect(fidelity.appliedDecisions.map((trace) => trace.option)).toEqual(['do', 'do']);
    expect(fidelity.appliedDecisions[0]?.optionsDisagree).toBe(true);
    const settings = collectVigiliaValues(side, '2026-10-18', CURRENT, TEMPORAL, [1]);
    expect(settings.appliedDecisions.map((trace) => trace.option)).toEqual(['sub-unica', 'sub-unica']);
    // Un jour sans transfert ni décision du calendrier.
    expect(
      collectVigiliaValues(side, '2026-07-07', DIVINUM_OFFICIUM, TEMPORAL, [1]).appliedDecisions,
    ).toEqual([]);
  });

  it('refuse des réglages inconnus', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    expect(() =>
      side.computeDay('2026-10-18', { policy: 'divinum-officium', overrides: { inventa: 'do' } }),
    ).toThrow(/décision inconnue/u);
  });

  it('refuse les numéros de messe absents', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    expect(() => collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, TEMPORAL)).toThrow(/absents/);
  });

  it('refuse une famille de la messe hors de la liste admise : le nombre de messes vient du lot P12', () => {
    expect([...FAMILIES_WITH_BORROWED_MASS_NUMBERS]).toEqual(['missa.temporal']);
    const side = createEngineVigiliaSide(EMPTY_DATA);
    const active: ReadonlySet<KeyFamily> = new Set(['missa.temporal', 'missa.winner']);
    expect(() => collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, active, [1])).toThrow(
      /missa\.winner/,
    );
    expect(() =>
      collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, new Set(['missa.commemorations']), [1]),
    ).toThrow(/missa\.commemorations/);
    expect(() =>
      collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, new Set(['horas.winner']), [1]),
    ).toThrow(/clé active non calculée/);
  });

  it('refuse une date hors du domaine du moteur', () => {
    const side = createEngineVigiliaSide(EMPTY_DATA);
    expect(() => side.computeDay('1582-12-31', DIVINUM_OFFICIUM)).toThrow(RangeError);
  });
});
