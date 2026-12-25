// Un lien touché pendant le démarrage. Un seul test ouvre l'app dans ce fichier : l'écoute ne vaut que pour un lancement.
import { act } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { DeviceEventEmitter, Linking } from 'react-native';
import { DELIVERED, openApp, takePhone } from './support/phone';

// Sous Jest, aucune adresse ne s'annonce. Ici, l'app et le routeur les reçoivent comme sur le téléphone.
for (const linking of [Linking, jest.requireMock<typeof Linking>('expo-linking')]) {
  jest
    .spyOn(linking, 'addEventListener')
    .mockImplementation((type, listener) => DeviceEventEmitter.addListener(type, listener));
}

const receive = (url: string) => act(async () => void DeviceEventEmitter.emit('url', { url }));

it('un lien touché pendant l’installation des textes ouvre son écran quand elle est finie', async () => {
  const phone = takePhone();
  let finishDelivery = () => {};
  phone.ports.embedded.fetch = () =>
    new Promise((resolve) => {
      finishDelivery = () => {
        phone.cached = DELIVERED;
        resolve();
      };
    });
  await openApp();
  await receive('vigilia:///priere/te-deum');
  await receive('vigilia:///');
  expect(screen.queryByRole('tab')).toBeNull();
  await act(() => finishDelivery());
  expect(screen).toHavePathname('/priere/te-deum');
  // Ensuite, le routeur écoute seul.
  await receive('vigilia:///calendrier');
  expect(screen).toHavePathname('/calendrier');
});
