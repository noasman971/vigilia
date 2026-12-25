// Page de lecture simulée, car Jest ne mesure aucune vue. Un test la branche par `jest.mock` :
//   jest.mock('../src/reading/content-ruler', () => jest.requireActual('./support/reading-page').rulerModule);
//   jest.mock('../src/reading/use-reading-scroll', () => jest.requireActual('./support/reading-page').scrollModule);
import { act, fireEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import * as Reanimated from 'react-native-reanimated';
import type { ScrollHandler } from 'react-native-reanimated';
import type { ContentRuler } from '../../src/reading/content-ruler';

type ScrollModule = typeof import('../../src/reading/use-reading-scroll');
type ScrollEvents = Parameters<ScrollModule['useReadingScroll']>[0];

/** Hauteur de l'écran, en dp. */
export const VIEWPORT_HEIGHT = 800;
/** Un geste qui ne fait pas défiler : la page n'en lit que le début. */
const NO_EVENT = {} as Parameters<ScrollHandler>[0];
const NOTHING: ScrollEvents = {
  ...{ onMark: () => undefined, onDrag: () => undefined, onRest: () => undefined },
  onReturnRange: () => undefined,
};

/** Ce que l'écran montre : tous les blocs ont la même hauteur. */
export const page = {
  /** Faux : la page est cachée, et rien ne s'y mesure (Android). */
  isLaidOut: true,
  blockHeight: 40,
  /** Nombre de blocs de la dernière page mesurée. */
  blockCount: 0,
  /** Défilement vu à l'écran ; un `goTo` de la page le change. */
  scrollY: 0,
  events: NOTHING,
  /** Début d'un geste, tel que la page l'a branché sur la vue : sous Jest, Reanimated ne le branche pas. */
  beginDrag: (): void => undefined,
};

export function resetPage() {
  Object.assign(page, { isLaidOut: true, blockHeight: 40, scrollY: 0, events: NOTHING });
}

export const rulerModule = {
  openContentRuler: (_content: unknown, blockCount: number): ContentRuler | null => {
    if (!page.isLaidOut) return null;
    page.blockCount = blockCount;
    return {
      contentHeight: blockCount * page.blockHeight,
      scrollY: page.scrollY,
      blockCount,
      frame: (index) => ({ top: index * page.blockHeight, height: page.blockHeight }),
    };
  },
};

/** Le vrai défilement, dont le test voit les `goTo` et donne lui-même les gestes et les arrêts. */
export const scrollModule: ScrollModule = {
  useReadingScroll: (events) => {
    const actual = jest.requireActual<ScrollModule>('../../src/reading/use-reading-scroll');
    const wiring = jest.spyOn(Reanimated, 'useAnimatedScrollHandler');
    const scroll = actual.useReadingScroll(events);
    const [handlers] = wiring.mock.calls.at(-1) ?? [];
    wiring.mockRestore();
    if (typeof handlers === 'object') page.beginDrag = () => handlers.onBeginDrag?.(NO_EVENT, {});
    page.events = events;
    return {
      ...scroll,
      goTo: (y, arrivalIndex) => {
        page.scrollY = y;
        scroll.goTo(y, arrivalIndex);
      },
    };
  },
};

/** Le doigt tire une page déjà à son bord : elle ne bouge pas, et rien d'autre que le geste ne s'annonce. */
export async function dragWithoutScroll() {
  await act(async () => page.beginDrag());
  await act(async () => void jest.advanceTimersByTime(1000));
}

/** Dit à la page sa hauteur, comme le téléphone à chaque mise en page. */
export async function layOut(height = VIEWPORT_HEIGHT) {
  const [view] = screen.root!.queryAll(({ type, props }) => type === 'RCTScrollView' && 'onLayout' in props);
  await fireEvent(view!, 'layout', { nativeEvent: { layout: { height } } });
  await act(async () => void jest.advanceTimersByTime(100));
}

/** La page s'est arrêtée à cette hauteur, sans dire pourquoi. */
export async function restAt(y: number) {
  page.scrollY = y;
  await act(async () => page.events.onRest(null));
}

/** Le lecteur va au bout de la page : le bas du dernier bloc passe au-dessus de la barre, comme avec le blanc du bas. */
export const readToEnd = () => readTo(page.blockCount * page.blockHeight - VIEWPORT_HEIGHT / 2);

/** Le lecteur fait défiler la page au doigt jusqu'à cette hauteur. */
export async function readTo(y: number) {
  await act(async () => page.events.onDrag());
  await restAt(y);
}
