// Pas du chapelet : l'ordre des prières de chaque forme, et un grain allumé à chaque pas. L'ordre de « simple » et de « full » est celui des documents du propriétaire.
import { describe, expect, test } from 'vitest';
import { ROSARY_FORMS, type RosaryFormId } from '../../src/devotions/rosary-forms.ts';
import {
  CROSS_BEAD,
  DECADES,
  MEDAL_BEAD,
  ROSARY_STEPS,
  type RosaryStep,
} from '../../src/devotions/rosary-steps.ts';

const FORMS = Object.keys(ROSARY_FORMS) as RosaryFormId[];
const MARIAN_FORMS = ['simple', 'full', 'latin'] as const;
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Ce qui se dit à un pas : « 2 ave 4/10 », « mystère 2 ». */
function outlineStep(step: RosaryStep): string {
  if (step.kind === 'mystery') return `mystère ${step.decade}`;
  const { decade, prayer, count } = step;
  return [decade, prayer, count && `${count.rank}/${count.of}`].filter((part) => part !== null).join(' ');
}
const outline = (form: RosaryFormId) => ROSARY_STEPS[form].map(outlineStep);

const listDecades = (large: string, small: string, ends: readonly string[], hasMysteries = true) =>
  DECADES.flatMap((decade) => [
    ...(hasMysteries ? [`mystère ${decade}`] : []),
    `${decade} ${large}`,
    ...TEN.map((rank) => `${decade} ${small} ${rank}/10`),
    ...ends.map((prayer) => `${decade} ${prayer}`),
  ]);

const SHORT_OPENING = [
  ...['sign-of-the-cross', 'credo', 'pater'],
  ...['ave 1/3', 'ave 2/3', 'ave 3/3', 'gloria-patri'],
];

/** « 1/3 » : l'intention d'un des trois *Ave*, puis cet *Ave*, sur le même grain. */
const listIntentions = () =>
  ['first', 'second', 'third'].flatMap((rank, index) => [
    ...[`${rank}-small-bead ${index + 1}/3`, `ave ${index + 1}/3`],
  ]);

describe('ordre des prières', () => {
  test('simplifié : le Gloria de chaque dizaine est suivi des deux invocations, et rien ne suit la cinquième', () => {
    expect(outline('simple')).toEqual([
      ...SHORT_OPENING,
      ...listDecades('pater', 'ave', ['gloria-patri', 'o-my-jesus', 'o-mary-conceived']),
    ]);
  });

  test('complet : les prières d’ouverture, une grâce après chaque dizaine, les prières de la fin', () => {
    expect(outline('full')).toEqual([
      ...['sign-of-the-cross', 'holy-spirit', 'contrition', 'offering', 'nicene-creed', 'pater'],
      ...listIntentions(),
      'gloria-patri',
      ...listDecades('pater', 'ave', [
        ...['grace', 'gloria-patri', 'o-my-jesus', 'jesus-mary', 'o-mary-conceived'],
      ]),
      ...['final-prayer', 'final-versicles', 'litany', 'we-fly-to-you'],
    ]);
  });

  test('Miséricorde : ses prières à elle, sans mystère ni Gloria', () => {
    expect(outline('mercy')).toEqual([
      ...['sign-of-the-cross', 'mercy-opening', 'blood-and-water', 'pater', 'ave', 'credo'],
      ...listDecades('eternal-father', 'sorrowful-passion', [], false),
    ]);
  });

  test('latin : les seules prières que la base a, et rien ne suit la cinquième dizaine', () => {
    expect(outline('latin')).toEqual([...SHORT_OPENING, ...listDecades('pater', 'ave', ['gloria-patri'])]);
  });

  test.each(MARIAN_FORMS)('%s : la page du mystère vient juste avant le Pater de sa dizaine', (form) => {
    const steps = ROSARY_STEPS[form];
    const pages = steps.flatMap((step, rank) => (step.kind === 'mystery' ? [{ step, rank }] : []));
    expect(pages.map(({ step }) => step.decade)).toEqual([1, 2, 3, 4, 5]);
    for (const { step, rank } of pages) {
      expect(steps[rank + 1]).toMatchObject({ decade: step.decade, prayer: 'pater' });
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
      if (step.kind !== 'prayer' || step.moment !== 'decade' || step.prayer !== 'grace') continue;
      // Puis les trois invocations, et la page du mystère suivant.
      const [tenth, gloria, pater] = [-1, 1, 6].map((move) => ROSARY_STEPS.full[rank + move]);
      expect(tenth).toMatchObject({ bead: step.bead, count: { rank: 10, of: 10 } });
      expect(gloria).toMatchObject({ bead: step.bead, count: null });
      if (step.decade !== 5) expect(pater).toMatchObject({ bead: step.bead + 1, prayer: 'pater' });
    }
  });
});
