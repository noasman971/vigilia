// L'app construite sans aucun texte de la bibliothèque : rien de français à lire, donc rien à écouter, et rien de cassé.
import { screen } from 'expo-router/testing-library';
import { FRENCH_VOICE, LATIN_VOICE, phoneVoice, takeSilentPhone } from './support/fake-speech';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary: null },
  ...{ rows: { all: () => [] }, close: () => undefined },
});
beforeEach(() => {
  takeReadyPhone();
  takeSilentPhone();
});

const queryListen = () => screen.queryByRole('button', { name: 'Écouter' });

it.each(['/bible', '/evangile', '/angelus', '/moment/matin', '/priere/salve-regina'])(
  '%s : pas de bouton sans voix latine',
  async (address) => {
    await openApp(address);
    expect(queryListen()).toBeNull();
  },
);

it('le psautier latin s’écoute avec une voix latine', async () => {
  phoneVoice.voices = [FRENCH_VOICE, LATIN_VOICE];
  await openApp('/bible');
  expect(queryListen()).toBeOnTheScreen();
});

it('un livre absent le dit, sans bouton', async () => {
  await openApp('/livre/bateau/1.1');
  expect(queryListen()).toBeNull();
});
