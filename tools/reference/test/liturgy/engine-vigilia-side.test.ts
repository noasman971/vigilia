// Côté Vigilia branché sur le moteur (lot P07) : clé temporal, numéros de messe empruntés à l'oracle,
// refus des familles de la messe qui dépendent de la messe elle-même.
import { describe, expect, it } from 'vitest';
import type { KeyFamily } from '../../src/liturgy/comparable-day.ts';
import { createEngineVigiliaSide } from '../../src/liturgy/engine-vigilia-side.ts';
import {
  collectVigiliaValues,
  FAMILIES_WITH_BORROWED_MASS_NUMBERS,
  type VigiliaSettings,
} from '../../src/liturgy/vigilia-side.ts';

const DIVINUM_OFFICIUM: VigiliaSettings = { policy: 'divinum-officium', overrides: {} };
const TEMPORAL: ReadonlySet<KeyFamily> = new Set(['horas.temporal', 'missa.temporal']);

describe('createEngineVigiliaSide', () => {
  it('calcule la clé temporal de l’office et de chaque messe', () => {
    const side = createEngineVigiliaSide();
    const values = collectVigiliaValues(side, '2043-11-01', DIVINUM_OFFICIUM, TEMPORAL, [1]).values;
    expect(Object.fromEntries([...values].map(([unit, { value }]) => [unit, value]))).toEqual({
      '2043-11-01|horas|temporal': 'Epi4-0',
      '2043-11-01|missa:1|temporal': 'PentEpi4-0',
    });
  });

  it('reprend les numéros de messe de l’oracle (Noël : trois messes)', () => {
    const side = createEngineVigiliaSide();
    const values = collectVigiliaValues(side, '2026-12-25', DIVINUM_OFFICIUM, TEMPORAL, [1, 2, 3]).values;
    expect([...values.keys()]).toEqual([
      '2026-12-25|horas|temporal',
      '2026-12-25|missa:1|temporal',
      '2026-12-25|missa:2|temporal',
      '2026-12-25|missa:3|temporal',
    ]);
    expect(values.get('2026-12-25|missa:3|temporal')?.value).toBe('Nat25');
  });

  it('refuse les numéros de messe absents', () => {
    const side = createEngineVigiliaSide();
    expect(() => collectVigiliaValues(side, '2026-01-02', DIVINUM_OFFICIUM, TEMPORAL)).toThrow(/absents/);
  });

  it('refuse une famille de la messe hors de la liste admise : le nombre de messes vient du lot P12', () => {
    expect([...FAMILIES_WITH_BORROWED_MASS_NUMBERS]).toEqual(['missa.temporal']);
    const side = createEngineVigiliaSide();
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
    const side = createEngineVigiliaSide();
    expect(() => side.computeDay('1582-12-31', DIVINUM_OFFICIUM)).toThrow(RangeError);
  });
});
