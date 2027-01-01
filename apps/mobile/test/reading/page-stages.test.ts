// Étapes d'une longue page : le début d'abord, puis des morceaux égaux.
import { expect, it } from 'vitest';
import { planStages } from '../../src/reading/page-stages.ts';

it('une page courte se monte d’un coup', () => {
  for (const count of [0, 1, 30, 60]) expect(planStages(count)).toEqual([]);
});

it('une longue page : trente blocs, puis trente de plus, et la dernière étape est la page entière', () => {
  expect(planStages(61)).toEqual([30, 60]);
  expect(planStages(90)).toEqual([30, 60]);
  expect(planStages(91)).toEqual([30, 60, 90]);
  for (let count = 61; count < 700; count += 7) {
    const last = planStages(count).at(-1)!;
    expect(last).toBeLessThan(count);
    expect(count - last).toBeLessThanOrEqual(30);
  }
});
