import { expect, test } from 'vitest';
import { isSamePlace } from '../../src/reading/line-place.ts';

test('une remise en page ne compte pas comme un déplacement', () => {
  const place = { blockId: 'canon-12', part: 0.5 };
  expect(isSamePlace(place, { blockId: 'canon-12', part: 0.51 })).toBe(true);
  expect(isSamePlace(place, { blockId: 'canon-12', part: 0.6 })).toBe(false);
  expect(isSamePlace(place, { blockId: 'canon-13', part: 0.5 })).toBe(false);
  expect(isSamePlace(null, place)).toBe(false);
});
