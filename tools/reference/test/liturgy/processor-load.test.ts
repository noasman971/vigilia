// Charge du processeur pendant une mesure (ADR 0010, lot L17) : deux relevés factices, aucune horloge.
import { describe, expect, it } from 'vitest';
import {
  computeProcessorLoad,
  describeProcessorLoad,
  OTHER_PROGRAMS_LOAD_LIMIT,
} from '../../src/liturgy/processor-load.ts';

/** Relevé d'un processeur logique : temps de travail et temps libre, en millisecondes. */
const processor = (user: number, idle: number, sys = 0) => ({ times: { user, nice: 0, sys, idle, irq: 0 } });

describe('computeProcessorLoad', () => {
  it('part du temps travaillé entre les deux relevés, tous processeurs réunis', () => {
    const before = [processor(1000, 5000), processor(0, 100, 50)];
    const after = [processor(1060, 5040, 0), processor(10, 180, 60)];
    // 200 ms écoulées, dont 120 libres ; un processeur logique sur deux revient à la mesure.
    expect(computeProcessorLoad(before, after)).toEqual({ total: 0.4, otherPrograms: 0 });
  });

  it('ôte le processeur logique de la mesure : le reste vient d’autres programmes', () => {
    const before = Array.from({ length: 4 }, () => processor(0, 0));
    const after = [processor(100, 0), processor(100, 0), processor(100, 0), processor(0, 100)];
    expect(computeProcessorLoad(before, after)).toEqual({ total: 0.75, otherPrograms: 0.5 });
  });

  it('système sans compteurs : rien n’est affirmé', () => {
    expect(computeProcessorLoad([], [])).toBeNull();
    expect(computeProcessorLoad([processor(5, 5)], [processor(5, 5)])).toBeNull();
  });
});

describe('describeProcessorLoad', () => {
  it('au-dessus de la limite : mesure à refaire au repos ; à la limite : non', () => {
    expect(describeProcessorLoad({ total: 0.984, otherPrograms: 0.9 })).toBe(
      "- charge du processeur pendant la mesure : 98 %, dont environ 90 % d'autres programmes ; POSTE CHARGÉ : mesure à refaire au repos.",
    );
    expect(describeProcessorLoad({ total: 0.33, otherPrograms: OTHER_PROGRAMS_LOAD_LIMIT })).toBe(
      "- charge du processeur pendant la mesure : 33 %, dont environ 25 % d'autres programmes ; poste assez calme.",
    );
  });

  it('charge non relevée : dite, avec la même réserve', () => {
    expect(describeProcessorLoad(null)).toBe(
      '- charge du processeur : non relevée ; durées à confirmer sur un poste au repos.',
    );
  });
});
