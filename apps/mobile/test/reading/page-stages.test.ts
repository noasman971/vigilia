// Étapes d'une longue page : le début d'abord, puis des morceaux égaux.
import { expect, it } from 'vitest';
import { planStages, planStagesFrom } from '../../src/reading/page-stages.ts';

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

it('ouverte au milieu, elle se monte d’abord jusqu’à sa place et deux écrans après', () => {
  expect(planStages(300, 100)).toEqual([160, 190, 220, 250, 280]);
  // Plus qu'un morceau : autant tout monter.
  expect(planStages(300, 210)).toEqual([]);
  expect(planStages(300, 299)).toEqual([]);
  expect(planStages(300, 0)).toEqual(planStages(300));
});

it('la place se trouve par son bloc ; si elle n’y est plus, toute la page se monte', () => {
  const blocks = Array.from({ length: 300 }, (_, index) => ({ id: `bloc-${index}` }));
  expect(planStagesFrom(blocks, undefined)).toEqual(planStages(300));
  expect(planStagesFrom(blocks, 'bloc-0')).toEqual(planStages(300));
  expect(planStagesFrom(blocks, 'bloc-100')).toEqual(planStages(300, 100));
  expect(planStagesFrom(blocks, 'parti')).toEqual([]);
});
