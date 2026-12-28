// Chapelet sans aucun texte de la bibliothèque : le dessin de la maquette, avec la vraie base latine. L'ordre, les gestes,
// la vibration, la place gardée, et ce que dit le lecteur d'écran.
import { act, fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, StyleSheet, Vibration } from 'react-native';
import { readPublicRosaries } from '../src/companion/public-rosaries';
import type { RosaryBeadStep } from '../src/companion/texts';
import type { AppSettings } from '../src/preferences/settings';
import { createSettingsSession } from '../src/preferences/stored-settings';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

// Une bibliothèque vide : l'app construite sans aucun texte.
deliverLibrary({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary: null },
  ...{ rows: { all: () => [] }, close: () => undefined },
});

const PLACE_KEY = 'rosary-place.v1';
const HOUR = 3_600_000;
const STEPS = readPublicRosaries(null, 'simple').rosaries[0]!.series.joyful.steps;
const AVE_MARIA = /^Ave María/;

const announceSpy = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
  .mockImplementation(() => undefined);
const vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);

// Mercredi 23 décembre 2026, à midi : les mystères glorieux.
beforeEach(() => void takeReadyPhone());

const wait = (milliseconds: number) => act(async () => void jest.advanceTimersByTime(milliseconds));
const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
const choose = (name: string) => userEvent.setup().press(screen.getByRole('radio', { name }));
const set = (patch: Partial<AppSettings>) => createSettingsSession(preferences).update(patch);
const listAnnounced = () => announceSpy.mock.calls.map(([sentence]) => sentence);

/** Le nom du pas : un bouton pour le lecteur d'écran, qui dit la prière et sa place. */
const getStep = () => {
  const [step] = screen.root!.queryAll(({ props }) =>
    (props.accessibilityActions ?? []).some(({ label }: { label: string }) => label === 'Grain précédent'),
  );
  return step!;
};
const expectPlace = (name: string) => expect(getStep()).toHaveAccessibleName(name);

const readPlace = () => JSON.parse(preferences.get(PLACE_KEY) ?? 'null');
const savePlace = (place: object) =>
  preferences.set(
    PLACE_KEY,
    JSON.stringify({ rosary: 'rosaire', series: 'joyful', step: 0, savedAt: Date.now() - 1000, ...place }),
  );
const openAt = async (step: number, place: object = {}, address = '/chapelet') => {
  savePlace({ step, ...place });
  await openApp(address);
};
const findStep = (isWanted: (step: RosaryBeadStep) => boolean) => STEPS.findIndex(isWanted);
const findAve = (decade: number, rank: number) =>
  findStep(({ mystery }) => mystery === decade - 1) + 1 + rank;
const FOURTH_AVE = findAve(1, 4);
const FOURTH_AVE_WORDS = 'Je vous salue, Marie, 4 sur 10, 1ᵉʳ mystère : L’Annonciation';

/** La vue qui reçoit les gestes de la page. */
const getPage = () => {
  let page = getStep();
  while (page.props.onResponderGrant === undefined) page = page.parent!;
  return page;
};
const getScroll = () => screen.root!.queryAll(({ props }) => props.scrollEventThrottle === 16)[0]!;
const touchEvent = (move: { x: number; y: number }) => ({
  nativeEvent: { pageX: 200 + move.x, pageY: 400 + move.y, timestamp: Date.now() },
});
/** Pose le doigt sur la page, le déplace, le lève ; `after` : temps depuis le geste d'avant. */
async function touchPage(move = { x: 0, y: 0 }, after = 1000) {
  await wait(after);
  await fireEvent(getPage(), 'responderGrant', touchEvent({ x: 0, y: 0 }));
  await fireEvent(getPage(), 'responderRelease', touchEvent(move));
}
const askFor = (actionName: string) =>
  fireEvent(getStep(), 'accessibilityAction', { nativeEvent: { actionName } });

// En premier : l'app ne reprend qu'une fois par lancement, et ce fichier n'en fait qu'un.
it('au lancement, un chapelet interrompu se rouvre à son grain, et « Retour » mène à l’accueil', async () => {
  savePlace({ step: FOURTH_AVE });
  await openApp('/');
  expect(screen).toHavePathname('/chapelet');
  expectPlace(FOURTH_AVE_WORDS);
  await press('Retour');
  expect(screen).toHavePathname('/');
  // Quitter n'est pas finir : la place reste.
  expect(readPlace()).toMatchObject({ rosary: 'rosaire', step: FOURTH_AVE });
});

describe('à l’ouverture', () => {
  it('la croix, les mystères du jour, le latin de la base ; rien n’est encore gardé', async () => {
    await openApp('/chapelet');
    expect(screen.getByRole('header', { name: 'Le chapelet' })).toBeOnTheScreen();
    expectPlace('Au nom du Père');
    expect(screen.getByText(/^In nómine Patris/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    expect(screen.getAllByRole('radio').map(({ props }) => props.accessibilityLabel)).toEqual([
      ...['Mystères : Joyeux', 'Mystères : Douloureux', 'Mystères : Glorieux'],
    ]);
    expect(screen.getByRole('radio', { name: 'Mystères : Glorieux' })).toBeChecked();
    expect(readPlace()).toBeNull();
  });

  it('une autre série se choisit avant de commencer', async () => {
    await openApp('/chapelet');
    await choose('Mystères : Joyeux');
    await press('Suivant');
    expectPlace('Notre Père');
    expect(readPlace()).toMatchObject({ series: 'joyful', step: 1 });
    expect(screen.queryAllByRole('radio')).toEqual([]);
  });

  it('les mystères lumineux s’ouvrent de « Chapelets »', async () => {
    await openApp('/chapelets');
    await press('Mystères lumineux Cinq dizaines');
    expect(screen).toHavePathname('/chapelet');
    expect(screen.getByRole('radio', { name: 'Mystères : Lumineux' })).toBeChecked();
  });

  it('un lien vers un mystère y mène droit, même si un chapelet est interrompu', async () => {
    await openAt(FOURTH_AVE, {}, '/chapelet?serie=luminous&mystere=2');
    expectPlace('Les Noces de Cana, 2ᵉ mystère');
    // Ni passage ni méditation dans la base : la page n'en laisse pas la place.
    expect(screen.queryByText('Méditation')).toBeNull();
  });

  it('un chapelet que l’app n’a pas le dit, et mène à celui du jour', async () => {
    await openApp('/chapelet?forme=mercy');
    await press('Prier le chapelet du jour');
    expectPlace('Au nom du Père');
  });
});

describe('le chapelet entier', () => {
  it('de la croix à « Terminer » : chaque pas dit une fois, son latin à l’écran', async () => {
    await openAt(0, {}, '/chapelet?serie=joyful');
    for (const [rank, step] of STEPS.entries()) {
      if (step.prayers.includes('ave')) expect(screen.getByText(AVE_MARIA)).toBeOnTheScreen();
      if (rank === STEPS.length - 1) break;
      const name = step.mystery === null ? 'Suivant' : 'Prier la dizaine';
      await fireEvent.press(screen.getByRole('button', { name }));
      await wait(1000);
    }
    const said = listAnnounced();
    expect(said).toHaveLength(STEPS.length - 1);
    expect(said.filter((sentence, rank) => sentence === said[rank - 1])).toEqual([]);
    expect(screen.getByText(/^Salve, Regína/)).toBeOnTheScreen();
    await press('Terminer');
    expect(screen).toHavePathname('/');
    expect(readPlace()).toBeNull();
  });

  it('au dernier pas, la page ne fait plus rien ; un doigt qui rebondit ne ferme pas', async () => {
    await openAt(STEPS.length - 2);
    await press('Suivant');
    announceSpy.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));
    await touchPage();
    expect(screen).toHavePathname('/chapelet');
    expect(announceSpy).not.toHaveBeenCalled();
    // Rien ne compte ni ne félicite.
    expect(screen.queryByText(/bravo|félicit|terminé|jours/i)).toBeNull();
  });
});

describe('avancer et reculer', () => {
  it('toute la page avance d’un grain, se dit une seule fois, et garde sa place', async () => {
    await openAt(FOURTH_AVE);
    expectPlace(FOURTH_AVE_WORDS);
    await touchPage();
    expect(listAnnounced()).toEqual([FOURTH_AVE_WORDS.replace('4 sur', '5 sur')]);
    expect(readPlace()).toMatchObject({ series: 'joyful', step: FOURTH_AVE + 1 });
  });

  it('« Précédent » et glisser vers la droite reculent, glisser vers la gauche avance', async () => {
    await openAt(FOURTH_AVE);
    await press('Précédent');
    expect(readPlace().step).toBe(FOURTH_AVE - 1);
    await touchPage({ x: 90, y: 5 });
    expect(readPlace().step).toBe(FOURTH_AVE - 2);
    await touchPage({ x: -90, y: 5 });
    expect(readPlace().step).toBe(FOURTH_AVE - 1);
  });

  it.each([
    ['Suivant', 1],
    ['Précédent', -1],
  ])('« %s » : deux appuis trop proches n’en font qu’un', async (name, direction) => {
    await openAt(FOURTH_AVE);
    for (const elapsed of [0, 80]) {
      await wait(elapsed);
      await fireEvent.press(screen.getByRole('button', { name }));
    }
    expect(readPlace().step).toBe(FOURTH_AVE + direction);
    await wait(1000);
    await fireEvent.press(screen.getByRole('button', { name }));
    expect(readPlace().step).toBe(FOURTH_AVE + 2 * direction);
  });

  it('un défilement, un doigt qui arrête la page ou un trait vers le haut n’avancent jamais', async () => {
    await openAt(FOURTH_AVE);
    await touchPage({ x: 0, y: -200 });
    await fireEvent.scroll(getScroll(), { nativeEvent: { contentOffset: { x: 0, y: 40 } } });
    await touchPage({ x: 0, y: 0 }, 60);
    expect(readPlace().step).toBe(FOURTH_AVE);
    expect(announceSpy).not.toHaveBeenCalled();
    await touchPage({ x: 0, y: 0 }, 200);
    expect(readPlace().step).toBe(FOURTH_AVE + 1);
  });

  it('le lecteur d’écran avance et recule par ses actions, aussi vite qu’on veut', async () => {
    await openAt(FOURTH_AVE);
    for (const action of ['activate', 'activate', 'previous']) await askFor(action);
    expect(readPlace().step).toBe(FOURTH_AVE + 1);
  });
});

describe('la vibration', () => {
  const [SHORT, TWICE, LONG] = [30, [0, 40, 90, 40], 220];

  it('deux coups au Pater et au mystère, un coup bref à l’Ave, long au Gloria', async () => {
    await openApp('/chapelet');
    for (let step = 0; step < 19; step++) {
      await wait(1000);
      await askFor('activate');
    }
    // Pater, trois Ave, Gloria, mystère, Pater, dix Ave, Gloria, mystère.
    expect(vibrateSpy.mock.calls.map(([pattern]) => pattern)).toEqual([
      ...[TWICE, SHORT, SHORT, SHORT, LONG],
      ...[TWICE, TWICE, ...Array.from({ length: 10 }, () => SHORT), LONG, TWICE],
    ]);
  });

  it('jamais en reculant, ni quand elle est coupée', async () => {
    await openAt(FOURTH_AVE);
    await askFor('previous');
    await screen.unmount();
    set({ rosaryVibration: false });
    await openAt(FOURTH_AVE);
    await touchPage();
    expect(vibrateSpy).not.toHaveBeenCalled();
  });
});

describe('la reprise', () => {
  const THIRD_DECADE = findAve(3, 6);

  it('rouvert avant trois heures, le chapelet reprend ; plus tard, il commence', async () => {
    await openAt(THIRD_DECADE, { savedAt: Date.now() - 2 * HOUR });
    expectPlace('Je vous salue, Marie, 6 sur 10, 3ᵉ mystère : La Nativité');
    await screen.unmount();
    await openAt(THIRD_DECADE, { savedAt: Date.now() - 4 * HOUR });
    expectPlace('Au nom du Père');
    expect(readPlace()).toBeNull();
  });

  it('minuit passe : ni le grain ni les mystères ne changent', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 23, 55));
    await openApp('/chapelet');
    await press('Suivant');
    await screen.unmount();
    // Jeudi : les mystères joyeux.
    await wait(HOUR);
    await openApp('/chapelet');
    expect(readPlace()).toMatchObject({ series: 'glorious', step: 1 });
    expectPlace('Notre Père');
  });

  it('« Reprendre là où j’étais » coupé : rien ne se reprend, aucune place ne se garde', async () => {
    set({ resumeReading: false });
    await openAt(FOURTH_AVE);
    expectPlace('Au nom du Père');
    preferences.remove(PLACE_KEY);
    await touchPage();
    expectPlace('Notre Père');
    expect(readPlace()).toBeNull();
  });
});

it('le texte masqué : le nom et le compte restent, le texte part', async () => {
  set({ showRosaryText: false });
  await openAt(FOURTH_AVE);
  expectPlace(FOURTH_AVE_WORDS);
  expect(screen.queryByText(AVE_MARIA)).toBeNull();
});

it('de la main gauche, « Suivant » passe à gauche, sous le pouce', async () => {
  set({ hand: 'left' });
  await openAt(FOURTH_AVE);
  const row = screen.getByRole('button', { name: 'Suivant' }).parent!;
  expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row-reverse');
});

it('le thème « Église » n’a aucune gravure ; le mystère garde son nom', async () => {
  const countPictures = () => screen.root!.queryAll(({ type }) => /Image/.test(String(type))).length;
  await openApp('/chapelet?serie=joyful&mystere=1');
  expect(countPictures()).toBeGreaterThan(0);
  await screen.unmount();
  set({ theme: 'church' });
  await openApp('/chapelet?serie=joyful&mystere=1');
  expect(countPictures()).toBe(0);
  expectPlace('L’Annonciation, 1ᵉʳ mystère');
});

it('le cœur garde ce chapelet', async () => {
  await openApp('/chapelet');
  await press('Favori');
  expect(screen.getByRole('button', { name: 'Favori' })).toBeSelected();
});
