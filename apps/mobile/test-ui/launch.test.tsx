// Lancement par l'icône : la messe, l'office ou le chapelet, le dernier quitté, se rouvre ; un lien garde son écran.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { ROSARY_STEPS } from '../src/devotions/rosary-steps';
import { SAMPLE_ROSARY } from '../test/devotions/rosary-sample';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary: SAMPLE_ROSARY },
  ...{ rows: { all: () => [] }, close: () => undefined },
});

beforeEach(() => void takeReadyPhone());

type Minutes = { readonly rosary: number; readonly mass: number };

const minutesAgo = (minutes: number) => Date.now() - minutes * 60_000;

/** Un *Ave* de la troisième dizaine. */
const THIRD_DECADE_BEAD = ROSARY_STEPS.simple.findIndex(
  (step) => step.kind === 'prayer' && step.decade === 3 && step.count?.rank === 4,
);

/** Garde un chapelet à la troisième dizaine et une messe du jour, quittés il y a tant de minutes. */
function keepPlaces(minutes: Minutes, patch: object = {}) {
  const rosary = {
    ...{ form: 'simple', series: 'joyful', step: THIRD_DECADE_BEAD, savedAt: minutesAgo(minutes.rosary) },
    ...patch,
  };
  const mass = { date: '2026-12-23', massNumber: 1, blockId: 'introitus-1', part: 0 };
  preferences.set('rosary-place.v1', JSON.stringify(rosary));
  preferences.set('reading-position.v1', JSON.stringify({ ...mass, savedAt: minutesAgo(minutes.mass) }));
}

// En premier : la reprise ne se prend qu'une fois par lancement, et ce fichier n'en fait qu'un pour ses écrans.
it('dans Expo Go, le chapelet se rouvre à son grain ; « Retour » mène à l’accueil', async () => {
  keepPlaces({ rosary: 5, mass: 60 });
  await openApp('/');
  expect(screen).toHavePathname('/chapelet');
  expect(screen.getByRole('button', { name: 'Ave, 4 sur 10, troisième dizaine' })).toBeOnTheScreen();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Retour' }));
  expect(screen).toHavePathname('/');
  // Le jour, en haut et dans la carte du calendrier : l'accueil s'est dessiné, après la page vide du lancement.
  expect(screen.getAllByRole('header', { name: /^Feria IV/ })).toHaveLength(2);
});

describe('dans l’app installée', () => {
  type Redirect = (event: { readonly path: string; readonly initial: boolean }) => unknown;

  /** Un lancement neuf : ses modules sont rechargés, les préférences restent celles du téléphone. */
  function launch(minutes: Minutes, patch: object = {}): Redirect {
    keepPlaces(minutes, patch);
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

  it('le chapelet de la Miséricorde se rouvre à son adresse, pas au Rosaire', () => {
    const redirect = launch({ rosary: 5, mass: 60 }, { form: 'mercy' });
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('/chapelet?forme=mercy');
  });

  it('l’office, quitté en dernier, se rouvre', () => {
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
