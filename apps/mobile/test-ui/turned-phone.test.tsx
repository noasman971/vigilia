// Téléphone tourné, avec une mise en page simulée : les lignes changent de hauteur, la page bouge toute seule, et la
// ligne lue reste la même, au fil des tours. Vaut pour la messe et l'office, qui ont la même page.
import { act } from '@testing-library/react-native';
import { openApp, preferences, takeReadyPhone } from './support/phone';
import {
  dragWithoutScroll,
  layOut,
  page,
  readTo,
  resetPage,
  restAt,
  VIEWPORT_HEIGHT,
} from './support/reading-page';

jest.mock(
  '../src/reading/content-ruler',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').rulerModule,
);
jest.mock(
  '../src/reading/use-reading-scroll',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').scrollModule,
);

const PORTRAIT = { blockHeight: 40, viewport: VIEWPORT_HEIGHT };
/** Des lignes plus longues, donc des blocs plus courts. */
const LANDSCAPE = { blockHeight: 28, viewport: 330 };
/** Une ligne au milieu d'un bloc, pour que la part déjà lue compte aussi. */
const START = 40 * 40 + 13;

beforeEach(() => {
  takeReadyPhone();
  resetPage();
});

/**
 * Tourne le téléphone comme Android : la page est recoupée, le défilement s'arrête une première fois avant les mesures,
 * puis l'ancrage natif la déplace encore après la remise en place.
 */
async function turn({ blockHeight, viewport }: typeof PORTRAIT) {
  page.blockHeight = blockHeight;
  await restAt(page.scrollY);
  await layOut(viewport);
  const placed = page.scrollY;
  await restAt(placed + 60);
  expect(page.scrollY).toBe(placed);
  // Puis plus rien ne bouge, et la page se pose.
  await act(async () => void jest.advanceTimersByTime(1000));
  return placed;
}

const readPlace = (key: string) => {
  const { blockId, part } = JSON.parse(preferences.get(key) ?? '{}');
  return { blockId, part };
};

describe.each([
  ['la messe', '/messe', 'reading-position.v1'],
  ['une heure de l’office', '/office', 'hour-place.v1'],
])('%s', (_, url, key) => {
  it('quatre allers-retours laissent la même ligne à sa place', async () => {
    await openApp(url);
    await layOut();
    await readTo(START);
    const place = readPlace(key);
    expect(place.blockId).toEqual(expect.any(String));
    const landscape = await turn(LANDSCAPE);
    expect(landscape).not.toBe(START);
    for (let round = 0; round < 4; round += 1) {
      expect(await turn(PORTRAIT)).toBe(START);
      expect(await turn(LANDSCAPE)).toBe(landscape);
    }
    expect(readPlace(key)).toEqual(place);
  });

  it('un geste au bout de la page, qui ne la fait pas défiler, garde la ligne au tour suivant', async () => {
    await openApp(url);
    await layOut();
    await readTo(START);
    const place = readPlace(key);
    await dragWithoutScroll();
    const landscape = await turn(LANDSCAPE);
    expect(landscape).not.toBe(START);
    expect(await turn(PORTRAIT)).toBe(START);
    expect(readPlace(key)).toEqual(place);
  });

  it('un défilement sans geste annoncé, comme au lecteur d’écran, relève la nouvelle ligne', async () => {
    await openApp(url);
    await layOut();
    await readTo(START);
    const place = readPlace(key);
    await restAt(START + 400);
    expect(page.scrollY).toBe(START + 400);
    expect(readPlace(key)).not.toEqual(place);
  });

  it('le doigt posé pendant le tour reprend la page, et l’arrêt manqué se redemande', async () => {
    await openApp(url);
    await layOut();
    await readTo(START);
    page.blockHeight = LANDSCAPE.blockHeight;
    await readTo(1500);
    await layOut(LANDSCAPE.viewport);
    expect(page.scrollY).toBe(1500);
    const before = readPlace(key);
    await restAt(1500);
    expect(readPlace(key)).not.toEqual(before);
  });
});
