import { expect, test } from 'vitest';
import { formatCelebrationLink, nameCelebrationOf } from '../../src/liturgy/celebration-name.ts';

test('le bouton du jour nomme la messe, ou l’office du Vendredi et du Samedi saints', () => {
  const link = (day: Parameters<typeof nameCelebrationOf>[0]) =>
    formatCelebrationLink(nameCelebrationOf(day));
  expect(link({ masses: [{ isFullText: false }], dayOfWeek: 5 })).toBe('Messe du jour');
  expect(link({ masses: [], dayOfWeek: 0 })).toBe('Messe du jour');
  expect(link({ masses: [{ isFullText: true }], dayOfWeek: 5 })).toBe('Action liturgique');
  expect(link({ masses: [{ isFullText: true }], dayOfWeek: 6 })).toBe('Vigile pascale');
  expect(link(null)).toBe('Messe du jour');
});
