import { describe, expect, test, vi } from 'vitest';
import type { PreferencesStore } from '../../../src/preferences/store.ts';
import { toggleChurchTheme } from '../../../src/screens/today/church-theme.ts';

function createStore(): PreferencesStore {
  const values = new Map<string, string>();
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
    clear: () => values.clear(),
  };
}

describe('toggleChurchTheme', () => {
  test('revient au thème quitté', () => {
    const store = createStore();
    for (const theme of ['light', 'dark', 'system'] as const) {
      expect(toggleChurchTheme(theme, store)).toBe('church');
      expect(toggleChurchTheme('church', store)).toBe(theme);
    }
  });

  test('« Église » choisi dans les réglages : retour au thème du téléphone', () => {
    expect(toggleChurchTheme('church', createStore())).toBe('system');
  });

  test('une valeur gardée fausse, ou « Église » lui-même, ne bloque pas dans ce thème', () => {
    const store = createStore();
    toggleChurchTheme('dark', store);
    const key = 'theme-before-church.v1';
    store.set(key, '"church"');
    expect(toggleChurchTheme('church', store)).toBe('system');
    store.set(key, '"sepia"');
    expect(toggleChurchTheme('church', store)).toBe('system');
  });

  test('un stockage en panne n’empêche pas de baisser la lumière', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken: PreferencesStore = {
      ...createStore(),
      set: () => {
        throw new Error('plein');
      },
    };
    expect(toggleChurchTheme('light', broken)).toBe('church');
    warn.mockRestore();
  });
});
