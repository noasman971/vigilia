// Tête de la page de la messe : sa couleur en toutes lettres, sa lampe, le choix entre plusieurs messes.
import { describe, expect, test } from 'vitest';
import type { DayOfWeek } from '@vigilia/liturgy-engine';
import type { MassSummary } from '../../../src/liturgy/day-view.ts';
import { describeMassHeading } from '../../../src/screens/mass/mass-heading.ts';
import { dayView, massSummary } from './mass-day-fixtures.ts';

const FRIDAY: DayOfWeek = 5;

const describeOne = (mass: MassSummary, dayOfWeek: DayOfWeek = 3) =>
  describeMassHeading(dayView([mass], { dayOfWeek }), mass, null);

describe('describeMassHeading', () => {
  test('un jour ordinaire : une couleur, pas de choix', () => {
    const heading = describeOne(massSummary());
    expect(heading.colorLine).toEqual({ color: 'violet', allowedColor: null, text: 'Violet' });
    expect(heading).toMatchObject({ lampColor: 'violet', celebration: 'Messe', choices: [] });
  });

  test('Vendredi saint : la couleur change en route, la lampe reste éteinte', () => {
    const parts = [
      { part: 'liturgical-action', color: 'black' },
      { part: 'communion', color: 'violet' },
    ] as const;
    const color = { color: 'black', allowedColor: null, parts } as const;
    const heading = describeOne(massSummary({ isFullText: true, color }), FRIDAY);
    expect(heading.colorLine?.text).toBe('Noir, puis violet à la communion');
    expect(heading).toMatchObject({ lampColor: 'black', celebration: 'Action liturgique' });
  });

  test('sans couleur calculée : rien d’inventé, lampe éteinte', () => {
    expect(describeOne(massSummary({ color: null }))).toMatchObject({ colorLine: null, lampColor: 'black' });
  });

  test('plusieurs messes : le nom latin ne se montre que si deux titres sont les mêmes', () => {
    const christmas = [
      massSummary({ title: 'Prima', choice: 'missa prima' }),
      massSummary({ massNumber: 2, title: 'Secunda', choice: 'missa secunda' }),
    ];
    const emberSaturday = [
      massSummary({ choice: 'forma longior' }),
      massSummary({ massNumber: 2, choice: 'forma brevior' }),
    ];
    const listForms = (masses: readonly [MassSummary, ...MassSummary[]]) =>
      describeMassHeading(dayView(masses), masses[0], null).choices.map(({ form, isShown }) => [
        form,
        isShown,
      ]);
    expect(listForms([christmas[0]!, christmas[1]!])).toEqual([
      [null, true],
      [null, false],
    ]);
    expect(listForms([emberSaturday[0]!, emberSaturday[1]!])).toEqual([
      ['forma longior', true],
      ['forma brevior', false],
    ]);
  });
});
