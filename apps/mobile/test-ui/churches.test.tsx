// « Où se confesser » : la position demandée une fois, la ville écrite, la messe traditionnelle, et l'horaire remis à jour.
import { act, fireEvent, userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Keyboard, Linking, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { State, type LegacyTapGesture } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { changeDiary } from '../src/companion/use-diary';
import type { WindowSize } from '../src/layout/screen-shape';
import type { PositionPermission } from '../src/screens/churches/position-permission';
import { say } from '../src/ui/brief-notice';
import {
  confessio,
  goNorth,
  makeLibrary,
  PLACE,
  traditional,
  uuid,
} from '../test/churches/directory-fixtures';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { phoneAnswers } from './support/companion-ports';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockPhone = {
  permission: 'unasked' as PositionPermission,
  ask: jest.fn<Promise<string | null>, [string]>(),
};
jest.mock('../src/screens/churches/position-permission', () => ({
  readPositionPermission: () => Promise.resolve(mockPhone.permission),
}));
jest.mock('../src/screens/churches/confessio-port', () => ({
  askConfessio: (address: string) => mockPhone.ask(address),
}));

/** Le téléphone des tests est large ; la carte s'essaie sur un téléphone ordinaire. */
const PHONE: WindowSize = { width: 390, height: 844, fontScale: 1 };
let mockWindow: WindowSize | null = null;
jest.mock('../src/layout/use-safe-window', () => {
  const { useSafeWindow } = jest.requireActual<typeof import('../src/layout/use-safe-window')>(
    '../src/layout/use-safe-window',
  );
  return {
    useSafeWindow: () => {
      const window = useSafeWindow();
      return mockWindow ?? window;
    },
  };
});

/** Relevé du 23 décembre 2026, jour de ces tests. */
const RELEASE = { le: '2026-12-23', depuis: '2026-12-23T08:00:00.000Z' };
/** Seul fond de carte de la bibliothèque : le monde de loin, et la région d'une autre ville. Bourg-Inventé n'en a pas. */
const GROUND = ['map/4/8/8', 'map/8/129/128'];
/** Un lac sous cette ville. */
const LAKE = 'M0 0l1024 0 0 1024-1024 0z';
/** Le nombre par lequel react-native-svg écrit « nonzero ». */
const NONZERO = 1;
const MAPPED_PLACE = { name: 'Autreville', lat: -0.5, lon: 2 };
const churches = makeLibrary({
  confessio: {
    ...{ ...RELEASE, s: [uuid('a')] },
    e: [
      confessio(uuid('1'), { name: 'Église proche', lat: goNorth(1), dates: [1, 600, 660] }),
      confessio(uuid('2'), { name: 'Église lointaine', lat: goNorth(6), dates: [0, 1020, 1080] }),
      confessio(uuid('3'), { name: 'Église du sud', lat: -0.51, dates: [1, 600, 660] }),
      confessio(uuid('4'), { name: 'Église ouverte', lat: -0.508, dates: [0, 600, 1410] }),
    ],
  },
  traditional: {
    x: ['Dimanche à 10 h.'],
    e: [
      traditional(1, 'IBP', { name: 'Oratoire inventé', lat: goNorth(8), sentences: [0] }),
      traditional(2, 'FSSP', { name: 'Chapelle inventée', lat: goNorth(24) }),
      traditional(3, '', { name: 'Chapelle sans mention', lat: goNorth(0.1) }),
      traditional(4, 'ICRSP', { name: 'Oratoire du sud', lat: -0.492 }),
    ],
  },
  quiet: [
    { id: uuid('8'), name: 'Église muette', lat: goNorth(0.4) },
    { id: uuid('9'), name: 'Autre église muette', lat: goNorth(5) },
    { id: uuid('7'), name: 'Église muette du sud', lat: -0.49 },
  ],
  localMass: [{ name: 'Chapelle d’ailleurs', lat: goNorth(12), rite: 1, rules: [[127, 1020, 1080]] }],
  others: { 'churches/c-towns': ['Bourg-Inventé|00000|48|2|3'] },
});
deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => (GROUND.includes(name) ? { e: LAKE } : churches.readDocument(name)),
});

/** Midi à Paris, où sont ces églises : un poste réglé ailleurs voit les mêmes heures. */
const NOON_IN_PARIS = new Date('2026-12-23T11:00:00Z');
const NOT_AVAILABLE = { status: 'unavailable' } as const;
beforeEach(() => {
  takeReadyPhone();
  jest.setSystemTime(NOON_IN_PARIS);
  say('');
  mockWindow = null;
  mockPhone.permission = 'unasked';
  mockPhone.ask.mockReset();
  mockPhone.ask.mockResolvedValue(null);
  phoneAnswers.position = () => Promise.resolve(NOT_AVAILABLE);
});
afterEach(() => jest.restoreAllMocks());

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
const open = async (url = '/eglises') => {
  await openApp(url);
  await settle();
};
const press = async (role: 'button' | 'switch' | 'radio', name: string | RegExp) => {
  await userEvent.setup().press(screen.getByRole(role, { name }));
  await settle();
};
const chooseTown = (place = PLACE) => changeDiary((diary) => ({ ...diary, place }));

it('demande la position à la première ouverture, dit pourquoi, et montre l’église la plus proche', async () => {
  let answer = (_position: { status: 'found'; lat: number; lon: number }): void => undefined;
  phoneAnswers.position = () => new Promise((resolve) => (answer = resolve));
  await open();
  expect(screen.getByText(/Votre position ne quitte pas ce téléphone\.$/)).toBeOnTheScreen();
  expect(screen.queryByText(/Montréal/)).toBeNull();
  answer({ status: 'found', lat: 48, lon: 2 });
  await settle();
  expect(screen.getByText('L’église la plus proche de vous où l’on confesse bientôt')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Église proche' })).toBeOnTheScreen();
});

it('après un refus, ne redemande pas : elle demande la ville, et la garde', async () => {
  mockPhone.permission = 'refused';
  phoneAnswers.position = jest.fn(() => Promise.resolve(NOT_AVAILABLE));
  await open();
  expect(phoneAnswers.position).not.toHaveBeenCalled();
  expect(screen.getByText(/^Écrivez votre ville/)).toBeOnTheScreen();
  await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'bourg');
  const closeKeyboard = jest.spyOn(Keyboard, 'dismiss');
  await press('button', /^Bourg-Inventé/);
  expect(closeKeyboard).toHaveBeenCalled();
  expect(screen.getByText(/^L’église la plus proche de Bourg-Inventé/)).toBeOnTheScreen();
  expect(preferences.get('diary.v1') ?? '').not.toBe('');
});

it('« Messe traditionnelle » : chaque lieu dit sa communauté ; un lieu qui n’en nomme pas n’y est pas', async () => {
  chooseTown();
  await open();
  await press('switch', 'Messe traditionnelle');
  await press('button', 'Chercher plus loin');
  expect(screen.getAllByRole('button', { name: /Oratoire inventé.*\(IBP\)/s })).not.toEqual([]);
  expect(screen.getByRole('button', { name: /Chapelle inventée.*\(FSSP\)/s })).toBeOnTheScreen();
  // LocalMass dit la messe traditionnelle, sans dire par qui.
  const other = { name: /Chapelle d’ailleurs.*communauté non indiquée/s };
  expect(screen.getByRole('button', other)).toBeOnTheScreen();
  expect(screen.queryByText('Chapelle sans mention')).toBeNull();
});

it('la fiche d’un lieu : ses offices, d’où il vient, et l’app de cartes du téléphone', async () => {
  const openLink = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  await open('/eglise/node-1');
  expect(screen.getByText('Messe traditionnelle, Institut du Bon-Pasteur (IBP)')).toBeOnTheScreen();
  expect(screen.getByText('Offices annoncés')).toBeOnTheScreen();
  expect(screen.getByText('Lieu : © les contributeurs d’OpenStreetMap')).toBeOnTheScreen();
  await press('button', 'Itinéraire');
  expect(openLink).toHaveBeenCalledWith(expect.stringMatching(/^geo:/));
});

describe('la carte', () => {
  const map = { name: /^Carte des églises/ };

  it('a son fond : elle se montre, et ses sources se lisent depuis elle, pas au pied de l’écran', async () => {
    chooseTown(MAPPED_PLACE);
    await open();
    expect(screen.getByLabelText(map.name)).toBeOnTheScreen();
    expect(screen.queryByText(/ODbL/)).toBeNull();
    expect(screen.queryByText('Sources des horaires')).toBeNull();
    await press('button', /^© OpenStreetMap/);
    expect(screen.getByText(/^Horaires : Confessio, au .*\(ODbL\)$/)).toBeOnTheScreen();
    expect(screen.getByText('Fond de carte : OpenFreeMap')).toBeOnTheScreen();
  });

  const openMap = async (window: WindowSize | null = PHONE) => {
    mockWindow = window;
    chooseTown(MAPPED_PLACE);
    await open();
  };
  const row = (name: string) => screen.queryAllByRole('button', { name: new RegExp(`^${name}`, 'u') });
  /** Le doigt descend au milieu de la carte jusqu'à toucher cette église : toutes ont ici la même longitude. */
  const touch = async (name: string) => {
    for (let y = 140; y < 480; y += 12) {
      const x = PHONE.width / 2;
      await act(async () =>
        fireGestureHandler<LegacyTapGesture>(getByGestureTestId('map-tap'), [
          { state: State.BEGAN, x, y },
          { state: State.ACTIVE, x, y },
          { state: State.END, x, y },
        ]),
      );
      await settle();
      const peek = screen.queryByTestId('church-peek');
      if (peek !== null && within(peek).queryByRole('header', { name }) !== null) return;
    }
    throw new Error(`« ${name} » ne se touche nulle part sur la carte.`);
  };
  it('peint d’après le sens des contours : deux parcs superposés restent verts, une île reste vide', async () => {
    await openMap();
    const lakes = screen.root?.queryAll(({ props }) => props.d === LAKE) ?? [];
    expect(lakes).not.toHaveLength(0);
    for (const { props } of lakes) expect(props.fillRule).toBe(NONZERO);
  });

  const countShown = () => String(screen.getByTestId('panel-count').props.children);

  it('prend tout l’écran ; le panneau compte les églises de la vue, la plus proche d’abord', async () => {
    await openMap();
    expect(countShown()).toBe('4 églises');
    expect(screen.getByText(/^2 avec une heure connue\. La plus proche d’abord\.$/)).toBeOnTheScreen();
    const distances = within(screen.getByTestId('map-panel'))
      .getAllByText(/^\d+(,\d+)?\s(m|km)$/u)
      .map(({ props }) => String(props.children));
    // Celles qui ont une heure, puis les autres.
    expect(distances.map((words) => words.replace(/\s/u, ' '))).toEqual([
      '900 m',
      '1,1 km',
      '900 m',
      '1,1 km',
    ]);
    expect(screen.getByRole('button', { name: 'Autour de moi' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Agrandir la carte' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Voir plus large' })).toBeOnTheScreen();
  });

  it('chaque pastille filtre la carte et la liste ; « Tout effacer » les ôte toutes', async () => {
    await openMap();
    await press('switch', 'Confession maintenant');
    expect(countShown()).toBe('1 église');
    expect(row('Église ouverte')).toHaveLength(1);
    expect(row('Église du sud')).toHaveLength(0);
    // À côté du nombre, pas dans la rangée : une pastille de plus y pousserait les autres sous le doigt.
    const clear = within(screen.getByTestId('map-panel')).getByRole('button', { name: 'Tout effacer' });
    expect(screen.getAllByRole('button', { name: 'Tout effacer' })).toEqual([clear]);
    await press('button', 'Tout effacer');
    expect(countShown()).toBe('4 églises');
    expect(screen.queryByRole('button', { name: 'Tout effacer' })).toBeNull();
    await press('switch', 'Heure connue');
    expect(countShown()).toBe('2 églises');
    await press('switch', 'Messe traditionnelle');
    // Ensemble : aucune église de cette messe n'a ici d'heure connue.
    expect(countShown()).toBe('Aucune église');
    expect(screen.getByText(/Aucune église ne répond à vos filtres/)).toBeOnTheScreen();
    await press('switch', 'Heure connue');
    expect(countShown()).toBe('1 église');
  });

  it('rien ne répond : elle propose d’élargir, et dit s’il n’y a rien à portée', async () => {
    await openMap();
    await press('button', /^Communauté/);
    await press('radio', 'Communauté : Bon-Pasteur');
    await press('button', 'Revenir à la carte');
    expect(countShown()).toBe('Aucune église');
    await press('button', 'Élargir la carte');
    // Le seul lieu de cette communauté est à des milliers de kilomètres.
    expect(screen.getByText(/Aucune église ne répond, même en élargissant/)).toBeOnTheScreen();
  });

  it('les filtres ouverts : le jour et la communauté, et le nombre d’églises qui répondent', async () => {
    await openMap();
    await press('button', /^Jour de confession/);
    expect(screen.getByRole('header', { name: 'Filtrer les églises' })).toBeOnTheScreen();
    await press('radio', /24 décembre/);
    await press('button', 'Voir 1 église');
    expect(countShown()).toBe('1 église');
    expect(screen.getByRole('button', { name: 'Jour de confession : Demain' })).toBeOnTheScreen();
  });

  it('une église touchée : sa fiche monte, avec son nom, sa distance, son heure et son rite', async () => {
    await openMap();
    await touch('Église ouverte');
    // La liste descend derrière la fiche : un lecteur d'écran n'entend que la fiche.
    const peek = within(screen.getByTestId('church-peek'));
    expect(peek.getByText(/^Confession : maintenant, jusqu’à 23/)).toBeOnTheScreen();
    expect(screen.queryByTestId('map-panel')).toBeNull();
    expect(screen.getByText(/, à 900\sm$/u)).toBeOnTheScreen();
    expect(screen.getByText('Rite non indiqué')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Voir' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Itinéraire' })).toBeOnTheScreen();
    await press('button', 'Fermer');
    expect(screen.queryByTestId('church-peek')).toBeNull();
    expect(screen.getByTestId('map-panel')).toBeOnTheScreen();
  });

  it('un filtre choisi ferme la fiche : elle cacherait ses réponses, ou qu’il n’y en a pas', async () => {
    await openMap();
    await touch('Église ouverte');
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeOnTheScreen();
    await press('switch', 'Heure connue');
    expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull();
    expect(screen.queryByTestId('church-card')).toBeNull();
  });

  it('à 200 %, la fiche s’arrête sous les filtres : ses mots défilent, ses boutons restent', async () => {
    await openMap({ ...PHONE, fontScale: 2 });
    await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'oratoire du sud');
    await press('button', /^Oratoire du sud/);
    const card = screen.getByTestId('church-card');
    const { maxHeight } = StyleSheet.flatten(card.props.style as StyleProp<ViewStyle>) ?? {};
    // Sous le champ et les pastilles, deux touches de 48 au moins ; sur les onglets, qui prennent deux lignes.
    expect(maxHeight).toBeLessThan(PHONE.height - 2 * 48 - 2 * 48);
    const words = within(within(card).getByTestId('church-card-words'));
    expect(words.getByText('Messe traditionnelle, Institut du Christ-Roi (ICRSP)')).toBeOnTheScreen();
    expect(words.queryByRole('button')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Itinéraire' })).toBeOnTheScreen();
  });

  it('une fiche qui couvre toute la carte ôte aussi les boutons : ils passeraient sous le champ', async () => {
    await openMap({ ...PHONE, fontScale: 2 });
    expect(screen.getByRole('button', { name: 'Autour de moi' })).toBeOnTheScreen();
    await touch('Église ouverte');
    const card = screen.getByTestId('church-card');
    await act(async () => fireEvent(card, 'layout', { nativeEvent: { layout: { height: 540 } } }));
    expect(screen.queryByRole('button', { name: 'Autour de moi' })).toBeNull();
    await press('button', 'Fermer');
    expect(screen.getByRole('button', { name: 'Autour de moi' })).toBeOnTheScreen();
  });

  it('chercher une église y amène la carte, sans changer le lieu d’où l’on part', async () => {
    await openMap();
    await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'oratoire du sud');
    await press('button', /^Oratoire du sud/);
    expect(screen.getByRole('header', { name: 'Oratoire du sud' })).toBeOnTheScreen();
    expect(screen.getByText('Messe traditionnelle, Institut du Christ-Roi (ICRSP)')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('Autreville')).toBeOnTheScreen();
  });

  it('sur un écran large, la liste est à côté, et la fiche y prend sa place', async () => {
    await openMap(null);
    expect(countShown()).toBe('4 églises');
    expect(screen.queryByTestId('map-panel')).toBeNull();
    expect(row('Église ouverte')).toHaveLength(1);
    await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'oratoire du sud');
    const [found] = row('Oratoire du sud');
    if (found === undefined) throw new Error('Aucune réponse.');
    await userEvent.setup().press(found);
    await settle();
    expect(screen.getByRole('header', { name: 'Oratoire du sud' })).toBeOnTheScreen();
    expect(row('Église ouverte')).toHaveLength(0);
  });

  it('n’a pas de fond : la liste seule, rangée par distance, sans carte ni crédit de fond', async () => {
    chooseTown();
    await open();
    expect(screen.queryByLabelText(map.name)).toBeNull();
    expect(screen.queryByText(/OpenStreetMap/)).toBeNull();
    expect(screen.queryByText(/carte/i)).toBeNull();
    const names = () =>
      screen.getAllByRole('button', { name: /^Église (proche|lointaine).*Confession : /s }).length;
    expect(names()).toBe(2);
    await press('button', 'Sources des horaires');
    expect(screen.getByText(/^Horaires : Confessio, au .*\(ODbL\)$/)).toBeOnTheScreen();
    expect(screen.queryByText(/OpenFreeMap|OpenMapTiles|Carte/)).toBeNull();
  });

  it('sans elle, « Chercher plus loin » élargit la liste', async () => {
    chooseTown();
    await open();
    expect(screen.queryByText('Chapelle d’ailleurs')).toBeNull();
    await press('button', 'Chercher plus loin');
    expect(screen.getByText('Chapelle d’ailleurs')).toBeOnTheScreen();
  });
});

it('chaque heure dit qu’elle est celle d’une confession, et de quand est le relevé', async () => {
  chooseTown();
  await open();
  const hours = screen
    .getAllByText(/\d+\sh(\s\d+)?/)
    .map(({ props }) => String(props.children).replaceAll(/\s/gu, ' '));
  expect(hours.length).toBeGreaterThan(2);
  expect(hours.filter((words) => !words.startsWith('Confession : '))).toEqual([]);
  // Dans la proposition, puis en tête de la liste.
  expect(screen.getAllByText(/^Horaire de Confessio au 23 décembre 2026/)).toHaveLength(2);
});

describe('une église sans horaire connu', () => {
  it('se dit la plus proche, à part de celle où l’on confesse', async () => {
    chooseTown();
    await open();
    const nearer = { name: /Plus près encore, à 400 m.*Église muette.*à demander sur place/s };
    expect(screen.getByRole('button', nearer)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: '2 églises sans heure connue' })).toBeOnTheScreen();
    expect(screen.getByText('Autre église muette')).toBeOnTheScreen();
    await press('radio', /24 décembre/);
    expect(screen.queryByText('Autre église muette')).toBeNull();
  });

  it('se trouve par son nom, et sa fiche dit de demander sur place', async () => {
    chooseTown();
    await open();
    await userEvent.setup().type(screen.getByLabelText('Ville, code postal ou église'), 'autre église');
    await press('button', /^Autre église muette/);
    expect(screen.getByText('Heures de confession à demander sur place.')).toBeOnTheScreen();
    expect(
      screen.getByText(/ne connaît pas d’horaire pour cette église, au 23 décembre 2026/),
    ).toBeOnTheScreen();
  });
});

it('chaque jour à choisir a au moins 44 points', async () => {
  chooseTown();
  await open();
  const days = screen.getAllByRole('radio').map(({ props }) => StyleSheet.flatten(props.style));
  expect(days).toHaveLength(8);
  for (const day of days) {
    expect(day).toMatchObject({ minWidth: 44 });
    expect(Number(day.minHeight)).toBeGreaterThanOrEqual(44);
  }
  // Le téléphone des tests est assez large pour huit cases ; `countDayColumns` s'essaie à part.
  expect(new Set(days.map(({ flexBasis }) => flexBasis))).toEqual(new Set(['11%']));
});

it('met l’horaire à jour en arrière-plan, sans dire où l’on est, une fois par jour', async () => {
  chooseTown();
  const events = [{ church_uuid: uuid('1'), events: [{ start: '2026-12-23T20:00:00', end: null }] }];
  const row = { website_uuid: uuid('a'), updated_at: '2026-12-23T09:00:00Z', events_by_churches: events };
  mockPhone.ask.mockResolvedValue(JSON.stringify([{ ...row, schedules_by_churches: [] }]));
  await open();
  expect(screen.getAllByText(/^Confession : aujourd’hui à partir de 20/).length).toBeGreaterThan(0);
  expect(mockPhone.ask.mock.calls).toEqual([
    [expect.stringMatching(/schedulings\?limit=100&offset=0&updated_from=2026-12-23T08%3A00%3A00\.000Z$/)],
  ]);
  expect(preferences.get('churches-update.v1')).not.toBeNull();
  await open();
  expect(mockPhone.ask).toHaveBeenCalledTimes(1);
});

it('une mise à jour coupée reprend dès que l’on revient, le jour même', async () => {
  const page = Array(100).fill({ website_uuid: uuid('b'), updated_at: '2026-12-24T09:00:00Z' });
  const empty = { schedules_by_churches: [], events_by_churches: [] };
  // Un autre jour que l'essai d'avant : l'app retient le jour où elle a tout reçu.
  jest.setSystemTime(new Date(2026, 11, 24, 12));
  chooseTown();
  mockPhone.ask.mockResolvedValueOnce(JSON.stringify(page.map((row) => ({ ...row, ...empty }))));
  await open();
  // Une page, puis le réseau se coupe.
  expect(mockPhone.ask).toHaveBeenCalledTimes(2);
  mockPhone.ask.mockResolvedValue('[]');
  await open();
  expect(mockPhone.ask).toHaveBeenCalledTimes(3);
  expect(mockPhone.ask.mock.calls[2]?.[0]).toContain('updated_from=2026-12-24T09%3A00%3A00.000Z');
  await open();
  expect(mockPhone.ask).toHaveBeenCalledTimes(3);
});
