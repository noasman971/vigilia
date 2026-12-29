// Gravures des mystères : chacun la sienne, et chaque série sa couleur.
import { expect, test } from 'vitest';
import { DECADES, MYSTERY_SERIES } from '../../../src/devotions/rosary-steps.ts';
import { selectMysteryPicture, SERIES_INKS } from '../../../src/screens/rosary/mystery-pictures.ts';

test('vingt mystères, vingt gravures : aucune ne sert deux fois', () => {
  const pictures = MYSTERY_SERIES.flatMap((series) =>
    DECADES.map((decade) => selectMysteryPicture(series, decade)),
  );
  expect(new Set(pictures).size).toBe(20);
});

test('chaque série se reconnaît à sa couleur', () => {
  expect(new Set(Object.values(SERIES_INKS)).size).toBe(4);
});
