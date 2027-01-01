// Un réglage touché : la commande répond d'abord, la page suit, et seul ce qu'il change se redessine.
import { act, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { WindowSize } from '../src/layout/screen-shape';
import { PrayerMetricsProvider, usePrayerMetrics } from '../src/prayer-text/prayer-metrics';
import { SettingsProvider, useSettingControls, useSettings } from '../src/preferences/settings-context';
import { AppThemeProvider } from '../src/theme/app-theme';
import { takeReadyPhone } from './support/phone';

const mockPhone: WindowSize = { width: 390, height: 844, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

beforeEach(() => void takeReadyPhone());

let controls: ReturnType<typeof useSettingControls>;
const change = (patch: Parameters<typeof controls.updateSettings>[0]) =>
  act(async () => controls.updateSettings(patch));

it('la commande touchée change d’abord, la page ensuite', async () => {
  const seen: { readonly control: boolean; readonly page: boolean }[] = [];
  function Both() {
    controls = useSettingControls();
    seen.push({ control: controls.settings.showRubrics, page: useSettings().settings.showRubrics });
    return null;
  }
  await render(
    <SettingsProvider>
      <Both />
    </SettingsProvider>,
  );
  expect(seen).toEqual([{ control: true, page: true }]);
  await change({ showRubrics: false });
  expect(seen.slice(1)).toEqual([
    { control: false, page: true },
    { control: false, page: false },
  ]);
});

describe('la taille des textes', () => {
  const sizes: number[] = [];
  function Reader() {
    sizes.push(usePrayerMetrics().size);
    return null;
  }
  const reader = <Reader />;
  function Page({ children }: { readonly children: ReactNode }) {
    controls = useSettingControls();
    return (
      <PrayerMetricsProvider columnWidth={320} marginIn={24}>
        {children}
      </PrayerMetricsProvider>
    );
  }
  beforeEach(() => void (sizes.length = 0));

  it('un autre réglage ne la redit pas ; la taille, si', async () => {
    await render(
      <SettingsProvider>
        <AppThemeProvider>
          <Page>{reader}</Page>
        </AppThemeProvider>
      </SettingsProvider>,
    );
    expect(sizes).toHaveLength(1);
    await change({ showRubrics: false });
    await change({ keepAwake: false });
    expect(sizes).toHaveLength(1);
    await change({ prayerSize: 28 });
    expect(sizes).toHaveLength(2);
    expect(sizes[1]).toBeGreaterThan(sizes[0]!);
  });
});
