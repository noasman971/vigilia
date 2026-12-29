// Les commandes de la messe : la barre du bas (parties, flèches) et la feuille « Aa ». Mise en page simulée : Jest ne
// mesure aucune vue.
import { act, userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { StyleSheet, type ViewStyle } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { LEADINGS } from '../src/preferences/settings';
import { loadSettings } from '../src/preferences/stored-settings';
import { COLORS } from '../src/theme/tokens';
import { openApp, preferences, takeReadyPhone } from './support/phone';
import { layOut, page, readTo, resetPage, VIEWPORT_HEIGHT } from './support/reading-page';

jest.mock(
  '../src/reading/content-ruler',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').rulerModule,
);
jest.mock(
  '../src/reading/use-reading-scroll',
  () => jest.requireActual<typeof import('./support/reading-page')>('./support/reading-page').scrollModule,
);

const mockPhone: WindowSize = { width: 390, height: 844, fontScale: 1 };
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockPhone }));

let viewport = VIEWPORT_HEIGHT;
beforeEach(() => {
  takeReadyPhone();
  resetPage();
  viewport = VIEWPORT_HEIGHT;
});

/** Ouvre une messe, mise en page. */
async function openMass(address = '/messe') {
  await openApp(address);
  await layOut();
}

/**
 * Une mise en page de plus : le simulacre de Reanimated oublie ses valeurs à chaque rendu, et la page redit alors
 * où elle est. Un dp de moins à chaque fois : à la même hauteur, la page n'aurait rien à remesurer.
 */
const layOutAgain = () => layOut((viewport -= 1));

type Role = 'button' | 'radio' | 'switch';
const press = async (role: Role, name: string | RegExp) => {
  await userEvent.setup().press(screen.getByRole(role, { name }));
  await act(async () => void jest.advanceTimersByTime(1000));
};
const getPlace = () => screen.getByRole('button', { name: /^Parties, / });
const getNext = () => within(getPlace()).getByText(/^puis /);

/** Le lecteur d'écran lit le bloc entier, par son étiquette : les textes dessinés lui sont cachés. */
const DRAWN = { includeHiddenElements: true };
const findTexts = (text: string | RegExp) => screen.queryAllByText(text, DRAWN);
const readStyle = (text: string | RegExp) => StyleSheet.flatten(findTexts(text)[0]!.props.style);
const getPage = () =>
  screen.root!.queryAll(({ type, props }) => type === 'RCTScrollView' && 'onLayout' in props)[0]!;
type Instance = NonNullable<typeof screen.root>;
/** Vues des blocs de la page, dans l'ordre. */
const listBlocks = () => (getPage().children[0] as Instance).children as readonly Instance[];
/** Phrase dite du bloc où la page est défilée. */
const readLine = () => {
  const [view] = listBlocks()[Math.floor(page.scrollY / page.blockHeight)]!.children;
  return (view as Instance).props.accessibilityLabel as unknown;
};
const listPictures = () => getPage().queryAll(({ type }) => type === 'Image');

describe('la barre du bas', () => {
  it('ouvre la liste des parties, et mène à celle qu’on choisit', async () => {
    await openMass();
    expect(getPlace()).toHaveAccessibleName('Parties, Prières au bas de l’autel');
    await press('button', /^Parties, /);
    expect(screen.getByRole('header', { name: 'Parties de la messe' })).toBeOnTheScreen();
    await press('button', /^Offertoire/);
    // La feuille s'en va, et le titre de la partie est en haut de la page.
    expect(screen.queryByRole('header', { name: 'Parties de la messe' })).toBeNull();
    const top = Math.floor((page.scrollY + 12) / page.blockHeight);
    const title = within(listBlocks()[top]!);
    expect(title.getByText('Offertoire', DRAWN)).toBeOnTheScreen();
    await layOutAgain();
    expect(getPlace()).toHaveAccessibleName('Parties, Offertoire');
  });

  it('mène aussi à une prière d’une partie, et propose de revenir', async () => {
    await openMass();
    await press('button', /^Parties, /);
    await press('button', /^Consécration/);
    await layOutAgain();
    expect(getPlace()).toHaveAccessibleName('Parties, Canon · Consécration');
    await press('button', /^Revenir à : Prières au bas de l’autel/);
    expect(page.scrollY).toBe(0);
    await layOutAgain();
    expect(getPlace()).toHaveAccessibleName('Parties, Prières au bas de l’autel');
  });

  it('une partie omise se lit dans la liste, mais n’y mène nulle part', async () => {
    await openMass();
    await press('button', /^Parties, /);
    expect(screen.queryByRole('button', { name: /^Gloria/ })).toBeNull();
    expect(screen.getAllByText('pas aujourd’hui')).toHaveLength(2);
  });

  it('dit le passage qui suit ; les flèches y vont, et en reviennent', async () => {
    await openMass();
    // « Prières au bas de l'autel » prend toute la ligne : « puis Introït » n'y tiendrait que coupé, et ne s'écrit pas.
    expect(getPlace().props.accessibilityLabel).toContain('Prières au bas de l');
    expect(within(getPlace()).queryByText(/puis/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Passage précédent' })).toBeDisabled();
    await press('button', 'Passage suivant');
    await layOutAgain();
    const visited: string[] = [];
    for (let step = 0; step < 3; step += 1) {
      const announced = getNext()
        .children.join('')
        .trim()
        .replace(/^puis /, '');
      await press('button', 'Passage suivant');
      await layOutAgain();
      visited.push(announced);
      expect(getPlace().props.accessibilityLabel).toContain(announced);
    }
    expect(new Set(visited).size).toBe(3);
    await press('button', 'Passage précédent');
    await layOutAgain();
    expect(getPlace().props.accessibilityLabel).toContain(visited[1]);
  });
});

describe('la feuille « Aa »', () => {
  /** Première prière de la page, en latin de la base. */
  const PRAYER = /Introíbo ad altáre Dei/;
  const openSettings = () => press('button', 'Réglages de lecture');

  it.each([
    ['Petite', 18],
    ['Moyenne', 20],
    ['Grande', 25],
    ['Très grande', 28],
  ] as const)('« %s » écrit le texte en %i', async (label, size) => {
    await openMass();
    await openSettings();
    await press('radio', `Taille du texte : ${label}`);
    expect(screen.getByRole('radio', { name: `Taille du texte : ${label}` })).toBeChecked();
    expect(Math.round(readStyle(PRAYER).fontSize as number)).toBe(size);
    expect(loadSettings(preferences).prayerSize).toBe(size);
  });

  it.each([
    ['Serré', 'tight'],
    ['Normal', 'normal'],
    ['Large', 'wide'],
  ] as const)('interligne « %s », choisi dans Réglages', async (label, leading) => {
    await openApp('/reglages');
    await press('radio', `Interligne : ${label}`);
    await screen.unmount();
    await openMass();
    const { fontSize, lineHeight } = readStyle(PRAYER);
    expect((lineHeight as number) / (fontSize as number)).toBeCloseTo(LEADINGS[leading], 1);
    expect(loadSettings(preferences).leading).toBe(leading);
  });

  it.each([
    ['Clair', 'light'],
    ['Sombre', 'dark'],
    ['Église', 'church'],
  ] as const)('thème « %s » : le texte et le fond en prennent les couleurs', async (label, theme) => {
    await openMass();
    await openSettings();
    await press('radio', `Thème : ${label}`);
    expect(screen.getByRole('radio', { name: `Thème : ${label}` })).toBeChecked();
    expect(readStyle(PRAYER).color).toBe(COLORS[theme].ink);
    const isPainted = ({ props }: { readonly props: Record<string, unknown> }) =>
      StyleSheet.flatten(props.style as ViewStyle)?.backgroundColor === COLORS[theme].background;
    let view = getPage().parent;
    while (view !== null && !isPainted(view)) view = view.parent;
    expect(view).not.toBeNull();
    // « Église » n'a aucune image ; les autres gardent les gravures.
    if (theme === 'church') expect(listPictures()).toHaveLength(0);
    else expect(listPictures().length).toBeGreaterThan(5);
  });

  it('« Dessins » ôte les gravures et rien d’autre, sans perdre la ligne lue', async () => {
    await openMass();
    const pictureCount = listPictures().length;
    const blockCount = listBlocks().length;
    await readTo(200 * page.blockHeight);
    await layOutAgain();
    const place = getPlace().props.accessibilityLabel;
    const line = readLine();
    expect(line).toEqual(expect.any(String));
    expect(place).not.toBe('Parties, Prières au bas de l’autel');
    await openSettings();
    await press('switch', 'Dessins');
    expect(screen.getByRole('switch', { name: 'Dessins' })).not.toBeChecked();
    expect(listPictures()).toHaveLength(0);
    // La gravure de la tête est dans son feuillet : les autres étaient chacune un bloc.
    expect(listBlocks()).toHaveLength(blockCount - (pictureCount - 1));
    await layOutAgain();
    expect(readLine()).toBe(line);
    expect(getPlace()).toHaveAccessibleName(place);
    await press('switch', 'Dessins');
    expect(listPictures()).toHaveLength(pictureCount);
  });

  it('« Rubriques » ôte ce qui est en rouge, jamais une prière', async () => {
    await openMass();
    const RUBRIC = /statim Hostiam consecratam/;
    expect(findTexts(RUBRIC)).toHaveLength(1);
    await openSettings();
    await press('switch', 'Rubriques');
    expect(findTexts(RUBRIC)).toHaveLength(0);
    for (const prayer of [PRAYER, /HOC EST ENIM CORPUS MEUM/, /mili modo|ÍMILI MODO/i]) {
      expect(findTexts(prayer).length).toBeGreaterThan(0);
    }
    await press('switch', 'Rubriques');
    expect(findTexts(RUBRIC)).toHaveLength(1);
  });

  it('« Numéros des versets » ôte les numéros du psaume, pas ses mots', async () => {
    // Jeudi saint au soir : le psaume 21, au dépouillement des autels.
    await openMass('/messe?date=2026-04-02&messe=2');
    const VERSE = /Tu autem in sancto hábitas/;
    expect(findTexts('4')).toHaveLength(1);
    await openSettings();
    await press('switch', 'Numéros des versets');
    expect(findTexts('4')).toHaveLength(0);
    expect(findTexts(VERSE).length).toBeGreaterThan(0);
  });

  it('« Prières après la messe basse » ôte ces prières, de la page et de la liste', async () => {
    await openMass();
    const listTitles = () => screen.queryAllByRole('header', { name: /^Prières après la messe basse/ });
    expect(listTitles()).toHaveLength(1);
    await openSettings();
    await press('switch', 'Prières après la messe basse');
    expect(listTitles()).toHaveLength(0);
    await press('button', 'Fermer');
    await press('button', /^Parties, /);
    expect(screen.getByRole('button', { name: /^Dernier Évangile/ })).toBeOnTheScreen();
    expect(screen.queryByText(/^Prières après la messe basse/)).toBeNull();
  });

  it('ne propose pas de langue tant que la base n’a que le latin', async () => {
    await openMass();
    await openSettings();
    expect(screen.queryByRole('radio', { name: /^Langue/ })).toBeNull();
  });
});
