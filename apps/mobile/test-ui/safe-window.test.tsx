// Place où un écran écrit, téléphone tourné : l'encoche s'ôte une fois, que la fenêtre de React Native l'ait déjà ôtée
// (Expo Go sous Android) ou non. Mesures relevées sur un Pixel 9 (émulateur).
import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaFrameContext, SafeAreaInsetsContext, type Rect } from 'react-native-safe-area-context';
import { useSafeWindow } from '../src/layout/use-safe-window';

let mockWindow = { width: 0, height: 0, scale: 2.625, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const APP = {
  landscape: { x: 0, y: 0, width: 923, height: 411 },
  portrait: { x: 0, y: 0, width: 411, height: 923 },
};
const INSETS = {
  landscape: { top: 52, right: 0, bottom: 24, left: 54 },
  portrait: { top: 54, right: 0, bottom: 24, left: 0 },
};

/** Fenêtre vue par un écran quand React Native dit `window` et que l'app mesure `frame`. */
async function readWindow(window: { width: number; height: number }, frame: Rect, way: keyof typeof INSETS) {
  mockWindow = { ...mockWindow, ...window };
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <SafeAreaFrameContext.Provider value={frame}>
      <SafeAreaInsetsContext.Provider value={INSETS[way]}>{children}</SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
  const { result } = await renderHook(() => useSafeWindow(), { wrapper });
  return result.current;
}

it.each([
  ['déjà ôtées de la fenêtre (Expo Go)', { width: 869, height: 335 }],
  ['comprises dans la fenêtre', { width: 923, height: 411 }],
])('couché, encoche et barres %s : la même place', async (_, window) => {
  expect(await readWindow(window, APP.landscape, 'landscape')).toEqual({
    ...{ width: 869, height: 411, fontScale: 1 },
  });
});

it('debout, toute la largeur', async () => {
  const seen = await readWindow({ width: 411, height: 845 }, APP.portrait, 'portrait');
  expect(seen).toEqual({ width: 411, height: 923, fontScale: 1 });
});

it('avant la première mesure, la fenêtre de React Native', async () => {
  const seen = await readWindow({ width: 411, height: 845 }, { x: 0, y: 0, width: 0, height: 0 }, 'portrait');
  expect(seen).toEqual({ width: 411, height: 845, fontScale: 1 });
});
