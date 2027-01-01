// De la recherche à la page de la messe, avec une mise en page simulée : Jest ne mesure aucune vue. Déjà ouverte
// ou non, la page va à la prière, le lecteur d'écran aussi, et la place quittée n'est pas perdue.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { saveReadingPosition } from '../src/preferences/reading-position';
import { focusBlock } from '../src/reading/focus-block';
import { openApp, preferences, takeReadyPhone } from './support/phone';
import { layOut, page, resetPage, VIEWPORT_HEIGHT } from './support/reading-page';

jest.mock(
  '../src/reading/content-ruler',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').rulerModule,
);
jest.mock(
  '../src/reading/use-reading-scroll',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').scrollModule,
);
jest.mock('../src/reading/focus-block', () => ({
  ...jest.requireActual('../src/reading/focus-block'),
  focusBlock: jest.fn(),
}));

/** Vrai : la page se monte par morceaux, comme dans l'app. Ailleurs dans ces tests, d'un coup (`setup.ts`). */
let mockIsStaged = false;
jest.mock('../src/reading/page-stages', () => {
  const actual = jest.requireActual<typeof import('../src/reading/page-stages')>(
    '../src/reading/page-stages',
  );
  return {
    planStages: () => [],
    planStagesFrom: (...page: Parameters<typeof actual.planStagesFrom>) =>
      mockIsStaged ? actual.planStagesFrom(...page) : [],
  };
});

let viewport = VIEWPORT_HEIGHT;
beforeEach(() => {
  takeReadyPhone();
  resetPage();
  viewport = VIEWPORT_HEIGHT;
  mockIsStaged = false;
});

/**
 * Une mise en page de plus : le simulacre de Reanimated oublie ses valeurs à chaque rendu, et la page redit alors
 * où elle est. Un dp de moins à chaque fois : à la même hauteur, la page n'aurait rien à remesurer.
 */
const layOutAgain = () => layOut((viewport -= 1));

const findPartsButton = () => screen.getByRole('button', { name: /^Parties, / });

const findReturnButton = () => screen.queryByRole('button', { name: /^Revenir à : / });

/** Cherche depuis Découvrir, et ouvre le premier résultat qui porte ce nom. */
async function openResult(typed: string, name: RegExp) {
  const user = userEvent.setup();
  await user.press(screen.getByRole('tab', { name: 'Découvrir' }));
  await user.press(screen.getByRole('button', { name: 'Rechercher' }));
  await user.type(screen.getByLabelText('Chercher dans l’app'), typed);
  await user.press(await screen.findByRole('button', { name }, { timeout: 30_000 }));
  await act(async () => void jest.advanceTimersByTime(100));
}

/** Ouvre la messe, la laisse sous un autre onglet, et cherche. */
async function searchFromHome(typed: string, name: RegExp, whileHidden: () => void | Promise<void>) {
  const user = userEvent.setup();
  await openApp('/messe');
  await layOut(VIEWPORT_HEIGHT);
  expect(findPartsButton()).toHaveAccessibleName(/Prières au bas de l’autel/);
  await user.press(screen.getByRole('tab', { name: 'Accueil' }));
  await whileHidden();
  await openResult(typed, name);
}

it('va à la prière, et propose de revenir à la partie quittée', async () => {
  await searchFromHome('unde et memores', /^Canon, /, () => undefined);
  expect(screen.getByRole('button', { name: /^Revenir à : Prières au bas de l’autel/ })).toBeOnTheScreen();
  // Dans une case faite à sa mesure, Android 15 le couperait en deux (`src/ui/app-text.tsx`).
  expect(screen.getByText(/^Revenir à\s: /)).toHaveStyle({ flexGrow: 1, flexShrink: 1 });
  expect(focusBlock).toHaveBeenCalledTimes(1);
  await layOutAgain();
  expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
});

it('cachée quand on la demande, elle y va dès qu’elle se remet en page', async () => {
  await searchFromHome('unde et memores', /^Canon, /, async () => {
    page.isLaidOut = false;
    await layOut(0);
  });
  expect(findPartsButton()).toHaveAccessibleName(/Prières au bas de l’autel/);
  page.isLaidOut = true;
  await layOut(VIEWPORT_HEIGHT);
  expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
});

it('la page va jusqu’aux prières après la messe basse', async () => {
  await searchFromHome('salve regina', /^Prières après la messe basse, /, () => undefined);
  await layOutAgain();
  expect(findPartsButton()).toHaveAccessibleName(/Prières après la messe basse/);
});

describe.each([
  ['montée d’un coup', false],
  ['montée par morceaux, jusqu’à sa place d’abord', true],
] as const)('la page n’était pas encore ouverte, %s', (_how, isStaged) => {
  beforeEach(() => void (mockIsStaged = isStaged));

  /** Première mise en page, puis celle que le téléphone redit quand le dernier morceau est là. */
  const layOutWhole = async () => {
    await layOut(VIEWPORT_HEIGHT);
    if (!isStaged) return;
    for (let frame = 0; frame < 20; frame++) await act(async () => void jest.advanceTimersByTime(20));
    await layOutAgain();
  };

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
    await layOutWhole();
    expect(findPartsButton()).toHaveAccessibleName(/Unde et memores/);
    await user.press(screen.getByRole('button', { name: /^Revenir à : Offertoire/ }));
    await layOutAgain();
    expect(findPartsButton()).toHaveAccessibleName(/Offertoire/);
    expect(findReturnButton()).toBeNull();
  });

  it('même si cette place est tout au bout, après la messe basse', async () => {
    const user = userEvent.setup();
    keepPlace('leonine-prayers-1');
    await openApp('/');
    await openResult('unde et memores', /^Canon, /);
    await layOutWhole();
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

  it('le doigt reprend la page avant qu’elle soit entière : « Revenir à » se propose quand même', async () => {
    if (!isStaged) return;
    keepPlace('offertory-title');
    await openApp('/');
    await openResult('unde et memores', /^Canon, /);
    await layOut(VIEWPORT_HEIGHT);
    expect(findReturnButton()).toBeNull();
    await act(async () => page.events.onDrag());
    await layOutWhole();
    expect(screen.getByRole('button', { name: /^Revenir à : Offertoire/ })).toBeOnTheScreen();
  });
});
