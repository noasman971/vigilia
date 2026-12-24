// De la recherche à la page de la messe, avec une mise en page simulée : Jest ne mesure aucune vue. Déjà ouverte
// ou non, la page va à la prière, le lecteur d'écran aussi, et la place quittée n'est pas perdue.
import { act, fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { saveReadingPosition } from '../src/preferences/reading-position';
import type { ContentRuler } from '../src/reading/content-ruler';
import { focusBlock } from '../src/reading/focus-block';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const VIEWPORT_HEIGHT = 800;

/** Faux : la page est cachée, et rien ne s'y mesure (Android). */
let mockIsLaidOut = true;
jest.mock('../src/reading/content-ruler', () => ({
  openContentRuler: (_content: unknown, blockCount: number): ContentRuler | null =>
    mockIsLaidOut
      ? {
          contentHeight: blockCount * 40,
          blockCount,
          frame: (index) => ({ top: index * 40, height: 40 }),
        }
      : null,
}));

jest.mock('../src/reading/focus-block', () => ({
  ...jest.requireActual('../src/reading/focus-block'),
  focusBlock: jest.fn(),
}));

beforeEach(() => {
  takeReadyPhone();
  mockIsLaidOut = true;
});

/** Dit à la page sa hauteur, comme le téléphone à chaque mise en page. */
async function layOut(height: number) {
  const [page] = screen.root!.queryAll(({ type, props }) => type === 'RCTScrollView' && 'onLayout' in props);
  await fireEvent(page!, 'layout', { nativeEvent: { layout: { height } } });
  await act(async () => void jest.advanceTimersByTime(100));
}

/**
 * Une mise en page de plus : le simulacre de Reanimated oublie ses valeurs à chaque rendu, et la page redit alors
 * où elle est.
 */
const layOutAgain = () => layOut(VIEWPORT_HEIGHT - 1);

const findPartsButton = () => screen.getByRole('button', { name: /^Parties, / });

const findReturnButton = () => screen.queryByRole('button', { name: /^Revenir à : / });

/** Cherche depuis Aujourd'hui, et ouvre le premier résultat qui porte ce nom. */
async function openResult(typed: string, name: RegExp) {
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Rechercher' }));
  await user.type(screen.getByLabelText('Chercher dans les textes de la messe'), typed);
  await user.press(await screen.findByRole('button', { name }, { timeout: 30_000 }));
  await act(async () => void jest.advanceTimersByTime(100));
}

/** Ouvre la messe, la laisse sous un autre onglet, et cherche. */
async function searchFromToday(typed: string, name: RegExp, whileHidden: () => void | Promise<void>) {
  const user = userEvent.setup();
  await openApp('/messe');
  await layOut(VIEWPORT_HEIGHT);
  expect(findPartsButton()).toHaveAccessibleName(/Prières au bas de l’autel/);
  await user.press(screen.getByRole('tab', { name: 'Aujourd’hui' }));
  await whileHidden();
  await openResult(typed, name);
}

it('va à la prière, et propose de revenir à la partie quittée', async () => {
  await searchFromToday('unde et memores', /^Canon, /, () => undefined);
  expect(screen.getByRole('button', { name: /^Revenir à : Prières au bas de l’autel/ })).toBeOnTheScreen();
  expect(focusBlock).toHaveBeenCalledTimes(1);
  await layOutAgain();
  expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
});

it('cachée quand on la demande, elle y va dès qu’elle se remet en page', async () => {
  await searchFromToday('unde et memores', /^Canon, /, async () => {
    mockIsLaidOut = false;
    await layOut(0);
  });
  expect(findPartsButton()).toHaveAccessibleName(/Prières au bas de l’autel/);
  mockIsLaidOut = true;
  await layOut(VIEWPORT_HEIGHT);
  expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
});

it('les prières repliées s’ouvrent, puis la page y va', async () => {
  await searchFromToday('salve regina', /^Prières après la messe basse, /, () => undefined);
  expect(screen.getByRole('button', { name: 'Lire ces prières' })).toBeExpanded();
  await layOutAgain();
  expect(findPartsButton()).toHaveAccessibleName(/Prières après la messe basse/);
});

describe('la page n’était pas encore ouverte', () => {
  /** Bloc où le lecteur d'écran est envoyé, une seule fois. */
  const readFocusedBlock = () => {
    expect(focusBlock).toHaveBeenCalledTimes(1);
    return jest.mocked(focusBlock).mock.calls[0]?.[1];
  };
  const keepPlace = (blockId: string) =>
    saveReadingPosition(preferences, {
      ...{ date: '2026-12-23', massNumber: 1, blockId, part: 0 },
      savedAt: Date.now() - 60_000,
    });

  it('elle s’ouvre à la prière, le lecteur d’écran aussi, sans « Revenir à » : rien n’a été quitté', async () => {
    await openApp('/');
    await openResult('unde et memores', /^Canon, /);
    expect(focusBlock).not.toHaveBeenCalled();
    await layOut(VIEWPORT_HEIGHT);
    expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
    expect(readFocusedBlock()).toBeGreaterThan(100);
    expect(findReturnButton()).toBeNull();
    // Une mise en page de plus garde la ligne, et laisse le lecteur d'écran où il est.
    await layOutAgain();
    expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
    expect(focusBlock).toHaveBeenCalledTimes(1);
  });

  it('de même pour la messe d’un autre jour', async () => {
    await openApp('/');
    await openResult('credo in unum', /^Credo, /);
    await layOut(VIEWPORT_HEIGHT);
    expect(findPartsButton()).toHaveAccessibleName(/Credo/);
    expect(readFocusedBlock()).toBeGreaterThan(0);
  });

  it('une place à reprendre reste à un appui : « Revenir à »', async () => {
    const user = userEvent.setup();
    keepPlace('offertory-title');
    await openApp('/');
    await openResult('unde et memores', /^Canon, /);
    await layOut(VIEWPORT_HEIGHT);
    expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
    await user.press(screen.getByRole('button', { name: /^Revenir à : Offertoire/ }));
    await layOutAgain();
    expect(findPartsButton()).toHaveAccessibleName(/Offertoire/);
    expect(findReturnButton()).toBeNull();
  });

  it('même si cette place est dans les prières repliées', async () => {
    const user = userEvent.setup();
    keepPlace('leonine-prayers-1');
    await openApp('/');
    await openResult('unde et memores', /^Canon, /);
    await layOut(VIEWPORT_HEIGHT);
    await user.press(screen.getByRole('button', { name: /^Revenir à : Prières après la messe basse/ }));
    await layOutAgain();
    expect(findPartsButton()).toHaveAccessibleName(/Prières après la messe basse/);
  });

  it('reprendre sa place, sans rien demander, n’y envoie pas le lecteur d’écran', async () => {
    keepPlace('offertory-title');
    await openApp('/messe');
    await layOut(VIEWPORT_HEIGHT);
    expect(findPartsButton()).toHaveAccessibleName(/Offertoire/);
    expect(focusBlock).not.toHaveBeenCalled();
    expect(findReturnButton()).toBeNull();
  });
});
