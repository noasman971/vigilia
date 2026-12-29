// Lancement par l'icône : la messe, l'office ou le chapelet, le dernier quitté, se rouvre ; un lien garde son écran.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Platform } from 'react-native';
import { ROSARY_STEPS } from '../src/devotions/rosary-steps';
import { SAMPLE_ROSARY } from '../test/devotions/rosary-sample';
import { notificationPort, resetReminders, touchReminder } from './support/companion-ports';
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
    ...{ rosary: 'rosaire', series: 'joyful', step: THIRD_DECADE_BEAD, savedAt: minutesAgo(minutes.rosary) },
    ...patch,
  };
  const mass = { date: '2026-12-23', massNumber: 1, blockId: 'introitus-1', part: 0 };
  preferences.set('rosary-place.v1', JSON.stringify(rosary));
  preferences.set('reading-position.v1', JSON.stringify({ ...mass, savedAt: minutesAgo(minutes.mass) }));
}

// En premier : la reprise ne se prend qu'une fois par lancement, et ce fichier n'en fait qu'un pour ses écrans.
it('le chapelet se rouvre à son grain ; « Retour » mène à l’accueil', async () => {
  keepPlaces({ rosary: 5, mass: 60 });
  await openApp('/');
  expect(screen).toHavePathname('/chapelet');
  expect(
    screen.getByRole('button', { name: 'Je vous salue, Marie, 4 sur 10, 3ᵉ mystère : La Nativité' }),
  ).toBeOnTheScreen();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Retour' }));
  expect(screen).toHavePathname('/');
  // Le jour, en haut et dans la carte du calendrier : l'accueil s'est dessiné, après la page vide du lancement.
  expect(screen.getAllByRole('header', { name: /^Feria IV/ })).toHaveLength(2);
});

describe('l’adresse donnée au routeur', () => {
  type Redirect = (event: { readonly path: string; readonly initial: boolean }) => unknown;

  afterEach(() => jest.restoreAllMocks());

  type Launch = { readonly redirect: Redirect; readonly takeAtHome: () => unknown };

  /** Un lancement neuf : ses modules sont rechargés, les préférences restent celles du téléphone. */
  function launchOn(os: 'ios' | 'android', minutes: Minutes, patch: object = {}): Launch {
    keepPlaces(minutes, patch);
    // Hors du bloc isolé : React Native ne charge `Platform` qu'à sa première lecture, une fois ce bloc fini.
    jest.replaceProperty(Platform, 'OS', os);
    let launched: Launch = { redirect: () => null, takeAtHome: () => null };
    jest.isolateModules(() => {
      jest.doMock('../src/preferences/store', () => ({ preferences }));
      jest.doMock('../src/reminders/notification-port', () => ({ notificationPort }));
      launched = {
        redirect: jest.requireActual('../src/app/+native-intent').redirectSystemPath,
        takeAtHome: jest.requireActual('../src/navigation/launch-resume').takeLaunchResume,
      };
    });
    return launched;
  }

  const launch = (minutes: Minutes, patch: object = {}) => launchOn('ios', minutes, patch).redirect;

  it('la plus récente des places se reprend, une seule fois', () => {
    const redirect = launch({ rosary: 5, mass: 60 });
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('/chapelet');
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
    expect(launch({ rosary: 60, mass: 5 })({ path: '', initial: true })).toBe(
      '/messe?date=2026-12-23&messe=1',
    );
  });

  it('le chapelet de la Miséricorde se rouvre à son adresse, pas au Rosaire', () => {
    const redirect = launch({ rosary: 5, mass: 60 }, { rosary: 'misericorde' });
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('/chapelet?chapelet=misericorde');
  });

  it('l’office, quitté en dernier, se rouvre', () => {
    const place = { date: '2026-12-23', hour: 'compline', blockId: 'hymn-1', part: 0 };
    preferences.set('hour-place.v1', JSON.stringify({ ...place, savedAt: minutesAgo(2) }));
    expect(launch({ rosary: 5, mass: 60 })({ path: 'vigilia:///', initial: true })).toBe('/office');
  });

  it('sur Android, la messe et l’office passent par l’accueil, une seule fois ; le chapelet l’a déjà derrière lui', () => {
    const mass = launchOn('android', { rosary: 60, mass: 5 });
    expect(mass.redirect({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
    expect(mass.takeAtHome()).toEqual({ kind: 'mass', date: '2026-12-23', massNumber: 1 });
    expect(mass.takeAtHome()).toBeNull();

    const rosary = launchOn('android', { rosary: 5, mass: 60 });
    expect(rosary.redirect({ path: 'vigilia:///', initial: true })).toBe('/chapelet');
    expect(rosary.takeAtHome()).toBeNull();

    const place = { date: '2026-12-23', hour: 'compline', blockId: 'hymn-1', part: 0 };
    preferences.set('hour-place.v1', JSON.stringify({ ...place, savedAt: minutesAgo(2) }));
    const office = launchOn('android', { rosary: 5, mass: 60 });
    expect(office.redirect({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
    expect(office.takeAtHome()).toEqual({ kind: 'office' });
  });

  it('un rappel touché passe avant le chapelet quitté, une seule fois', () => {
    resetReminders();
    touchReminder('novena:n1:2026-12-23', { kind: 'novena', novena: 'n1' });
    const { redirect } = launchOn('ios', { rosary: 5, mass: 60 });
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('/neuvaine/n1');
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
    // Quelle que soit l'adresse par laquelle le téléphone ouvre l'app.
    touchReminder('daily:reminder-1', { kind: 'angelus' });
    const onAndroid = launchOn('android', { rosary: 5, mass: 60 });
    expect(onAndroid.redirect({ path: 'vigilia://autre', initial: true })).toBe('/angelus');
    expect(onAndroid.takeAtHome()).toBeNull();
  });

  it('sur Android, un lien garde son écran : rien ne se reprend ensuite à l’accueil', () => {
    const { redirect, takeAtHome } = launchOn('android', { rosary: 60, mass: 5 });
    expect(redirect({ path: '/calendrier', initial: true })).toBe('/calendrier');
    expect(takeAtHome()).toBeNull();
  });

  it('un lien garde son écran, et les places périmées s’effacent quand même', () => {
    const redirect = launch({ rosary: 181, mass: 181 });
    expect(redirect({ path: '/calendrier', initial: true })).toBe('/calendrier');
    const keys = ['rosary-place.v1', 'reading-position.v1'];
    expect(keys.map((key) => preferences.get(key))).toEqual([null, null]);
  });
});
