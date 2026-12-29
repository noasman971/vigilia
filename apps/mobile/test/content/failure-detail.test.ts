// Le détail d'une panne ne dit rien des prières.
import { describe, expect, test } from 'vitest';
import { describeTaskFailure } from '../../src/content/failure-detail.ts';

const TASK = 'Préparation de la messe';

describe('describeTaskFailure', () => {
  test('dit le genre et les fonctions, jamais le message', () => {
    const error = new RangeError('Sancti/12-25 manque le 2026-12-25');
    error.stack = `${error.name}: ${error.message}\n    at planMass (address at index.android.bundle:1:23)`;
    expect(describeTaskFailure(TASK, error)).toBe(
      'Préparation de la messe : RangeError\nat planMass (address at index.android.bundle:1:23)',
    );
  });

  test('sans pile, ou sans erreur', () => {
    const error = new Error('Sancti/12-25');
    error.stack = undefined;
    expect(describeTaskFailure(TASK, error)).toBe('Préparation de la messe : Error');
    expect(describeTaskFailure(TASK, 'Sancti/12-25')).not.toContain('12-25');
  });
});
