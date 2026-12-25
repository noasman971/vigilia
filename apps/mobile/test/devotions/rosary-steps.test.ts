// Pas du chapelet : soixante, dans l'ordre, et rien qui dépasse aux deux bouts.
import { describe, expect, test } from 'vitest';
import {
  DECADES,
  DECADES_ONLY,
  isLastRosaryStep,
  listRosarySteps,
  moveRosaryStep,
  type RosaryForm,
} from '../../src/devotions/rosary-steps.ts';

const steps = listRosarySteps(DECADES_ONLY);
const outline = (form: RosaryForm) =>
  listRosarySteps(form).map((step) =>
    step.kind === 'frame'
      ? `${step.moment} ${step.prayer}`
      : `${step.decade} ${step.prayer} ${step.ave ?? ''}`.trim(),
  );

describe('listRosarySteps', () => {
  test('cinq dizaines seules : soixante pas, sans début ni fin', () => {
    expect(steps).toHaveLength(60);
    expect(steps.every(({ kind }) => kind === 'decade')).toBe(true);
  });

  test.each(DECADES)('dizaine %i : un Pater, dix Ave, un Gloria Patri', (decade) => {
    expect(outline(DECADES_ONLY).slice((decade - 1) * 12, decade * 12)).toEqual([
      `${decade} pater`,
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((ave) => `${decade} ave ${ave}`),
      `${decade} gloria-patri`,
    ]);
  });

  test('une forme avec début et fin les met autour des mêmes dizaines', () => {
    // Ordre factice : aucune édition ne l'atteste (ADR 0012, point 5).
    const form: RosaryForm = { id: 'test', opening: ['credo', 'pater'], closing: ['salve-regina'] };
    expect(outline(form)).toEqual([
      ...['opening credo', 'opening pater'],
      ...outline(DECADES_ONLY),
      'closing salve-regina',
    ]);
  });
});

describe('moveRosaryStep', () => {
  test('avancer puis reculer revient au même endroit', () => {
    for (let step = 0; step < steps.length - 1; step++) {
      expect(moveRosaryStep(steps, moveRosaryStep(steps, step, 1), -1)).toBe(step);
    }
  });

  test('ne sort ni par le début, ni par la fin', () => {
    expect(moveRosaryStep(steps, 0, -1)).toBe(0);
    expect(moveRosaryStep(steps, 58, 1)).toBe(59);
    expect(moveRosaryStep(steps, 59, 1)).toBe(59);
  });

  test('seul le dernier pas propose de terminer', () => {
    expect(steps.flatMap((_step, index) => (isLastRosaryStep(steps, index) ? [index] : []))).toEqual([59]);
  });
});
