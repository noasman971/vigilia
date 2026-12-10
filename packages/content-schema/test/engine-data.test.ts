import { describe, expect, test } from 'vitest';
import { CALENDAR_SECTION_PATTERN } from '../src/index.ts';

describe('CALENDAR_SECTION_PATTERN', () => {
  test('prend les en-têtes du calendrier et toutes les sections de commémoraison', () => {
    for (const section of [
      'Rank',
      'Rule',
      'Officium',
      'Name',
      'Commemoratio',
      'Commemoratio 2',
      'Commemoratio Oratio',
      'Commemoratio4',
      'Commemoratio-Evodii',
    ]) {
      expect(CALENDAR_SECTION_PATTERN.test(section), section).toBe(true);
    }
  });

  test('laisse les autres sections, et respecte la casse', () => {
    for (const section of [
      'Oratio',
      'Rank1',
      'Ranking',
      'rank',
      'Rule ',
      'Lectio Commemoratio',
      'commemoratio',
    ]) {
      expect(CALENDAR_SECTION_PATTERN.test(section), section).toBe(false);
    }
  });
});
