// La messe montrée en dernier : une seule, et pour son jour seulement.
import { expect, test } from 'vitest';
import { findFollowedMassNumber, noteFollowedMass } from '../../../src/screens/mass/followed-mass.ts';

test('rend la dernière messe montrée, pour son jour seulement', () => {
  expect(findFollowedMassNumber('2026-12-25')).toBeNull();
  noteFollowedMass({ date: '2026-12-25', massNumber: 3 });
  expect(findFollowedMassNumber('2026-12-25')).toBe(3);
  expect(findFollowedMassNumber('2026-12-24')).toBeNull();
  noteFollowedMass({ date: '2026-12-24', massNumber: 1 });
  expect(findFollowedMassNumber('2026-12-25')).toBeNull();
});
