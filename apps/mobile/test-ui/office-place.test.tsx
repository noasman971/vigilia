// Place dans une heure de l'office, avec une mise en page simulée (Jest ne mesure aucune vue) : gardée en lisant, reprise
// même passé minuit, oubliée ailleurs.
import { act, cleanup, fireEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { parseHourPosition } from '../src/preferences/hour-position';
import { createSettingsSession } from '../src/preferences/stored-settings';
import type { ContentRuler } from '../src/reading/content-ruler';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const VIEWPORT_HEIGHT = 800;

jest.mock('../src/reading/content-ruler', () => ({
  openContentRuler: (_content: unknown, blockCount: number): ContentRuler => ({
    contentHeight: blockCount * 40,
    blockCount,
    frame: (index) => ({ top: index * 40, height: 40 }),
  }),
}));

/** L'arrêt du défilement, que le simulacre de Reanimated ne donne pas. */
let mockRest: (y: number, arrivalIndex: number | null) => void = () => undefined;
jest.mock('../src/reading/use-reading-scroll', () => {
  const actual = jest.requireActual('../src/reading/use-reading-scroll');
  return {
    ...actual,
    useReadingScroll: (events: { onRest: typeof mockRest }) => {
      mockRest = events.onRest;
      return actual.useReadingScroll(events);
    },
  };
});

beforeEach(() => {
  takeReadyPhone();
  jest.setSystemTime(new Date(2026, 11, 23, 23, 50));
});

/** Dit à la page sa hauteur, comme le téléphone à chaque mise en page. */
async function layOut(height: number) {
  const [page] = screen.root!.queryAll(({ type, props }) => type === 'RCTScrollView' && 'onLayout' in props);
  await fireEvent(page!, 'layout', { nativeEvent: { layout: { height } } });
  await act(async () => void jest.advanceTimersByTime(100));
}

const getParts = () => screen.getByRole('button', { name: /^Parties, / });
const readPlace = () => parseHourPosition(JSON.parse(preferences.get('hour-place.v1') ?? 'null'));

/** Ouvre l'heure, et s'arrête au quarantième bloc : dans les psaumes. */
async function readPsalms(url = '/office') {
  await openApp(url);
  await layOut(VIEWPORT_HEIGHT);
  await act(async () => mockRest(40 * 40, null));
}

it('la place se garde, et se reprend passé minuit au même jour, à la même ligne', async () => {
  await readPsalms();
  const kept = readPlace();
  expect(kept).toMatchObject({ date: '2026-12-23', hour: 'compline' });
  expect(kept?.blockId).toMatch(/^psalmody-/);
  await cleanup();
  jest.setSystemTime(new Date(2026, 11, 24, 0, 30));
  await openApp('/office');
  await layOut(VIEWPORT_HEIGHT);
  expect(screen.getByRole('button', { name: /^Mercredi 23 décembre 2026/ })).toBeOnTheScreen();
  expect(getParts()).toHaveAccessibleName(/Psaume/);
});

it('« Reprendre là où j’étais » sur « Non » : rien ne se garde', async () => {
  createSettingsSession(preferences).update({ resumeReading: false });
  await readPsalms();
  expect(readPlace()).toBeNull();
});

it('l’office d’un autre jour, seulement consulté, ne prend pas la place', async () => {
  await readPsalms();
  const kept = readPlace();
  expect(kept).not.toBeNull();
  await cleanup();
  await readPsalms('/office?date=2026-05-06');
  expect(readPlace()).toEqual(kept);
});
