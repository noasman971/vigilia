// L'évangile du jour sans aucun texte de la bibliothèque : le latin de la base, entier, et rien qui dise un manque.
import { screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { FONT } from '../src/theme/typography';
import { openApp, preferences, takeReadyPhone } from './support/phone';

/** À 100 % : à la taille des autres tests, 200 %, une lettrine n'est qu'une initiale en gras. */
const mockPhone: WindowSize = { width: 390, height: 844, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

beforeEach(() => void takeReadyPhone());

it.each(['both', 'latin', 'french'] as const)(
  'langue « %s » : la fête, l’annonce, la lettrine',
  async (language) => {
    createSettingsSession(preferences).update({ language });
    await openApp('/evangile');
    expect(screen.getByRole('header', { name: 'Feria IV infra Hebdomadam IV Adventus' })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Sequ[eé]ntia signe de croix sancti Evang[eé]lii/)).toBeOnTheScreen();
    expect(screen.getByText('Saint Luc 3, 1-6')).toBeOnTheScreen();
    const capitals = screen
      .getAllByText(/^\p{Lu}$/u, { includeHiddenElements: true })
      .filter(({ props }) => StyleSheet.flatten(props.style).fontFamily === FONT.capital);
    expect(capitals).toHaveLength(1);
    expect(screen.queryByRole('radio', { name: /^Langue/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Voir dans la Bible' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Suivre la messe' })).toBeOnTheScreen();
  },
);
