import { describe, expect, it } from 'vitest';
import {
  describeWindowTheme,
  prepareStartup,
  type StartupDevice,
  type ThemeChoice,
  type WindowTheme,
} from '../../src/theme/startup.ts';
import { COLORS, type ThemeName } from '../../src/theme/tokens.ts';

describe('describeWindowTheme', () => {
  it.each<[ThemeChoice, ThemeName, WindowTheme['colorScheme'], WindowTheme['statusBarInk']]>([
    ['light', 'light', 'light', 'dark'],
    ['dark', 'dark', 'dark', 'light'],
    ['church', 'church', 'dark', 'light'],
    ['system', 'light', 'auto', 'dark'],
    ['system', 'dark', 'auto', 'light'],
  ])('réglage %s, thème %s : mode %s, encre %s', (choice, shown, colorScheme, statusBarInk) => {
    expect(describeWindowTheme(choice, shown)).toEqual({
      background: COLORS[shown].background,
      colorScheme,
      statusBarInk,
    });
  });
});

describe('prepareStartup', () => {
  /** Téléphone simulé : note chaque demande, dans l'ordre. */
  function recordStartup(choice: ThemeChoice, isPhoneDark: boolean) {
    const calls: unknown[] = [];
    const device: StartupDevice = {
      keepSplashScreen: () => void calls.push('splash'),
      readThemeChoice: () => (calls.push('réglages'), choice),
      resolveTheme: (theme) => (theme !== 'system' ? theme : isPhoneDark ? 'dark' : 'light'),
      paintWindow: (window) => void calls.push(window),
    };
    prepareStartup(device);
    return calls;
  }

  it("garde l'écran de démarrage avant de lire les réglages, puis peint la fenêtre", () => {
    expect(recordStartup('church', false)).toEqual([
      'splash',
      'réglages',
      { background: '#060301', colorScheme: 'dark', statusBarInk: 'light' },
    ]);
  });

  it('suit le téléphone sans lui imposer un mode', () => {
    expect(recordStartup('system', true).at(-1)).toEqual({
      background: COLORS.dark.background,
      colorScheme: 'auto',
      statusBarInk: 'light',
    });
  });
});
