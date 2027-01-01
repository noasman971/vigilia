// Une longue page se monte par morceaux, un par image : son début paraît d'abord, et rien n'y manque à la fin.
import { act, userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { saveBookPlace } from '../src/preferences/book-place';
import { saveReadingPosition } from '../src/preferences/reading-position';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { createBookLibrary } from '../test/books/book-library';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { deliverBooks, deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';
import { layOut, page, resetPage } from './support/reading-page';

// Les vraies étapes : ailleurs, une page se monte d'un coup (`setup.ts`).
jest.mock('../src/reading/page-stages', () => jest.requireActual('../src/reading/page-stages'));
jest.mock('../src/books/chapter-stages', () => jest.requireActual('../src/books/chapter-stages'));
jest.mock(
  '../src/reading/content-ruler',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').rulerModule,
);
jest.mock(
  '../src/reading/use-reading-scroll',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').scrollModule,
);

jest.mock('../src/light/lamp-dot', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { LampDot: () => createElement(View, { testID: 'lamp' }) };
});

/** Un chapitre inventé de soixante alinéas, longs de six cents signes. */
const PARAGRAPHS = Array.from(
  { length: 60 },
  (_, rank) => `Vague ${rank}. ${'Elle va et vient. '.repeat(33)}`,
);
deliverBooks(
  createBookLibrary({
    books: { mer: { title: 'La Mer', author: 'Un marin', translator: null } },
    sources: [{ id: 'livre-mer', documents: ['book/mer', 'books'], license: 'Licence inventée' }],
    'book/mer': {
      ...{ title: 'La Mer', author: 'Un marin', translator: null, edition: 'Le Port, 1890' },
      ...{
        url: 'https://exemple.invalid/mer',
        date: '2026-12-31',
        histories: [],
        leftOut: [],
        misprints: [],
      },
      parts: [
        {
          ...{ name: 'Partie une', title: 'De la mer.' },
          chapters: [
            { id: '1.1', number: 'I', title: 'Des vagues.' },
            { id: '1.2', number: 'II', title: 'Du vent.' },
          ],
        },
      ],
    },
    'book/mer/1.1': { lines: PARAGRAPHS },
    'book/mer/1.2': { lines: ['Il souffle.'] },
  }),
);
deliverLibrary(createFantasyLibrary({ bibles: ['fillion'] }));

beforeEach(() => {
  takeReadyPhone();
  resetPage();
});

const MOST_FRAMES = 60;

/** Retient les images : une page se monte alors un morceau à la fois. @returns De quoi en faire passer une. */
function holdFrames(): () => Promise<void> {
  const asked = new Map<number, FrameRequestCallback>();
  let last = 0;
  globalThis.requestAnimationFrame = (run) => {
    asked.set(++last, run);
    return last;
  };
  globalThis.cancelAnimationFrame = (frame) => void asked.delete(frame ?? 0);
  return () =>
    act(async () => {
      const due = [...asked.values()];
      asked.clear();
      for (const run of due) run(performance.now());
    });
}

/** Ouvre une page, puis fait passer les images. @returns Ce que `count` a vu à chaque image, jusqu'à ce que plus rien ne change. */
async function watchMounting(address: string, count: () => number): Promise<readonly number[]> {
  const pass = holdFrames();
  await openApp(address);
  const counts = [count()];
  for (let frame = 0; frame < MOST_FRAMES; frame++) {
    await pass();
    const next = count();
    if (next !== counts.at(-1)) counts.push(next);
  }
  return counts;
}

type Instance = NonNullable<typeof screen.root>;
/** Blocs d'une page de lecture, dans l'ordre. */
function listPageBlocks(): readonly Instance[] {
  const [scroll] = screen.root!.queryAll(
    ({ type, props }) => type === 'RCTScrollView' && 'onLayout' in props,
  );
  return (scroll!.children[0] as Instance).children as readonly Instance[];
}
const countPageBlocks = () => listPageBlocks().length;

it.each([
  ['la messe', '/messe?date=2026-12-27'],
  ['Matines', '/office?heure=matines&date=2026-12-27'],
])(
  '%s : trente blocs d’abord, puis trente de plus à chaque image, jusqu’au dernier',
  async (_name, address) => {
    const counts = await watchMounting(address, countPageBlocks);
    expect(counts.length).toBeGreaterThan(3);
    expect(counts.slice(0, -1)).toEqual(counts.slice(0, -1).map((_count, stage) => 30 * (stage + 1)));
    const whole = counts.at(-1)!;
    expect(whole - counts.at(-2)!).toBeLessThanOrEqual(30);
  },
);

it('rouverte à sa place, la messe se monte d’abord jusqu’à elle, et la ligne ne bouge plus', async () => {
  const place = { date: '2026-12-23', massNumber: 1, blockId: 'offertory-title', part: 0 };
  saveReadingPosition(preferences, { ...place, savedAt: Date.now() - 60_000 });
  const pass = holdFrames();
  await openApp('/messe');
  await layOut();
  await pass();
  const [count, line] = [countPageBlocks(), page.scrollY];
  const block = listPageBlocks()[Math.floor((line + 12) / page.blockHeight)]!;
  expect(within(block).getByText('Offertoire', { includeHiddenElements: true })).toBeOnTheScreen();
  for (let frame = 0; frame < MOST_FRAMES; frame++) await pass();
  expect(countPageBlocks()).toBeGreaterThan(count + 60);
  await layOut(700);
  await pass();
  expect(page.scrollY).toBe(line);
});

it.each([
  ['en haut : elle est à sa place tout de suite', null, 1],
  ['au milieu : elle attend la sienne, avec la page entière', 'offertory-title', 0],
] as const)('la lampe de la partie lue, page ouverte %s', async (_where, blockId, lampCount) => {
  createSettingsSession(preferences).update({ lightCurrentPart: true });
  if (blockId !== null)
    saveReadingPosition(preferences, {
      ...{ date: '2026-12-23', massNumber: 1, blockId, part: 0 },
      savedAt: Date.now() - 60_000,
    });
  const countLamps = () => screen.queryAllByTestId('lamp', { includeHiddenElements: true }).length;
  const pass = holdFrames();
  await openApp('/messe');
  await layOut();
  expect(countLamps()).toBe(lampCount);
  for (let frame = 0; frame < MOST_FRAMES; frame++) await pass();
  await layOut(700);
  expect(countLamps()).toBe(1);
});

it('une partie demandée trop tôt s’ouvre dès que la page est entière', async () => {
  const pass = holdFrames();
  await openApp('/messe');
  await layOut();
  const press = (name: RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
  await press(/^Parties, /);
  await press(/^Dernier Évangile/);
  expect(countPageBlocks()).toBeLessThan(200);
  expect(page.scrollY).toBe(0);
  for (let frame = 0; frame < MOST_FRAMES; frame++) await pass();
  await layOut(700);
  const top = Math.floor((page.scrollY + 12) / page.blockHeight);
  const block = listPageBlocks()[top]!;
  expect(within(block).getByText('Dernier Évangile', { includeHiddenElements: true })).toBeOnTheScreen();
});

it('un long chapitre de la Bible : son début, puis tout, et le chapitre suivant à la fin seulement', async () => {
  const pass = holdFrames();
  await openApp('/bible?livre=lc&chapitre=1');
  const verse = (number: number) => screen.queryByText(new RegExp(`Verset ${number} de lc 1, `));
  expect(verse(1)).toBeOnTheScreen();
  expect(verse(80)).toBeNull();
  expect(screen.queryByText('Chapitre suivant')).toBeNull();
  for (let frame = 0; frame < 4; frame++) await pass();
  expect(verse(80)).toBeOnTheScreen();
  expect(screen.getByText('Chapitre suivant')).toBeOnTheScreen();
});

describe('un long chapitre d’un livre', () => {
  const countLines = () => screen.queryAllByTestId(/^book-line-\d+$/).length;

  it('ses premiers alinéas, puis tous, sans rien perdre, et le chapitre suivant à la fin seulement', async () => {
    const counts = await watchMounting('/livre/mer/1.1', () => {
      const count = countLines();
      // Une page entière, et elle seule, mène au chapitre suivant.
      expect(screen.queryAllByText('Chapitre suivant')).toHaveLength(count === PARAGRAPHS.length ? 1 : 0);
      return count;
    });
    expect(counts.length).toBeGreaterThan(5);
    expect(counts[0]).toBeLessThan(15);
    expect(counts.at(-1)).toBe(PARAGRAPHS.length);
    PARAGRAPHS.forEach((text, rank) => {
      expect(screen.getByTestId(`book-line-${rank}`)).toHaveTextContent(text.trim());
    });
  });

  it('rouvert à sa place, il se monte d’abord jusqu’à elle, et un peu après', async () => {
    saveBookPlace(preferences, 'mer', { chapter: '1.1', line: 40, part: 0.5 });
    const counts = await watchMounting('/livre/mer/1.1', countLines);
    expect(counts[0]).toBeGreaterThan(45);
    expect(counts.at(-1)).toBe(PARAGRAPHS.length);
  });
});
