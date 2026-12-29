// Écran allumé pendant la messe, l'office, le chapelet et une prière : tant que la page est devant, si le réglage le demande.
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

const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
/** L'app d'essai n'a pas de textes français : son chapelet ne s'ouvre qu'en latin, d'un appui. */
const prayInLatin = async (address: string) => {
  if (address === '/chapelet') await press('Prier en latin');
};

it.each(['/messe', '/office'])(
  '%s garde l’écran allumé, et le rend en changeant d’onglet',
  async (address) => {
    const user = userEvent.setup();
    await openApp(address);
    expect(mockActivate.mock.calls).toEqual([['lecture']]);
    expect(mockDeactivate).not.toHaveBeenCalled();
    // La page reste montée derrière l'autre onglet : c'est l'écran affiché qui compte.
    await user.press(screen.getByRole('tab', { name: 'Accueil' }));
    expect(mockDeactivate.mock.calls).toEqual([['lecture']]);
    expect(mockActivate).toHaveBeenCalledTimes(1);
  },
);

it.each(['/chapelet', '/priere/salve-regina'])('%s aussi, et le rend en revenant', async (address) => {
  await openApp('/prieres');
  await press(address === '/chapelet' ? 'Chapelet' : 'Salve Regina');
  await prayInLatin(address);
  expect(screen).toHavePathname(address);
  expect(mockActivate).toHaveBeenCalledTimes(1);
  expect(mockDeactivate).not.toHaveBeenCalled();
  await press('Retour');
  expect(screen).toHavePathname('/prieres');
  // La même étiquette : rendre celle d'un autre écran laisserait celui-ci allumé.
  expect(mockDeactivate.mock.calls).toEqual(mockActivate.mock.calls);
});

it('/evangile aussi, et le rend en revenant à l’accueil', async () => {
  await openApp('/evangile');
  expect(screen).toHavePathname('/evangile');
  expect(mockActivate).toHaveBeenCalledTimes(1);
  expect(mockDeactivate).not.toHaveBeenCalled();
  await press('Retour');
  expect(screen).toHavePathname('/');
  expect(mockDeactivate.mock.calls).toEqual(mockActivate.mock.calls);
});

it.each(['/messe', '/office', '/evangile', '/chapelet', '/priere/salve-regina'])(
  'réglage éteint, %s : l’écran s’éteint comme d’habitude',
  async (address) => {
    createSettingsSession(preferences).update({ keepAwake: false });
    const place = { form: 'latin', series: 'joyful', step: 4, savedAt: Date.now() - 1000 };
    preferences.set('rosary-place.v1', JSON.stringify(place));
    await openApp(address);
    await prayInLatin(address);
    expect(screen).toHavePathname(address);
    expect(mockActivate).not.toHaveBeenCalled();
  },
);
