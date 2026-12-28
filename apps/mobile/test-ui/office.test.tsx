// Écran d'une heure de l'office, avec la vraie base : la tête, les huit heures, les feuilles, la reprise, minuit.
import { act, cleanup, fireEvent, userEvent, within } from '@testing-library/react-native';
import { screen, testRouter } from 'expo-router/testing-library';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import type { WindowSize } from '../src/layout/screen-shape';
import { PERSONAL_KEY } from '../src/personal/personal';
import { saveHourPosition } from '../src/preferences/hour-position';
import { createSettingsSession } from '../src/preferences/stored-settings';
import * as hourHeading from '../src/screens/office/hour-heading';
import * as hourPage from '../src/screens/office/hour-page';
import { COLORS } from '../src/theme/tokens';
import { FONT } from '../src/theme/typography';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const PHONE: WindowSize = { width: 390, height: 844, fontScale: 1 };
let mockWindow = PHONE;
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockWindow }));

/** Complies du jour du téléphone, quelle que soit son heure. */
const COMPLINE = '/office?heure=complies';
/** 0 h 30, dans la nuit du 23 au 24 décembre 2026. */
const NIGHT = new Date(2026, 11, 24, 0, 30);
const LAST_NIGHT = /^Mercredi 23 décembre 2026/;
const TONIGHT = /^Jeudi 24 décembre 2026/;

beforeEach(() => {
  takeReadyPhone();
  mockWindow = PHONE;
});

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const pressTab = (name: string) => userEvent.setup().press(screen.getByRole('tab', { name }));
/** L'office n'a pas d'onglet : on y revient par sa carte de Découvrir. */
const returnToOffice = async () => {
  await pressTab('Découvrir');
  await press('Les heures');
};
const queryDate = (name: RegExp) => screen.queryByRole('button', { name });
const getHours = () => within(screen.getByLabelText('Heures du jour')).getAllByRole('button');
const getParts = () => screen.getByRole('button', { name: /^Parties, / });

/** Complies du 23 décembre, quittées il y a tant de minutes, à la page des psaumes. */
const keepLastNight = (minutesAgo: number) =>
  saveHourPosition(preferences, {
    ...{ date: '2026-12-23', hour: 'compline', blockId: 'psalmody-2', part: 0 },
    savedAt: Date.now() - minutesAgo * 60_000,
  });

// En premier : l'app ne reprend qu'une fois par lancement, et ce fichier n'en fait qu'un.
it('à 0 h 30, l’app rouvre les Complies de la veille à leur psaume, et leur date est écrite', async () => {
  jest.setSystemTime(NIGHT);
  keepLastNight(40);
  await openApp('/');
  expect(screen).toHavePathname('/office');
  expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
  expect(getParts()).toHaveAccessibleName(/Psaume 33/);
  await press('Matines d’aujourd’hui, jeudi 24 décembre');
  expect(queryDate(TONIGHT)).toBeOnTheScreen();
  expect(getParts()).toHaveAccessibleName(/Début/);
  await press('Complies d’hier, mercredi 23 décembre');
  expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
});

it('une heure du jour : sa tête, ses parties, leurs sources', async () => {
  await openApp(COMPLINE);
  // Le titre s'écrit en latin ; le lecteur d'écran dit le nom français.
  expect(screen.getByRole('header', { name: 'Complies' })).toHaveTextContent('Ad Completorium');
  expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
  expect(screen.getByText('Feria IV infra Hebdomadam IV Adventus')).toBeOnTheScreen();
  for (const name of ['Début', 'Leçon brève', 'Examen et Confiteor', 'Psaumes', 'Antienne à la Vierge']) {
    expect(screen.getByRole('header', { name: new RegExp(`^${name}`) })).toBeOnTheScreen();
  }
  expect(screen.getByRole('button', { name: 'Source : Psaumes' })).toBeOnTheScreen();
  // À midi, rien d'autre à proposer que ce jour ; et Complies n'est pas « maintenant ».
  expect(screen.queryByRole('button', { name: /^Complies d’/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Complies, maintenant' })).toBeNull();
});

it('la tête se dessine avant que l’heure ne se compose', async () => {
  const announce = jest.spyOn(hourHeading, 'announceHour');
  const build = jest.spyOn(hourPage, 'buildHourPage');
  await openApp(COMPLINE);
  const [first = 0] = announce.mock.invocationCallOrder;
  const [composed = 0] = build.mock.invocationCallOrder;
  expect(first).toBeGreaterThan(0);
  expect(composed).toBeGreaterThan(first);
  // Une fois : ni la tête ni les feuilles ne refont l'heure.
  expect(build).toHaveBeenCalledTimes(1);
  announce.mockRestore();
  build.mockRestore();
});

describe('les huit heures', () => {
  it('l’office s’ouvre sur celle du moment ; à midi, Sexte', async () => {
    await openApp('/office');
    expect(screen.getByRole('header', { name: 'Sexte' })).toBeOnTheScreen();
    expect(getHours().map(({ props }) => props.accessibilityLabel)).toEqual([
      ...['Matines', 'Laudes', 'Prime', 'Tierce', 'Sexte, maintenant', 'None', 'Vêpres', 'Complies'],
    ]);
    expect(getHours().at(4)).toBeSelected();
  });

  it.each(['Matines', 'Laudes', 'Prime', 'Tierce', 'None', 'Vêpres', 'Complies'])(
    '%s s’ouvre d’une touche',
    async (name) => {
      await openApp('/office');
      await press(name);
      expect(screen.getByRole('header', { name })).toBeOnTheScreen();
      expect(screen.queryByRole('header', { name: 'Sexte' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Source : Oraison' })).toBeOnTheScreen();
    },
  );

  it('la grille garde le jour de l’heure lue, même un autre que celui du téléphone', async () => {
    await openApp('/office?date=2026-12-26&heure=none');
    await press('Laudes');
    expect(screen.getByRole('header', { name: 'Laudes' })).toBeOnTheScreen();
    expect(queryDate(/^Samedi 26 décembre 2026/)).toBeOnTheScreen();
  });

  it('au bout de la page, une touche mène à l’heure suivante du même jour ; après Complies, aucune', async () => {
    await openApp('/office?date=2026-12-26&heure=none');
    await press('Heure suivante : Vêpres');
    expect(screen.getByRole('header', { name: 'Vêpres' })).toBeOnTheScreen();
    expect(getParts()).toHaveAccessibleName(/Début/);
    await press('Heure suivante : Complies');
    expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
    expect(queryDate(/^Samedi 26 décembre 2026/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Heure suivante/ })).toBeNull();
  });

  it('le soir, Complies se dit « maintenant », seulement au jour du téléphone', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 21));
    await openApp(COMPLINE);
    expect(getHours().at(-1)).toHaveAccessibleName('Complies, maintenant');
    await act(() => testRouter.setParams({ date: '2026-12-25' }));
    expect(getHours().at(-1)).toHaveAccessibleName('Complies');
  });
});

describe('feuilles', () => {
  it('« Parties » liste l’heure, et dit ce que ce jour ne dit pas', async () => {
    // Mercredi de l'octave de Pâques.
    await openApp('/office?date=2026-04-08&heure=complies');
    await press(/^Parties, /);
    expect(screen.getByRole('header', { name: 'Parties : Complies' })).toBeOnTheScreen();
    expect(screen.getAllByText('pas ce jour-là')).toHaveLength(4);
    expect(screen.getByRole('button', { name: /^Cantique de Siméon/ })).toBeOnTheScreen();
  });

  it('à Matines, les psaumes et les leçons se rangent sous leur nocturne', async () => {
    // Les saints Innocents : trois nocturnes.
    await openApp('/office?date=2026-12-28&heure=matines');
    await press(/^Parties, /);
    for (const name of [
      /^Premier nocturne/,
      /^Deuxième nocturne/,
      /^Troisième nocturne/,
      /^Leçon 9/,
      /^Te Deum/,
    ]) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
  });

  it('« Source » nomme les textes de sa partie', async () => {
    await openApp(COMPLINE);
    await press('Source : Hymne');
    expect(screen.getByText(/Minor Special/)).toBeOnTheScreen();
  });
});

describe('sans onglet à lui', () => {
  it('« Découvrir » est allumé pendant qu’on lit une heure, et ramène à ses cartes', async () => {
    await openApp(COMPLINE);
    expect(screen.queryByRole('tab', { name: 'Office' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Découvrir' })).toBeSelected();
    await pressTab('Découvrir');
    expect(screen).toHavePathname('/decouvrir');
    await press('Les heures');
    expect(screen).toHavePathname('/office');
    expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
  });

  it('« Retour », sur la gravure, ramène d’où l’on vient', async () => {
    await openApp('/');
    await press('Sexte, maintenant');
    await press('Retour');
    expect(screen).toHavePathname('/');
  });
});

describe('jours', () => {
  it('le 24 décembre au soir : l’office du lendemain, dit en toutes lettres', async () => {
    await openApp('/office?date=2026-12-24&heure=complies');
    expect(queryDate(TONIGHT)).toBeOnTheScreen();
    expect(screen.getByText('Office du vendredi 25 décembre')).toBeOnTheScreen();
  });

  it('les Vêpres disent si elles sont les premières ou les secondes de leur office', async () => {
    await openApp('/office?date=2026-12-24&heure=vepres');
    expect(screen.getByText('In Nativitate Domini')).toBeOnTheScreen();
    expect(screen.getByText('Premières Vêpres du vendredi 25 décembre')).toBeOnTheScreen();
    await act(() => testRouter.setParams({ date: '2026-12-25', heure: 'vepres' }));
    expect(screen.getByText('Secondes Vêpres')).toBeOnTheScreen();
    // Une férie n'a que les siennes.
    await act(() => testRouter.setParams({ date: '2026-12-23', heure: 'vepres' }));
    expect(screen.getByRole('header', { name: 'Vêpres' })).toBeOnTheScreen();
    expect(screen.queryByText(/^(?:Premières|Secondes) Vêpres/)).toBeNull();
  });

  it('le Vendredi saint : ce qui ne se dit pas est écrit', async () => {
    await openApp('/office?date=2026-04-03&heure=complies');
    expect(screen.getAllByText('Pas de Gloria Patri ici.')).toHaveLength(4);
    const link = screen.getByRole('button', { name: /^Complies d’aujourd’hui, / });
    // Sur plusieurs lignes, à 200 %, il reste centré comme la page de titre.
    expect(within(link).getByText(/^Complies/)).toHaveStyle({ textAlign: 'center' });
  });

  it('un psaume se dit en français avec ses versets, son texte en latin', async () => {
    await openApp(COMPLINE);
    const heading = screen.getByRole('header', { name: 'Psaume 33, versets 2 à 11' });
    expect(heading.props.accessibilityLanguage).toBe('fr');
  });

  it('le cantique porte son nom français une seule fois, et les deux titres latins de nos textes', async () => {
    await openApp(COMPLINE);
    expect(screen.getAllByText('Cantique de Siméon', { includeHiddenElements: true })).toHaveLength(1);
    const part = screen.getByRole('header', { name: /^Cantique de Siméon, Canticum/ });
    expect(within(part).getByText(/Nunc dimittis/, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Canticum Simeonis' })).toBeOnTheScreen();
    await cleanup();
    // Le Vendredi saint, aucune partie ne le nomme : il porte les deux noms.
    await openApp('/office?date=2026-04-03&heure=complies');
    const named = screen.getByRole('header', { name: 'Cantique de Siméon, Canticum Simeonis' });
    expect(within(named).getByText('Canticum Simeonis', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});

it.each<[string, WindowSize]>([
  ['à 200 %', { width: 360, height: 740, fontScale: 2 }],
  ['à 200 % sur un petit écran', { width: 320, height: 640, fontScale: 2 }],
  ['couché', { width: 844, height: 390, fontScale: 1 }],
  ['sur une tablette', { width: 820, height: 1180, fontScale: 1 }],
])('%s, toute l’heure et ses commandes sont là', async (_, size) => {
  mockWindow = size;
  createSettingsSession(preferences).update({ prayerSize: 40 });
  await openApp(COMPLINE);
  expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
  expect(getHours()).toHaveLength(8);
  expect(screen.getByRole('button', { name: 'Source : Antienne à la Vierge' })).toBeOnTheScreen();
  expect(getParts()).toBeOnTheScreen();
});

it('changer de thème pendant la lecture refait les titres : repeints à leur place, ils perdaient leurs jambages', async () => {
  await openApp(COMPLINE);
  const readTitles = () =>
    ['Ad Completorium', 'Psaumes', 'Psaume 33 (2–11)'].map((title) =>
      screen.getAllByText(title, { includeHiddenElements: true }).at(0),
    );
  // Le lieu lu, dans la barre de lecture, a un interligne serré lui aussi.
  const before = [...readTitles(), within(getParts()).getByText(/^Début/)];
  await press('Aa, réglages de lecture');
  await userEvent.setup().press(screen.getByRole('radio', { name: 'Thème : Sombre' }));
  for (const title of before) expect(title).not.toBeOnTheScreen();
  for (const title of readTitles()) expect(title).toHaveStyle({ color: COLORS.dark.ink });
});

it('changer de thème pendant la lecture refait les lettrines : repeintes à leur place, elles se coupaient', async () => {
  // À la messe : Complies n’en a pas. À 200 %, taille des autres tests, la lettrine n’est qu’une initiale en gras.
  await openApp('/messe');
  const readCapital = () =>
    screen
      .getAllByText(/^\p{Lu}$/u, { includeHiddenElements: true })
      .find(({ props }) => StyleSheet.flatten(props.style).fontFamily === FONT.capital)!;
  const before = readCapital();
  await press('Aa, réglages de lecture');
  await userEvent.setup().press(screen.getByRole('radio', { name: 'Thème : Sombre' }));
  expect(before).not.toBeOnTheScreen();
  expect(readCapital()).toHaveStyle({ color: COLORS.dark.ink });
});

it('la traduction absente se dit une fois, et se retire d’un bouton', async () => {
  createSettingsSession(preferences).update({ language: 'both' });
  await openApp(COMPLINE);
  expect(screen.getAllByText(/^Les traductions françaises/)).toHaveLength(1);
  await press('Afficher le latin seul');
  expect(screen.queryByText(/^Les traductions françaises/)).toBeNull();
});

describe('minuit', () => {
  const passTime = async (now: Date) => {
    jest.setSystemTime(now);
    await act(async () => void jest.advanceTimersByTime(3_600_000));
  };

  it('ne change pas l’heure sous les yeux, ni au retour d’un autre onglet', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 23, 40));
    await openApp('/office');
    await passTime(new Date(2026, 11, 23, 23, 50));
    expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Matines d’aujourd’hui, jeudi 24 décembre' }),
    ).toBeOnTheScreen();
    await pressTab('Accueil');
    await returnToOffice();
    expect(screen).toHavePathname('/office');
    expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
  });

  it('après trois heures ailleurs, l’office revient à l’heure du moment, au jour du téléphone', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 22));
    await openApp(COMPLINE);
    await pressTab('Messe');
    jest.setSystemTime(new Date(2026, 11, 24, 1, 1));
    await returnToOffice();
    expect(queryDate(TONIGHT)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Matines' })).toBeOnTheScreen();
  });

  it('sans rien à reprendre, l’office ouvre Matines du jour nouveau, et propose les Complies d’avant', async () => {
    jest.setSystemTime(NIGHT);
    await openApp('/office');
    expect(screen.getByRole('header', { name: 'Matines' })).toBeOnTheScreen();
    expect(queryDate(TONIGHT)).toBeOnTheScreen();
    await press('Complies d’hier, mercredi 23 décembre');
    expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
    expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
  });

  it('une place trop ancienne ne retient pas la veille', async () => {
    jest.setSystemTime(NIGHT);
    keepLastNight(181);
    await openApp('/office');
    expect(queryDate(TONIGHT)).toBeOnTheScreen();
  });

  it('après le choix de la veille, et alors seulement, le lecteur d’écran va sur le titre', async () => {
    const send = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    const countFocused = async () => {
      await act(async () => void jest.advanceTimersByTime(500));
      return send.mock.calls.filter(([, event]) => event === 'focus').length;
    };
    jest.setSystemTime(NIGHT);
    await openApp('/office');
    expect(await countFocused()).toBe(0);
    await press('Complies d’hier, mercredi 23 décembre');
    expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
    expect(await countFocused()).toBe(1);
    send.mockRestore();
  });
});

describe('Accueil', () => {
  it('ouvre l’heure du moment d’une touche, à midi comme le soir', async () => {
    await openApp('/');
    await press('Sexte, maintenant');
    expect(screen).toHavePathname('/office');
    expect(screen.getByRole('header', { name: 'Sexte' })).toBeOnTheScreen();
  });

  it('y ramène après une autre heure choisie dans la grille', async () => {
    await openApp('/');
    await press('Sexte, maintenant');
    await press('Laudes');
    expect(screen.getByRole('header', { name: 'Laudes' })).toBeOnTheScreen();
    await pressTab('Accueil');
    await press('Sexte, maintenant');
    expect(screen.getByRole('header', { name: 'Sexte' })).toBeOnTheScreen();
  });

  it('passé minuit, les Complies commencées la veille y ont encore leur place', async () => {
    jest.setSystemTime(NIGHT);
    await openApp('/');
    expect(screen.getByRole('button', { name: 'Matines, maintenant' })).toBeOnTheScreen();
    // Écrite pendant que l'accueil n'est pas à l'écran, comme en lisant l'office.
    await pressTab('Messe');
    keepLastNight(40);
    await pressTab('Accueil');
    await press('Complies');
    expect(queryDate(LAST_NIGHT)).toBeOnTheScreen();
    expect(getParts()).toHaveAccessibleName(/Psaume 33/);
  });

  it('le soir d’un jour ordinaire', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 20));
    await openApp('/');
    await press('Complies, maintenant');
    expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
  });

  it('le soir d’une fête', async () => {
    jest.setSystemTime(new Date(2026, 11, 25, 20));
    await openApp('/');
    await press('Complies, maintenant');
    expect(queryDate(/^Vendredi 25 décembre 2026/)).toBeOnTheScreen();
  });

  it('« maintenant » vient de lui-même à dix-neuf heures', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 18, 59));
    await openApp('/');
    expect(screen.getByRole('button', { name: 'Vêpres, maintenant' })).toBeOnTheScreen();
    await act(async () => void jest.advanceTimersByTime(61_000));
    expect(screen.getByRole('button', { name: 'Complies, maintenant' })).toBeOnTheScreen();
  });
});

it('une heure qui ne se prépare pas garde sa tête et dit quoi faire ; « Réessayer » la prépare', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const build = jest.spyOn(hourPage, 'buildHourPage').mockImplementation(() => {
    throw new RangeError('Texte secret du 2026-12-23');
  });
  await openApp(COMPLINE);
  expect(screen.getByText('Nous n’avons pas pu préparer cette heure.')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Complies' })).toBeOnTheScreen();
  await press('Voir le détail');
  expect(screen.getByText(/RangeError/)).toBeOnTheScreen();
  expect(screen.queryByText(/Texte secret/)).toBeNull();
  await press('Fermer');
  build.mockRestore();
  await press('Réessayer');
  expect(screen.getByRole('button', { name: 'Source : Début' })).toBeOnTheScreen();
});

it('le cœur garde l’heure lue, et elle seule ; il l’ôte d’une seconde touche', async () => {
  const readFavourites = () => JSON.parse(preferences.get(PERSONAL_KEY) ?? '{}').favourites;
  await openApp(COMPLINE);
  await press('Favori');
  expect(screen.getByRole('button', { name: 'Favori' })).toBeSelected();
  expect(readFavourites()).toEqual([{ kind: 'hour', id: 'compline' }]);
  await press('Laudes');
  expect(screen.getByRole('button', { name: 'Favori' })).not.toBeSelected();
  await press('Complies');
  await press('Favori');
  expect(readFavourites()).toEqual([]);
});

it('ouvrir l’heure n’écrit aucune place : il faut avoir lu', async () => {
  await openApp(COMPLINE);
  await fireEvent(getParts(), 'layout', { nativeEvent: { layout: { height: 48 } } });
  expect(preferences.get('hour-place.v1')).toBeNull();
});
