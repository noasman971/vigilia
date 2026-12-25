// Écran allumé pendant la prière : tant que la page est devant, et seulement si le réglage le demande.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockActivate = jest.fn();
const mockDeactivate = jest.fn();
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async (tag: string) => void mockActivate(tag),
  deactivateKeepAwake: async (tag: string) => void mockDeactivate(tag),
}));

beforeEach(() => void takeReadyPhone());

it('la messe garde l’écran allumé, et le rend en changeant d’onglet', async () => {
  const user = userEvent.setup();
  await openApp('/messe');
  expect(mockActivate.mock.calls).toEqual([['lecture']]);
  expect(mockDeactivate).not.toHaveBeenCalled();
  // La page reste montée derrière l'autre onglet : c'est l'écran affiché qui compte.
  await user.press(screen.getByRole('tab', { name: 'Prières' }));
  expect(mockDeactivate.mock.calls).toEqual([['lecture']]);
  expect(mockActivate).toHaveBeenCalledTimes(1);
});

it('réglage éteint : l’écran s’éteint comme d’habitude', async () => {
  createSettingsSession(preferences).update({ keepAwake: false });
  await openApp('/messe');
  expect(screen).toHavePathname('/messe');
  expect(mockActivate).not.toHaveBeenCalled();
});
