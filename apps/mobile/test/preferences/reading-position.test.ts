// Reprise de la lecture : même jour, moins de trois heures.
import { describe, expect, test } from 'vitest';
import {
  loadResumablePosition,
  parseReadingPosition,
  saveReadingPosition,
  type ReadingPosition,
} from '../../src/preferences/reading-position.ts';
import { createMemoryStore } from './memory-store.ts';

const HOUR = 3_600_000;
const SAVED_AT = 1_800_000_000_000;
const POSITION: ReadingPosition = {
  date: '2026-12-23',
  massNumber: 0,
  blockId: 'introitus-2',
  part: 0.25,
  savedAt: SAVED_AT,
};

function resumeAt(today: string, now: number) {
  const { store } = createMemoryStore();
  saveReadingPosition(store, POSITION);
  return loadResumablePosition(store, today, now);
}

describe('loadResumablePosition', () => {
  test('reprend jusqu’à trois heures, le même jour', () => {
    expect(resumeAt('2026-12-23', SAVED_AT)).toEqual(POSITION);
    expect(resumeAt('2026-12-23', SAVED_AT + 3 * HOUR - 1)).toEqual(POSITION);
  });

  test('ne reprend ni après trois heures, ni un autre jour, ni depuis le futur', () => {
    expect(resumeAt('2026-12-23', SAVED_AT + 3 * HOUR)).toBeNull();
    expect(resumeAt('2026-12-24', SAVED_AT + HOUR)).toBeNull();
    expect(resumeAt('2026-12-23', SAVED_AT - 1)).toBeNull();
  });

  test('rien de gardé : rien à reprendre', () => {
    expect(loadResumablePosition(createMemoryStore().store, '2026-12-23', SAVED_AT)).toBeNull();
  });
});

describe('parseReadingPosition', () => {
  test.each(Object.keys(POSITION))('refuse un enregistrement au champ « %s » faux', (key) => {
    expect(parseReadingPosition(POSITION)).toEqual(POSITION);
    expect(parseReadingPosition({ ...POSITION, [key]: null })).toBeNull();
  });

  test('refuse ce qui n’est pas un objet', () => {
    expect(parseReadingPosition(null)).toBeNull();
    expect(parseReadingPosition('2026-12-23')).toBeNull();
  });
});
