// Ce qu'un réglage redessine : les textes qu'il change, pas les autres. Dans l'app, le compilateur de React garde les mêmes
// fonctions d'un dessin à l'autre ; ici, le test les garde lui-même.
import { act, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { PrayerMetricsProvider, usePrayerMetrics } from '../src/prayer-text/prayer-metrics';
import { SettingsProvider, useSettings } from '../src/preferences/settings-context';
import { TextBlock } from '../src/reading/text-block';
import { AppThemeProvider } from '../src/theme/app-theme';
import { takeReadyPhone } from './support/phone';

const mockPhone: WindowSize = { width: 390, height: 844, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

type Block = { readonly id: string; readonly runs: readonly { readonly text: string }[] };

const press = {
  onStartShouldSetResponder: () => true,
  onResponderGrant: () => undefined,
  onResponderRelease: () => undefined,
};
const makeBlock = (text: string): Block => ({ id: 'introit-1', runs: [{ text }] });

beforeEach(() => void takeReadyPhone());

describe('un bloc de la page', () => {
  const draw = jest.fn(({ runs }: Block) => <Text>{runs.map(({ text }) => text).join('')}</Text>);
  beforeEach(() => draw.mockClear());

  it('refait à l’identique, il ne se redessine pas', async () => {
    await render(<TextBlock block={makeBlock('Lorem ipsum.')} render={draw} press={press} />);
    await screen.rerender(<TextBlock block={makeBlock('Lorem ipsum.')} render={draw} press={press} />);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('un mot change : il se redessine', async () => {
    await render(<TextBlock block={makeBlock('Lorem ipsum.')} render={draw} press={press} />);
    await screen.rerender(<TextBlock block={makeBlock('Lorem dolor.')} render={draw} press={press} />);
    expect(screen.getByText('Lorem dolor.')).toBeOnTheScreen();
    expect(screen.queryByText('Lorem ipsum.')).toBeNull();
  });

  it('un autre dessin ou un autre geste : il se redessine aussi', async () => {
    const block = makeBlock('Lorem ipsum.');
    await render(<TextBlock block={block} render={draw} press={press} />);
    await screen.rerender(<TextBlock block={block} render={draw} press={{ ...press }} />);
    expect(draw).toHaveBeenCalledTimes(2);
    const other = jest.fn(() => <Text>Autrement</Text>);
    await screen.rerender(<TextBlock block={block} render={other} press={press} />);
    expect(screen.getByText('Autrement')).toBeOnTheScreen();
  });
});

describe('la taille des textes', () => {
  const sizes: number[] = [];
  function Reader() {
    sizes.push(usePrayerMetrics().size);
    return null;
  }
  const reader = <Reader />;
  let change: ReturnType<typeof useSettings>['updateSettings'];
  function Page({ children }: { readonly children: ReactNode }) {
    change = useSettings().updateSettings;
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
    await act(async () => change({ showRubrics: false }));
    await act(async () => change({ keepAwake: false }));
    expect(sizes).toHaveLength(1);
    await act(async () => change({ prayerSize: 28 }));
    expect(sizes).toHaveLength(2);
    expect(sizes[1]).toBeGreaterThan(sizes[0]!);
  });
});
