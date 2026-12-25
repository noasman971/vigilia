// Lancement par l'icône : la messe, l'office ou le chapelet, le dernier quitté, se rouvre ; un lien garde son écran.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

const minutesAgo = (minutes: number) => Date.now() - minutes * 60_000;

/** Garde un chapelet à la troisième dizaine et une messe du jour, quittés il y a tant de minutes. */
function keepPlaces(minutes: { readonly rosary: number; readonly mass: number }) {
  const rosary = { form: 'decades-only', series: 'joyful', step: 30, savedAt: minutesAgo(minutes.rosary) };
  const mass = { date: '2026-12-23', massNumber: 1, blockId: 'introitus-1', part: 0 };
  preferences.set('rosary-place.v1', JSON.stringify(rosary));
  preferences.set('reading-position.v1', JSON.stringify({ ...mass, savedAt: minutesAgo(minutes.mass) }));
}

// En premier : la reprise ne se prend qu'une fois par lancement, et ce fichier n'en fait qu'un pour ses écrans.
it('dans Expo Go, le chapelet se rouvre à son grain ; « Retour » mène à Aujourd’hui', async () => {
  keepPlaces({ rosary: 5, mass: 60 });
  await openApp('/');
  expect(screen).toHavePathname('/chapelet');
  expect(screen.getByRole('button', { name: /troisième dizaine$/ })).toBeOnTheScreen();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Retour' }));
  expect(screen).toHavePathname('/');
  expect(screen.getByRole('header', { name: /^Feria IV/ })).toBeOnTheScreen();
});

describe('dans l’app installée', () => {
  type Redirect = (event: { readonly path: string; readonly initial: boolean }) => unknown;

  /** Un lancement neuf : ses modules sont rechargés, les préférences restent celles du téléphone. */
  function launch(minutes: { readonly rosary: number; readonly mass: number }): Redirect {
    keepPlaces(minutes);
    let redirect: Redirect = () => null;
    jest.isolateModules(() => {
      jest.doMock('../src/preferences/store', () => ({ preferences }));
      redirect = jest.requireActual('../src/app/+native-intent').redirectSystemPath;
    });
    return redirect;
  }

  it('la plus récente des places se reprend, une seule fois', () => {
    const redirect = launch({ rosary: 5, mass: 60 });
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('/chapelet');
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
    expect(launch({ rosary: 60, mass: 5 })({ path: '', initial: true })).toBe(
      '/messe?date=2026-12-23&messe=1',
    );
  });

  it('l’office, quitté en dernier, se rouvre à son onglet', () => {
    const place = { date: '2026-12-23', hour: 'compline', blockId: 'hymn-1', part: 0 };
    preferences.set('hour-place.v1', JSON.stringify({ ...place, savedAt: minutesAgo(2) }));
    expect(launch({ rosary: 5, mass: 60 })({ path: 'vigilia:///', initial: true })).toBe('/office');
  });

  it('un lien garde son écran, et les places périmées s’effacent quand même', () => {
    const redirect = launch({ rosary: 181, mass: 181 });
    expect(redirect({ path: '/calendrier', initial: true })).toBe('/calendrier');
    const keys = ['rosary-place.v1', 'reading-position.v1'];
    expect(keys.map((key) => preferences.get(key))).toEqual([null, null]);
  });
});
