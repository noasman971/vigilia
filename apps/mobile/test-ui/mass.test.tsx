// Écran de la messe, avec la vraie base : la tête, les feuilles, le choix d'une messe, la reprise au lancement.
import { act, fireEvent, userEvent, within } from '@testing-library/react-native';
import { screen, testRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, Platform } from 'react-native';
import { chooseDay } from '../src/liturgy/chosen-day';
import { loadResumablePosition, saveReadingPosition } from '../src/preferences/reading-position';
import * as massPage from '../src/screens/mass/mass-page';
import { openApp, preferences, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

const press = async (name: string | RegExp) => {
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name }));
};

const keepPlace = (minutesAgo: number) =>
  saveReadingPosition(preferences, {
    ...{ date: '2026-12-23', massNumber: 1, blockId: 'canon-title', part: 0 },
    savedAt: Date.now() - minutesAgo * 60_000,
  });

// En premier : l'app ne reprend qu'une fois par lancement, et ce fichier n'en fait qu'un.
it('sur Android, la reprise passe par l’accueil sans le montrer : « Retour » y mène', async () => {
  keepPlace(10);
  await openApp('/');
  expect(screen).toHavePathname('/messe');
  expect(screen).toHaveSearchParams({ date: '2026-12-23', messe: '1' });
  expect(screen.getByRole('button', { name: /^Parties, Canon/ })).toBeOnTheScreen();
  await act(() => testRouter.back());
  expect(screen).toHavePathname('/');
  expect(screen.getByRole('tab', { name: 'Accueil' })).toBeSelected();
  // Le jour, en haut et dans la carte du calendrier.
  expect(screen.getAllByRole('header', { name: 'Feria IV infra Hebdomadam IV Adventus' })).toHaveLength(2);
});

it('montre la page entière, de sa tête aux prières après la messe basse', async () => {
  await openApp('/messe');
  expect(screen.getByLabelText('Violet, deuxième classe. Sans Gloria ni Credo.')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: /^Introït/ })).toBeOnTheScreen();
  // La dernière partie : le second temps du montage est donc passé. Rien n'y est replié.
  expect(screen.getByRole('header', { name: /^Prières après la messe basse/ })).toBeOnTheScreen();
  expect(screen.getAllByLabelText(/Salve,? Reg[ií]na/i)[0]).toBeOnTheScreen();
});

it('l’accueil prépare la messe du jour quand le téléphone est libre : l’onglet la montre sans la refaire', async () => {
  const build = jest.spyOn(massPage, 'buildMassPage');
  await openApp('/');
  await act(async () => void jest.advanceTimersByTime(100));
  expect(build).toHaveBeenCalled();
  build.mockClear();
  await userEvent.setup().press(screen.getByRole('tab', { name: 'Messe' }));
  expect(screen.getByRole('header', { name: /^Introït/ })).toBeOnTheScreen();
  expect(build).not.toHaveBeenCalled();
  build.mockRestore();
});

it('« Parties » dit le propre, l’omis et la partie en cours ; un second appui sur l’onglet l’ouvre aussi', async () => {
  const user = userEvent.setup();
  await openApp('/messe');
  await user.press(screen.getByRole('tab', { name: 'Messe' }));
  expect(screen.getByRole('header', { name: 'Parties de la messe' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Introït/ })).toHaveTextContent(/propre/);
  expect(screen.getByRole('button', { name: /^Introït/ })).not.toBeSelected();
  expect(screen.getAllByText('pas aujourd’hui')).toHaveLength(2);
  expect(screen.getAllByText(/ici$/)).toHaveLength(1);
});

describe('en tête', () => {
  it('la mémoire et la préface du jour se lisent', async () => {
    // Le 25 décembre 2026 : la deuxième messe a la mémoire de sainte Anastasie.
    await openApp('/messe?date=2026-12-25&messe=2');
    expect(screen.getByText('Mémoire :')).toBeOnTheScreen();
    expect(screen.getByText(/Anastasi/)).toBeOnTheScreen();
    expect(screen.getByText('Préface :')).toBeOnTheScreen();
    expect(screen.getByText('de Nativitate Domini')).toBeOnTheScreen();
  });

  it('« Changer de date » ouvre le calendrier', async () => {
    await openApp('/messe');
    await press('Changer de date, ouvrir le calendrier');
    expect(screen).toHavePathname('/calendrier');
  });
});

describe('minuit', () => {
  const passMidnight = async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 23, 59, 59));
    // Le minuteur de l'app attendait depuis midi.
    await act(async () => void jest.advanceTimersByTime(12 * 3_600_000 + 60_000));
  };

  it('la messe d’un jour choisi à l’accueil reste sous les yeux ; quittée, elle rend la messe du jour', async () => {
    chooseDay('2026-12-25', '2026-12-23');
    await openApp('/messe');
    expect(screen.getByText('Vendredi 25 décembre 2026')).toBeOnTheScreen();
    await passMidnight();
    expect(screen.getByText('Vendredi 25 décembre 2026')).toBeOnTheScreen();
    const user = userEvent.setup();
    await user.press(screen.getByRole('tab', { name: 'Accueil' }));
    await user.press(screen.getByRole('tab', { name: 'Messe' }));
    expect(screen.queryByText('Vendredi 25 décembre 2026')).toBeNull();
    expect(screen.getByText('Jeudi 24 décembre 2026')).toBeOnTheScreen();
  });
});

it('Noël : choisir la deuxième messe ouvre sa page', async () => {
  const user = userEvent.setup();
  await openApp('/messe?date=2026-12-25');
  const list = () => within(screen.getByLabelText('Messes de ce jour')).getAllByRole('radio');
  expect(list()).toHaveLength(3);
  expect(list()[0]).toBeChecked();
  await user.press(list()[1]!);
  expect(screen).toHaveSearchParams({ date: '2026-12-25', messe: '2' });
  expect(list()[1]).toBeChecked();
});

it('après le choix d’une messe, et alors seulement, le lecteur d’écran va sur le nouveau titre', async () => {
  const send = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
  const countFocused = async () => {
    await act(async () => void jest.advanceTimersByTime(500));
    return send.mock.calls.filter(([, event]) => event === 'focus').length;
  };
  const masses = () => within(screen.getByLabelText('Messes de ce jour')).getAllByRole('radio');
  const user = userEvent.setup();
  await openApp('/messe?date=2026-12-25');
  expect(await countFocused()).toBe(0);
  await user.press(masses()[0]!);
  expect(await countFocused()).toBe(0);
  await user.press(masses()[2]!);
  expect(await countFocused()).toBe(1);
  // Par un lien : personne n'a rien choisi sur l'écran.
  await act(() => testRouter.setParams({ messe: '2' }));
  expect(await countFocused()).toBe(1);
  expect(masses()[1]).toBeChecked();
  send.mockRestore();
});

it('Vendredi saint : l’action liturgique est dite', async () => {
  await openApp('/messe?date=2026-04-03');
  expect(screen.getByText(/l’action liturgique tient lieu/)).toBeOnTheScreen();
});

it('garder le doigt sur le titre d’une partie ouvre sa source ; le lecteur d’écran a une action pour cela', async () => {
  await openApp('/messe');
  const [title] = screen.getAllByText('Introït', { includeHiddenElements: true });
  await userEvent.setup().longPress(title!);
  await press('Fermer');
  expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull();
  await fireEvent(screen.getByRole('header', { name: /^Introït/ }), 'accessibilityAction', {
    nativeEvent: { actionName: 'source' },
  });
  expect(screen.getByRole('button', { name: 'Fermer' })).toBeOnTheScreen();
});

describe('au lancement, sur iPhone', () => {
  beforeEach(() => void jest.replaceProperty(Platform, 'OS', 'ios'));
  afterEach(() => jest.restoreAllMocks());

  /**
   * Un lancement neuf : la reprise ne se prend qu'une fois par lancement, donc chaque test recharge ses modules.
   * Les préférences, elles, restent celles du téléphone.
   */
  function launch(minutesAgo: number) {
    keepPlace(minutesAgo);
    let redirect: (event: { path: string; initial: boolean }) => unknown = () => null;
    jest.isolateModules(() => {
      jest.doMock('../src/preferences/store', () => ({ preferences }));
      redirect = jest.requireActual('../src/app/+native-intent').redirectSystemPath;
    });
    return redirect;
  }

  it('une messe quittée il y a dix minutes se rouvre, une seule fois', () => {
    const redirect = launch(10);
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('/messe?date=2026-12-23&messe=1');
    expect(redirect({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
  });

  it('après trois heures, l’app s’ouvre sur l’accueil', () => {
    expect(launch(181)({ path: 'vigilia:///', initial: true })).toBe('vigilia:///');
  });

  it('un lien garde son écran', () => {
    expect(launch(10)({ path: '/calendrier', initial: true })).toBe('/calendrier');
    expect(launch(10)({ path: '/', initial: false })).toBe('/');
  });
});

it('ouvrir la messe n’écrit aucune place : il faut avoir lu', async () => {
  await openApp('/messe');
  expect(loadResumablePosition(preferences, '2026-12-23', Date.now())).toBeNull();
});

it('une messe qui ne se prépare pas garde sa tête et dit quoi faire ; « Réessayer » la prépare', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const build = jest.spyOn(massPage, 'buildMassPage').mockImplementation(() => {
    throw new RangeError('Texte secret du 2026-12-23');
  });
  await openApp('/messe');
  expect(screen.getByText('Nous n’avons pas pu préparer cette messe.')).toBeOnTheScreen();
  // Sans la messe, la tête ne dit rien du Gloria ni du Credo.
  expect(screen.getByLabelText('Violet, deuxième classe.')).toBeOnTheScreen();

  await press('Voir le détail');
  expect(screen.getByText(/RangeError/)).toBeOnTheScreen();
  expect(screen.queryByText(/Texte secret/)).toBeNull();
  await press('Fermer');

  build.mockRestore();
  await press('Réessayer');
  expect(screen.queryByText('Nous n’avons pas pu préparer cette messe.')).toBeNull();
  expect(screen.getByRole('header', { name: /^Introït/ })).toBeOnTheScreen();
});
