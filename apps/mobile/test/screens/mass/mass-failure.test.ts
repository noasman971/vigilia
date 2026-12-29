// Une messe qui ne se prépare pas : l'écran garde ce qui se calcule, et le détail ne dit rien des prières.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AppEngine } from '../../../src/liturgy/engine.ts';
import { readMassContent, type MassSources } from '../../../src/screens/mass/mass-content.ts';
import { SETTINGS } from './mass-fixtures.ts';

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

test('un jour qui ne se calcule pas rend une panne, sans tête', () => {
  const engine = {
    day: () => {
      throw new Error('panne');
    },
  } as unknown as AppEngine;
  const sources = { engine } as MassSources;
  const followed = { requestedDate: null, isToday: true, date: '2026-12-23', massNumber: null };
  expect(readMassContent(sources, followed, SETTINGS)).toMatchObject({ status: 'failed', heading: null });
});
