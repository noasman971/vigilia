// Ce que montre l'app sous le doigt : jamais une autre couleur, et rien du tout quand on fait défiler la page.
import { act, fireEvent, render, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SettingsProvider } from '../src/preferences/settings-context';
import type { AppSettings } from '../src/preferences/settings';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { PrayerMetricsProvider } from '../src/prayer-text/prayer-metrics';
import { ChapterFlow } from '../src/screens/bible/chapter-flow';
import { AppThemeProvider } from '../src/theme/app-theme';
import { AppText } from '../src/ui/app-text';
import { Touchable } from '../src/ui/touchable';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

type HostElement = ReturnType<typeof screen.getByText>;

const readStyle = (element: HostElement) => StyleSheet.flatten(element.props.style as ViewStyle);
const wait = (milliseconds: number) => act(async () => void jest.advanceTimersByTime(milliseconds));
/** Assez pour l'effet, pas pour un appui long. */
const HELD = 400;
const EVENT = { persist: () => undefined, nativeEvent: { pageX: 0, pageY: 0 } };
/** Le doigt se pose, et y reste. */
const touch = (element: HostElement) =>
  fireEvent(element, 'responderGrant', { ...EVENT, currentTarget: { measure: () => undefined } });
const lift = (element: HostElement) => fireEvent(element, 'responderRelease', EVENT);
/** La page défile : elle reprend le geste. */
const scroll = (element: HostElement) => fireEvent(element, 'responderTerminate', EVENT);

const SCREEN = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};
const renderInApp = (children: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={SCREEN}>
      <SettingsProvider>
        <AppThemeProvider>{children}</AppThemeProvider>
      </SettingsProvider>
    </SafeAreaProvider>,
  );

describe.each<AppSettings['theme']>(['light', 'dark', 'church'])('thème « %s »', (theme) => {
  beforeEach(() => createSettingsSession(preferences).update({ theme }));

  it.each([
    ['button', 'Prières'],
    ['tab', 'Messe'],
  ] as const)('sous le doigt, %s « %s » garde son fond, et ses mots leur couleur', async (role, name) => {
    await openApp('/decouvrir');
    const element = screen.getByRole(role, { name });
    const [rest, words] = [readStyle(element), readStyle(screen.getByText(name))];
    await touch(element);
    await wait(HELD);
    const pressed = readStyle(element);
    expect(pressed).toEqual({ ...rest, opacity: 0.75 });
    if (role === 'button') expect(pressed?.backgroundColor).toMatch(/^#/);
    expect(readStyle(screen.getByText(name))).toEqual(words);
  });
});

describe('une touche', () => {
  const openTouchable = async (style?: ViewStyle) => {
    const onPress = jest.fn();
    await renderInApp(
      <Touchable accessibilityLabel="Essai" style={style} onPress={onPress}>
        <Text>Essai</Text>
      </Touchable>,
    );
    return { element: screen.getByRole('button', { name: 'Essai' }), onPress };
  };

  it('ne montre rien quand le doigt fait défiler la page', async () => {
    const { element, onPress } = await openTouchable();
    const rest = readStyle(element);
    await touch(element);
    await wait(100);
    expect(readStyle(element)).toEqual(rest);
    await scroll(element);
    await wait(HELD);
    expect(readStyle(element)).toEqual(rest);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('répond dès que le doigt se lève, sans attendre l’effet', async () => {
    const { element, onPress } = await openTouchable();
    await touch(element);
    await wait(20);
    await lift(element);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('baisse l’opacité qu’elle a déjà, sans la remplacer', async () => {
    const { element } = await openTouchable({ opacity: 0.4 });
    await touch(element);
    await wait(HELD);
    expect(readStyle(element)?.opacity).toBeCloseTo(0.3);
  });

  it('garde le cadre du clavier sous le doigt', async () => {
    const { element } = await openTouchable();
    await fireEvent(element, 'focus');
    await touch(element);
    await wait(HELD);
    expect(readStyle(element)).toMatchObject({ outlineStyle: 'solid', opacity: 0.75 });
  });
});

it('toucher une tuile l’ouvre', async () => {
  await openApp('/decouvrir');
  await userEvent.setup().press(screen.getByRole('button', { name: 'Prières' }));
  expect(screen.getByRole('header', { name: 'Prières' })).toBeOnTheScreen();
});

/** iOS couvre de gris un texte qui se touche, sauf s'il porte `suppressHighlighting`. */
describe('un texte qui se touche', () => {
  const expectNoGrey = (element: HostElement) => expect(element.props.suppressHighlighting).toBe(true);

  const openFlow = async () => {
    const props: ComponentProps<typeof ChapterFlow> = {
      verses: [
        { number: 2, text: 'Verset deux.', endsParagraph: false },
        { number: 3, text: 'Verset trois.', endsParagraph: true },
      ],
      ...{ language: 'fr', isFirst: false, commented: new Set([3]) },
      ...{ chosen: new Set<number>(), colors: new Map(), noted: new Set<number>() },
      ...{ onToggle: jest.fn(), onComment: jest.fn() },
    };
    await renderInApp(
      <PrayerMetricsProvider columnWidth={340} marginIn={20}>
        <ChapterFlow {...props} />
      </PrayerMetricsProvider>,
    );
    return props;
  };

  it('un verset ne devient pas gris, et se choisit toujours', async () => {
    const { onToggle } = await openFlow();
    expectNoGrey(screen.getByText(/Verset trois/));
    await userEvent.setup().press(screen.getByText(/Verset trois/));
    expect(onToggle).toHaveBeenCalledWith(3);
  });

  it('la bulle d’un commentaire garde ses couleurs sous le doigt, et l’ouvre toujours', async () => {
    const { onComment } = await openFlow();
    const bubble = screen.getByRole('button', { name: 'Commentaire du verset 3' });
    // Une vraie touche, posée dans le texte : iOS ne grise que les textes.
    expect(bubble.type).toBe('View');
    const rest = readStyle(bubble);
    await touch(bubble);
    await wait(HELD);
    expect(readStyle(bubble)).toEqual({ ...rest, opacity: 0.75 });
    await scroll(bubble);
    expect(onComment).not.toHaveBeenCalled();
    await userEvent.setup().press(bubble);
    expect(onComment).toHaveBeenCalledWith(3);
  });

  it('un titre qui répond à un appui long ne devient pas gris', async () => {
    const onLongPress = jest.fn();
    await renderInApp(
      <AppText type="part" onLongPress={onLongPress}>
        Introït
      </AppText>,
    );
    expectNoGrey(screen.getByText('Introït'));
    await userEvent.setup().longPress(screen.getByText('Introït'));
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });
});
