// Pas du chapelet : l'ordre des prières de chaque forme, un grain allumé à chaque pas, et la même place d'une forme à
// l'autre. L'ordre de « simple » et de « full » est celui des documents du propriétaire.
import { describe, expect, test } from 'vitest';
import {
  hasLatinText,
  ROSARY_FORMS,
  type RosaryFormId,
  type RosaryPrayer,
} from '../../src/devotions/rosary-forms.ts';
import {
  CROSS_BEAD,
  DECADES,
  findDecadeStep,
  findSamePlace,
  isLastRosaryStep,
  MEDAL_BEAD,
  moveRosaryStep,
  ROSARY_STEPS,
  type RosaryStep,
} from '../../src/devotions/rosary-steps.ts';

const FORMS = Object.keys(ROSARY_FORMS) as RosaryFormId[];
const MARIAN_FORMS = ['simple', 'full', 'latin'] as const;
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Ce qui se dit à un pas : « 2 ave 4/10 », « mystère 2 ». */
function outlineStep(step: RosaryStep): string {
  if (step.kind === 'mystery') return `mystère ${step.decade}`;
  const { decade, prayers, count } = step;
  return [decade, prayers.join(' + '), count && `${count.rank}/${count.of}`]
    .filter((part) => part !== null)
    .join(' ');
}
const outline = (form: RosaryFormId) => ROSARY_STEPS[form].map(outlineStep);

const listDecades = (large: string, small: string, ends: readonly string[], hasMysteries = true) =>
  DECADES.flatMap((decade) => [
    ...(hasMysteries ? [`mystère ${decade}`] : []),
    `${decade} ${large}`,
    ...TEN.map((rank) => `${decade} ${small} ${rank}/10`),
    ...ends.map((prayers) => `${decade} ${prayers}`),
  ]);

const SHORT_OPENING = [
  ...['sign-of-the-cross', 'credo', 'pater'],
  ...['ave 1/3', 'ave 2/3', 'ave 3/3', 'gloria-patri'],
];

describe('ordre des prières', () => {
  test('simplifié : le Gloria de chaque dizaine est suivi des deux invocations, et rien ne suit la cinquième', () => {
    expect(outline('simple')).toEqual([
      ...SHORT_OPENING,
      ...listDecades('pater', 'ave', ['gloria-patri + o-my-jesus + o-mary-conceived']),
    ]);
  });

  test('complet : les prières d’ouverture, une grâce après chaque dizaine, les prières de la fin', () => {
    expect(outline('full')).toEqual([
      ...['sign-of-the-cross', 'holy-spirit', 'contrition', 'offering', 'nicene-creed', 'pater'],
      ...['first-small-bead + ave 1/3', 'second-small-bead + ave 2/3', 'third-small-bead + ave 3/3'],
      'gloria-patri',
      ...listDecades('pater', 'ave', ['grace', 'gloria-patri + o-my-jesus + jesus-mary + o-mary-conceived']),
      ...['final-prayer', 'final-versicles', 'litany', 'we-fly-to-you'],
    ]);
  });

  test('Miséricorde : ses prières à elle, sans mystère ni Gloria', () => {
    expect(outline('mercy')).toEqual([
      ...['sign-of-the-cross', 'mercy-opening + blood-and-water', 'pater', 'ave', 'credo'],
      ...listDecades('eternal-father', 'sorrowful-passion', [], false),
    ]);
  });

  test('latin : le chapelet simplifié, sans les invocations que la base n’a pas en latin', () => {
    expect(outline('latin')).toEqual([...SHORT_OPENING, ...listDecades('pater', 'ave', ['gloria-patri'])]);
    const said = ROSARY_STEPS.latin.flatMap((step): readonly RosaryPrayer[] =>
      step.kind === 'prayer' ? step.prayers : [],
    );
    expect(said.filter((prayer) => !hasLatinText(prayer))).toEqual([]);
  });

  test.each(MARIAN_FORMS)('%s : la page du mystère vient juste avant le Pater de sa dizaine', (form) => {
    const steps = ROSARY_STEPS[form];
    const pages = steps.flatMap((step, rank) => (step.kind === 'mystery' ? [{ step, rank }] : []));
    expect(pages.map(({ step }) => step.decade)).toEqual([1, 2, 3, 4, 5]);
    for (const { step, rank } of pages) {
      expect(steps[rank + 1]).toMatchObject({ decade: step.decade, prayers: ['pater'] });
    }
  });
});

describe('grain allumé', () => {
  const listBeads = (form: RosaryFormId) =>
    ROSARY_STEPS[form].flatMap((step) => (step.kind === 'prayer' ? [step.bead] : []));

  test.each(FORMS)(
    '%s : part de la croix, passe par chaque grain, n’en saute ni n’en refait aucun',
    (form) => {
      const beads = listBeads(form);
      expect(beads[0]).toBe(CROSS_BEAD);
      for (const [rank, bead] of beads.slice(1).entries()) {
        expect([0, 1]).toContain(bead - beads[rank]!);
      }
      // La croix, cinq grains du pendant, cinquante-quatre du tour ; la médaille, pour les prières de la fin.
      const last = form === 'full' ? MEDAL_BEAD : MEDAL_BEAD - 1;
      expect(new Set(beads)).toEqual(new Set(Array.from({ length: last + 1 }, (_, bead) => bead)));
    },
  );

  test.each(FORMS)('%s : chaque *Ave* compté a son propre grain', (form) => {
    const counted = ROSARY_STEPS[form].flatMap((step) =>
      step.kind === 'prayer' && step.count?.of === 10 ? [step.bead] : [],
    );
    expect(new Set(counted).size).toBe(50);
  });

  test('ce qui ferme une dizaine garde le dixième grain ; le Pater suivant prend le gros', () => {
    for (const [rank, step] of ROSARY_STEPS.full.entries()) {
      if (step.kind !== 'prayer' || step.moment !== 'decade' || step.prayers[0] !== 'grace') continue;
      const [tenth, gloria, , pater] = [-1, 1, 2, 3].map((move) => ROSARY_STEPS.full[rank + move]);
      expect(tenth).toMatchObject({ bead: step.bead, count: { rank: 10, of: 10 } });
      expect(gloria).toMatchObject({ bead: step.bead, count: null });
      if (step.decade !== 5) expect(pater).toMatchObject({ bead: step.bead + 1, prayers: ['pater'] });
    }
  });
});

describe('moveRosaryStep', () => {
  test.each(FORMS)('%s : on va de la croix à la fin, et on en revient, sans jamais en sortir', (form) => {
    const steps = ROSARY_STEPS[form];
    const last = steps.length - 1;
    for (let step = 0; step < last; step++) {
      expect(moveRosaryStep(steps, step, 1)).toBe(step + 1);
      expect(moveRosaryStep(steps, step + 1, -1)).toBe(step);
    }
    expect(moveRosaryStep(steps, 0, -1)).toBe(0);
    expect(moveRosaryStep(steps, last, 1)).toBe(last);
  });

  test.each(FORMS)('%s : seul le dernier pas propose de terminer', (form) => {
    const steps = ROSARY_STEPS[form];
    expect(steps.flatMap((_step, rank) => (isLastRosaryStep(steps, rank) ? [rank] : []))).toEqual([
      steps.length - 1,
    ]);
  });
});

describe('findDecadeStep', () => {
  test.each(DECADES)('dizaine %i : la page de son mystère ; son gros grain dans la Miséricorde', (decade) => {
    const read = (form: RosaryFormId) => outline(form)[findDecadeStep(ROSARY_STEPS[form], decade)];
    for (const form of MARIAN_FORMS) expect(read(form)).toBe(`mystère ${decade}`);
    expect(read('mercy')).toBe(`${decade} eternal-father`);
  });
});

describe('findSamePlace', () => {
  /** Place de `from` et celle qu'elle devient, en mots. */
  const listMoves = (from: RosaryFormId, to: RosaryFormId) =>
    Object.fromEntries(
      outline(from).map((said, rank) => [
        said,
        outline(to)[findSamePlace(ROSARY_STEPS[from], ROSARY_STEPS[to], rank)],
      ]),
    );

  test.each(FORMS)('%s : la même forme garde la même place', (form) => {
    const steps = ROSARY_STEPS[form];
    expect(steps.map((_step, rank) => findSamePlace(steps, steps, rank))).toEqual([...steps.keys()]);
  });

  test('du simplifié au complet : le même mystère, le même grain, la même prière', () => {
    const moves = listMoves('simple', 'full');
    expect(moves).toMatchObject({
      'sign-of-the-cross': 'sign-of-the-cross',
      credo: 'nicene-creed',
      pater: 'pater',
      'ave 1/3': 'first-small-bead + ave 1/3',
      'ave 3/3': 'third-small-bead + ave 3/3',
      'gloria-patri': 'gloria-patri',
      'mystère 3': 'mystère 3',
      '3 pater': '3 pater',
      '3 ave 4/10': '3 ave 4/10',
      '5 gloria-patri + o-my-jesus + o-mary-conceived':
        '5 gloria-patri + o-my-jesus + jesus-mary + o-mary-conceived',
    });
  });

  test('du complet au simplifié : ce qui n’existe pas mène à ce qui se dit sur le même grain', () => {
    const moves = listMoves('full', 'simple');
    for (const prayer of ['holy-spirit', 'contrition', 'offering', 'nicene-creed']) {
      expect(moves[prayer]).toBe('credo');
    }
    expect(moves['second-small-bead + ave 2/3']).toBe('ave 2/3');
    expect(moves['2 grace']).toBe('2 gloria-patri + o-my-jesus + o-mary-conceived');
    for (const prayer of ['final-prayer', 'final-versicles', 'litany', 'we-fly-to-you']) {
      expect(moves[prayer]).toBe('5 gloria-patri + o-my-jesus + o-mary-conceived');
    }
  });

  test.each(MARIAN_FORMS.flatMap((from) => MARIAN_FORMS.map((to) => [from, to] as const)))(
    'de %s à %s : jamais une autre dizaine, jamais un autre compte',
    (from, to) => {
      for (const [rank, step] of ROSARY_STEPS[from].entries()) {
        const reached = ROSARY_STEPS[to][findSamePlace(ROSARY_STEPS[from], ROSARY_STEPS[to], rank)]!;
        const isClosing = step.kind === 'prayer' && step.moment === 'closing' && to !== 'full';
        expect(reached.decade).toBe(isClosing ? 5 : step.decade);
        expect(reached.kind).toBe(step.kind);
        if (step.kind === 'prayer' && reached.kind === 'prayer') expect(reached.count).toEqual(step.count);
      }
    },
  );

  test('aller au complet et en revenir ne déplace pas', () => {
    const { simple, full } = ROSARY_STEPS;
    for (const rank of simple.keys()) {
      expect(findSamePlace(full, simple, findSamePlace(simple, full, rank))).toBe(rank);
    }
  });

  test('un pas inconnu ramène à la croix', () => {
    expect(findSamePlace(ROSARY_STEPS.full, ROSARY_STEPS.simple, 200)).toBe(0);
  });
});
