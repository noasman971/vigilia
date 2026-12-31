// Renvois entre la Bible, la messe, les livres et la Chaîne d'or. Le latin est celui de la vraie base ; Bibles, livres, commentaires
// et tables sont inventés, le dépôt est public.
import { userEvent } from '@testing-library/react-native';
import { act, screen, waitFor } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { createBookLibrary } from '../test/books/book-library';
import { FATHER_DOCUMENTS } from '../test/books/fantasy-book';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { FANTASY_COMMENTARIES } from '../test/screens/bible/fantasy-commentaries';
import { deliverBooks, deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const mockPhone: WindowSize = { width: 390, height: 844, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

const LINE = 'Il rame (Luc. II, 34), puis il dort. Le calme vient.';
const START = LINE.indexOf('Luc');
const TITLE = 'Qu’il faut ramer.';

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion', 'vulgate'] }),
  readDocument: (name) => FANTASY_COMMENTARIES[name] ?? null,
});
deliverBooks(
  createBookLibrary({
    ...FATHER_DOCUMENTS,
    'book/bateau/1.1': { lines: [LINE] },
    'links/book/bateau/1.1': {
      references: [[0, START, START + 'Luc. II, 34'.length, 'lc', 2, 34, 34]],
      comments: { book: 'lc', from: [2, 33], to: [2, 40] },
    },
    'links/bible/lc/2': {
      comments: [['bateau', '1.1']],
      citations: [['bateau', '1.1', 0, START, 34, 34]],
    },
    'links/mass/lc/2': {
      readings: [
        ['Tempora/Nat1-0', 'Evangelium', 33, 40],
        ['Sancti/invente', 'Introitus', 1, 1],
      ],
    },
    'links/catena/jn/2': { '1/0': 'bateau/1.1', '1/2': 'bateau' },
  }),
);
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const DRAWN = { includeHiddenElements: true };

describe('sous un chapitre de la Bible', () => {
  it('« Lu à la messe » : les messes, leur prochain jour, et la messe s’ouvre', async () => {
    await openApp('/bible?livre=lc&chapitre=2');
    await press(/^Lu à la messe/);
    expect(screen).toHavePathname('/bible/messes');
    await waitFor(() => expect(screen.getByText('Épître et évangile')).toBeOnTheScreen(), {
      timeout: 60_000,
    });
    expect(screen.getByText('Évangile, versets 33-40')).toBeOnTheScreen();
    // Une messe sans jour dans l'année se dit, et ne s'ouvre pas.
    expect(screen.getByText('Introït, verset 1 · Pas dans l’année qui vient')).toBeOnTheScreen();
    await press(/Nativitatis.*Évangile, versets 33-40$/);
    expect(screen).toHavePathname('/messe');
  }, 90_000);

  it('« Chez les Pères » : qui le commente, qui le cite, et le livre s’ouvre au passage', async () => {
    await openApp('/bible?livre=lc&chapitre=2');
    await press(/^Chez les Pères/);
    expect(screen.getByText('Ils le commentent')).toBeOnTheScreen();
    expect(screen.getByText('Ils le citent')).toBeOnTheScreen();
    expect(screen.getByText(LINE)).toBeOnTheScreen();
    await press(/Saint Luc 2, 34/);
    expect(screen).toHavePathname('/livre/bateau/1.1');
    expect(screen).toHaveSearchParams({ livre: 'bateau', chapitre: '1.1', ligne: '0', debut: String(START) });
  });

  it('un chapitre sans renvoi n’en montre pas', async () => {
    await openApp('/bible?livre=lc&chapitre=1');
    expect(screen.getByText('Chapitre suivant')).toBeOnTheScreen();
    expect(screen.queryByText('Lu à la messe')).toBeNull();
    expect(screen.queryByText('Chez les Pères')).toBeNull();
  });
});

describe('dans un livre', () => {
  it('une référence écrite ouvre la Bible à son verset ; le reste de la phrase se choisit', async () => {
    await openApp('/livre/bateau/1.1');
    await userEvent.setup().press(screen.getByText('Luc. II, 34'));
    expect(screen).toHavePathname('/bible');
    expect(screen).toHaveSearchParams(expect.objectContaining({ livre: 'lc', chapitre: '2', verset: '34' }));
  });

  it('un titre qui donne le passage commenté l’ouvre', async () => {
    await openApp('/livre/bateau/1.1');
    await press(TITLE);
    expect(screen).toHavePathname('/bible');
    expect(screen).toHaveSearchParams(expect.objectContaining({ livre: 'lc', chapitre: '2', verset: '33' }));
  });

  it('avec un lecteur d’écran, la référence a sa ligne', async () => {
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    await openApp('/livre/bateau/1.1');
    await act(async () => undefined);
    await press('Luc. II, 34');
    expect(screen).toHavePathname('/bible');
    jest.restoreAllMocks();
  });
});

describe('à la messe et à l’évangile du jour', () => {
  it('un livre qui commente l’évangile du jour se propose', async () => {
    await openApp('/evangile?date=2026-12-27');
    expect(screen.getByText('Lire un Père sur cet évangile')).toBeOnTheScreen();
    await press(/^Le Bateau/);
    expect(screen).toHavePathname('/livre/bateau/1.1');
  });

  it('et pas pour un autre évangile', async () => {
    await openApp('/evangile?date=2026-12-26');
    expect(screen.queryByText('Lire un Père sur cet évangile')).toBeNull();
  });

  it('la référence d’un texte ouvre la Bible ; un livre que nulle Bible n’a reste écrit', async () => {
    await openApp('/messe?date=2026-12-27');
    const reference = await screen.findByRole('button', { name: /Luc.*2.*33/ }, { timeout: 20_000 });
    // La bibliothèque inventée n'a pas l'épître aux Galates.
    expect(screen.getByText(/^Gal 4/, DRAWN)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Gal.*4/ })).toBeNull();
    await userEvent.setup().press(reference);
    expect(screen).toHavePathname('/bible');
    expect(screen).toHaveSearchParams(expect.objectContaining({ livre: 'lc', chapitre: '2', verset: '33' }));
  }, 60_000);
});

it('dans la Chaîne d’or, une œuvre que l’app a s’ouvre par son nom', async () => {
  await openApp('/bible?livre=jn&chapitre=2');
  await press(/2\scitations\sdes\sPères$/u);
  await press('Livre inventé');
  expect(screen).toHavePathname('/livre/bateau/1.1');
});
