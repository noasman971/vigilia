// Une messe qui ne se prépare pas : l'écran garde ce qui se calcule, et le détail ne dit rien des prières.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppEngine } from '../../../src/liturgy/engine.ts';
import {
  describeFailure,
  readMassContent,
  type MassSources,
} from '../../../src/screens/mass/mass-content.ts';
import { SETTINGS } from './mass-fixtures.ts';

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

describe('describeFailure', () => {
  test('dit le genre et les fonctions, jamais le message', () => {
    const error = new RangeError('Sancti/12-25 manque le 2026-12-25');
    error.stack = `${error.name}: ${error.message}\n    at planMass (address at index.android.bundle:1:23)`;
    expect(describeFailure(error)).toBe(
      'Préparation de la messe : RangeError\nat planMass (address at index.android.bundle:1:23)',
    );
  });

  test('sans pile, ou sans erreur', () => {
    const error = new Error('Sancti/12-25');
    error.stack = undefined;
    expect(describeFailure(error)).toBe('Préparation de la messe : Error');
    expect(describeFailure('Sancti/12-25')).not.toContain('12-25');
  });
});

test('un jour qui ne se calcule pas rend une panne, sans tête', () => {
  const engine = {
    day: () => {
      throw new Error('panne');
    },
  } as unknown as AppEngine;
  const sources = { engine } as MassSources;
  const followed = { requestedDate: null, isToday: true, date: '2026-12-23', massNumber: null };
  expect(readMassContent(sources, followed, SETTINGS)).toMatchObject({ status: 'failed', heading: null });
});
