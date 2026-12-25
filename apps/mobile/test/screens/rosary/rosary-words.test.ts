// Mots du chapelet : ce qui se montre et ce qui se dit, sans nom de mystère tant que la source manque.
import { describe, expect, test } from 'vitest';
import {
  DECADES_ONLY,
  listRosarySteps,
  MYSTERY_SERIES,
  type RosaryStep,
} from '../../../src/devotions/rosary-steps.ts';
import { describeRosaryStep, SERIES_NAMES } from '../../../src/screens/rosary/rosary-words.ts';

const steps = listRosarySteps(DECADES_ONLY);
const describeAt = (index: number) => describeRosaryStep(steps[index]!, 'joyful');

describe('describeRosaryStep', () => {
  test('au Pater, dit la série et la dizaine', () => {
    expect(describeAt(0)).toEqual({
      title: ['Mystères joyeux', 'Première dizaine'],
      prayer: 'Pater',
      count: null,
      spoken: 'Pater. Mystères joyeux, première dizaine',
    });
  });

  test('à un Ave, dit son rang', () => {
    expect(describeAt(28)).toEqual({
      title: ['Mystères joyeux', 'Troisième dizaine'],
      prayer: 'Ave',
      count: { rank: 4, of: 10 },
      spoken: 'Ave, 4 sur 10, troisième dizaine',
    });
  });

  test('au Gloria Patri, dit la dizaine qui finit', () => {
    expect(describeAt(59)).toMatchObject({
      prayer: 'Gloria Patri',
      count: null,
      spoken: 'Gloria Patri, cinquième dizaine',
    });
  });

  test('avant et après les dizaines, le nom de la prière est le titre', () => {
    const step: RosaryStep = { kind: 'frame', moment: 'closing', prayer: 'salve-regina' };
    expect(describeRosaryStep(step, 'glorious')).toEqual({
      title: ['Salve Regina'],
      prayer: null,
      count: null,
      spoken: 'Salve Regina',
    });
  });

  test('deux pas qui se suivent ne se disent jamais pareil : une touche s’entend toujours', () => {
    for (const series of MYSTERY_SERIES) {
      const spoken = steps.map((step) => describeRosaryStep(step, series).spoken);
      expect(new Set(spoken).size).toBe(steps.length);
    }
  });

  test('aucun mot ne compte ni ne félicite', () => {
    const words = steps.flatMap((step) => {
      const { title, spoken } = describeRosaryStep(step, 'sorrowful');
      return [...title, spoken];
    });
    expect(words.join(' ')).not.toMatch(/bravo|félicit|reste|encore|fini|total|60|50/i);
  });

  test('trois séries, chacune avec son nom', () => {
    expect(MYSTERY_SERIES.map((series) => SERIES_NAMES[series])).toEqual([
      'Mystères joyeux',
      'Mystères douloureux',
      'Mystères glorieux',
    ]);
  });
});
