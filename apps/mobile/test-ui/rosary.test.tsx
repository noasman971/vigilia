// Chapelet, avec la vraie base latine et des textes français de fantaisie : l'ordre, les gestes, la place gardée, la
// feuille des réglages, et ce que dit le lecteur d'écran.
import { act, fireEvent, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, ScrollView, StyleSheet, Vibration } from 'react-native';
import type { RosaryFormId } from '../src/devotions/rosary-forms';
import { ROSARY_STEPS } from '../src/devotions/rosary-steps';
import type { WindowSize } from '../src/layout/screen-shape';
import type { AppSettings } from '../src/preferences/settings';
import { createSettingsSession, loadSettings } from '../src/preferences/stored-settings';
import { SAMPLE_ROSARY } from '../test/devotions/rosary-sample';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const PHONE: WindowSize = { width: 390, height: 844, fontScale: 1 };
let mockWindow = PHONE;
jest.mock('../src/layout/use-safe-window', () => ({ useSafeWindow: () => mockWindow }));

deliverLibrary({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary: SAMPLE_ROSARY },
  ...{ rows: { all: () => [] }, close: () => undefined },
});

const PLACE_KEY = 'rosary-place.v1';
const HIDDEN = { includeHiddenElements: true };

const announceSpy = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
  .mockImplementation(() => undefined);
const vibrateSpy = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);

beforeEach(() => {
  // Mercredi 23 décembre 2026, à midi : les mystères glorieux.
  takeReadyPhone();
  mockWindow = PHONE;
});

const wait = (milliseconds: number) => act(async () => void jest.advanceTimersByTime(milliseconds));
const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
const choose = (name: string) => userEvent.setup().press(screen.getByRole('radio', { name }));
const flip = (name: string) => userEvent.setup().press(screen.getByRole('switch', { name }));
const set = (patch: Partial<AppSettings>) => createSettingsSession(preferences).update(patch);
const listAnnounced = () => announceSpy.mock.calls.map(([sentence]) => sentence);

/** Page entière : pour le lecteur d'écran, un seul bouton, dont le nom dit la prière et sa place. */
const getPage = () => {
  const [page] = screen.root!.queryAll(({ props }) =>
    (props.accessibilityActions ?? []).some(({ label }: { label: string }) => label === 'Grain précédent'),
  );
  return page!;
};
const expectPlace = (name: string) => expect(getPage()).toHaveAccessibleName(name);

const openSheet = () => press('Mystères et réglages du chapelet');
/** Ferme la feuille, et attend qu'elle soit partie. */
const closeSheet = async () => {
  await press('Fermer');
  await wait(1000);
};

/** Rang d'un pas : `findStep('simple', 1, 'ave', 4)`. */
function findStep(form: RosaryFormId, decade: number | null, prayer: string, rank?: number): number {
  const found = ROSARY_STEPS[form].findIndex(
    (step) =>
      step.kind === 'prayer' &&
      step.decade === decade &&
      step.prayers[0] === prayer &&
      step.count?.rank === rank,
  );
  if (found < 0) throw new Error(`Aucun pas ${decade} ${prayer} ${rank} dans ${form}.`);
  return found;
}
const findMystery = (form: RosaryFormId, decade: number) =>
  ROSARY_STEPS[form].findIndex((step) => step.kind === 'mystery' && step.decade === decade);

const readPlace = () => JSON.parse(preferences.get(PLACE_KEY) ?? 'null');
const savePlace = (place: object) =>
  preferences.set(
    PLACE_KEY,
    JSON.stringify({ form: 'simple', series: 'joyful', step: 0, savedAt: Date.now() - 1000, ...place }),
  );
const openAt = async (step: number, place: object = {}, address = '/chapelet') => {
  savePlace({ step, ...place });
  await openApp(address);
};
const FOURTH_AVE = findStep('simple', 1, 'ave', 4);
const LAST_STEP = ROSARY_STEPS.simple.length - 1;

const touchEvent = (move: { x: number; y: number }) => ({
  nativeEvent: { pageX: 200 + move.x, pageY: 400 + move.y, timestamp: Date.now() },
});
const putFinger = () => fireEvent(getPage(), 'responderGrant', touchEvent({ x: 0, y: 0 }));
const moveFinger = (move: { x: number; y: number }) =>
  fireEvent(getPage(), 'responderMove', touchEvent(move));
const liftFinger = (move = { x: 0, y: 0 }) => fireEvent(getPage(), 'responderRelease', touchEvent(move));
/** Pose le doigt sur la page, le déplace, le lève ; `after` : temps depuis le geste d'avant. */
async function touchPage(move = { x: 0, y: 0 }, after = 1000) {
  await wait(after);
  await putFinger();
  await liftFinger(move);
}
/** Le défilement de la page ; les pastilles et la feuille ont le leur. */
const getScroll = () => screen.root!.queryAll(({ props }) => props.scrollEventThrottle === 16)[0]!;
const scrollPage = () => fireEvent.scroll(getScroll(), { nativeEvent: { contentOffset: { x: 0, y: 40 } } });
const askFor = (actionName: string) =>
  fireEvent(getPage(), 'accessibilityAction', { nativeEvent: { actionName } });

/** Place du grain allumé, lue sur le dessin : le seul agrandi ; `null` : la croix ou la médaille. */
function findLitBead(): { readonly x: number; readonly y: number } | null {
  const circles = screen.root!.queryAll(
    ({ type, props }) => type === 'RNSVGCircle' && props.strokeWidth === 1.3,
  );
  const lit = circles.filter(({ props }) => [7.5, 9.5].includes(Number(props.r)));
  expect(circles).toHaveLength(59);
  expect(lit.length).toBeLessThanOrEqual(1);
  const [bead] = lit;
  return bead === undefined ? null : { x: Number(bead.props.cx), y: Number(bead.props.cy) };
}

// En premier : l'app ne reprend qu'une fois par lancement, et ce fichier n'en fait qu'un.
it('au lancement, un chapelet de la Miséricorde interrompu se rouvre à son grain, et « Retour » mène à l’accueil', async () => {
  savePlace({ form: 'mercy', step: findStep('mercy', 3, 'sorrowful-passion', 2) });
  await openApp('/');
  expect(screen).toHavePathname('/chapelet');
  expectPlace('Titre sorrowful-passion, 2 sur 10, troisième dizaine');
  await press('Retour');
  expect(screen).toHavePathname('/');
  // Quitter n'est pas finir : la place reste.
  expect(readPlace().form).toBe('mercy');
});

describe('à l’ouverture', () => {
  it('la croix, les mystères du jour proposés, et rien n’est encore gardé', async () => {
    await openApp('/chapelet');
    expect(screen.getByRole('header', { name: 'Le chapelet' })).toBeOnTheScreen();
    expectPlace('Signe de la croix');
    expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Mystères : Glorieux' })).toBeChecked();
    expect(readPlace()).toBeNull();
  });

  it('une autre série se choisit avant de commencer ; ensuite, les pastilles laissent la place à la prière', async () => {
    await openApp('/chapelet');
    await choose('Mystères : Lumineux');
    expect(screen.getByRole('radio', { name: 'Mystères : Lumineux' })).toBeChecked();
    await press('Suivant');
    expectPlace('Credo');
    expect(readPlace()).toMatchObject({ form: 'simple', series: 'luminous', step: 1 });
    expect(screen.queryByRole('radio', { name: 'Mystères : Lumineux' })).toBeNull();
  });

  it('un lien vers un mystère y mène droit, même si un chapelet est interrompu, de cette série ou d’une autre', async () => {
    await openAt(FOURTH_AVE, {}, '/chapelet?serie=sorrowful&mystere=2');
    expectPlace('Deuxième mystère douloureux : La Flagellation');
    await screen.unmount();
    await openAt(FOURTH_AVE, {}, '/chapelet?serie=joyful&mystere=3');
    expectPlace('Troisième mystère joyeux : La Nativité');
  });

  it('un lien vers une série reprend le chapelet interrompu de cette série, et commence celui d’une autre', async () => {
    await openAt(FOURTH_AVE, {}, '/chapelet?serie=joyful');
    expectPlace('Ave, 4 sur 10, première dizaine');
    await screen.unmount();
    await openAt(FOURTH_AVE, {}, '/chapelet?serie=glorious');
    expectPlace('Signe de la croix');
    expect(screen.getByRole('radio', { name: 'Mystères : Glorieux' })).toBeChecked();
  });
});

describe('le chapelet entier', () => {
  it.each(['simple', 'full'] as const)(
    '%s : de la croix à « Terminer », chaque prière dans l’ordre',
    async (form) => {
      set({ rosaryForm: form });
      await openApp('/chapelet');
      const beads: ReturnType<typeof findLitBead>[] = [];
      for (const step of ROSARY_STEPS[form]) {
        // Le texte de chaque prière est à l'écran ; devant une dizaine, la méditation.
        const texts =
          step.kind === 'mystery'
            ? [`Méditation glorious ${step.decade}, alinéa 1.`]
            : step.prayers.map((prayer) =>
                prayer === 'grace' ? `Grâce glorious ${step.decade}.` : `Texte de ${prayer}.`,
              );
        for (const text of texts) expect(screen.getByText(text, HIDDEN)).toBeOnTheScreen();
        if (step.kind === 'prayer') beads.push(findLitBead());
        if (step === ROSARY_STEPS[form].at(-1)) break;
        await press(step.kind === 'mystery' ? 'Commencer la dizaine' : 'Suivant');
        await wait(400);
      }
      expect(screen.getByRole('button', { name: 'Terminer' })).toBeOnTheScreen();
      // Une phrase par pas, jamais deux fois la même à la suite.
      const said = listAnnounced();
      expect(said).toHaveLength(ROSARY_STEPS[form].length - 1);
      expect(said.filter((sentence, rank) => sentence === said[rank - 1])).toEqual([]);
      // Cinquante-neuf grains allumés, un à un.
      const places = new Set(beads.filter((bead) => bead !== null).map((bead) => JSON.stringify(bead)));
      expect(places.size).toBe(59);
    },
  );

  it('la page du mystère, puis son Pater : « Commencer la dizaine » le dit', async () => {
    await openAt(findStep('simple', 1, 'gloria-patri'));
    await press('Suivant');
    expectPlace('Deuxième mystère joyeux : La Visitation');
    expect(screen.queryByRole('button', { name: 'Suivant' })).toBeNull();
    await wait(400);
    await press('Commencer la dizaine');
    expectPlace('Pater, deuxième dizaine');
  });

  it('à la page du mystère : son nom, son rang, le passage, sa référence, la méditation', async () => {
    await openAt(findMystery('simple', 3), { series: 'sorrowful' });
    for (const text of [
      ...['Le Couronnement d’épines', 'Troisième mystère douloureux'],
      ...['Passage sorrowful 3, alinéa 1.', 'Passage sorrowful 3, alinéa 2.', 'Référence sorrowful 3'],
      ...['Offrande sorrowful 3.', 'Méditation sorrowful 3, alinéa 1.', 'Méditation sorrowful 3, alinéa 2.'],
    ]) {
      expect(screen.getByText(text, HIDDEN)).toBeOnTheScreen();
    }
  });

  it('au dernier pas, la page ne fait plus rien : seul « Terminer » ferme, et la place s’oublie', async () => {
    await openApp('/prieres');
    savePlace({ step: LAST_STEP - 1 });
    await press('Chapelet');
    await press('Suivant');
    announceSpy.mockClear();
    vibrateSpy.mockClear();
    // Le même doigt, une fois de trop : « Terminer » vient d'arriver dessous.
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));
    expect(screen).toHavePathname('/chapelet');
    await touchPage();
    expect(screen).toHavePathname('/chapelet');
    expect(announceSpy).not.toHaveBeenCalled();
    expect(vibrateSpy).not.toHaveBeenCalled();
    expect(readPlace().step).toBe(LAST_STEP);
    // Rien ne compte ni ne félicite.
    expect(screen.queryByText(/bravo|félicit|terminé|jours/i, HIDDEN)).toBeNull();
    await press('Terminer');
    expect(screen).toHavePathname('/prieres');
    expect(readPlace()).toBeNull();
  });
});

describe('avancer et reculer', () => {
  it('toute la page avance d’un grain, se dit une seule fois, et garde sa place', async () => {
    await openAt(FOURTH_AVE);
    expectPlace('Ave, 4 sur 10, première dizaine');
    await touchPage();
    expectPlace('Ave, 5 sur 10, première dizaine');
    expect(listAnnounced()).toEqual(['Ave, 5 sur 10, première dizaine']);
    expect(readPlace()).toMatchObject({ form: 'simple', series: 'joyful', step: FOURTH_AVE + 1 });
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

  it('reculer depuis un Pater ramène à la page du mystère, puis au Gloria d’avant', async () => {
    await openAt(findStep('simple', 2, 'pater'));
    await press('Précédent');
    expectPlace('Deuxième mystère joyeux : La Visitation');
    await touchPage({ x: 90, y: 5 });
    expect(getPage()).toHaveAccessibleName(/^Gloria Patri, .*première dizaine$/);
  });

  it('deux touches trop proches de la page n’en font qu’une', async () => {
    await openAt(FOURTH_AVE);
    await touchPage();
    await touchPage({ x: 0, y: 0 }, 100);
    expect(readPlace().step).toBe(FOURTH_AVE + 1);
    await touchPage({ x: 0, y: 0 }, 400);
    expect(readPlace().step).toBe(FOURTH_AVE + 2);
  });

  it.each([
    ['Suivant', 1],
    ['Précédent', -1],
  ])('« %s » : deux appuis trop proches n’en font qu’un', async (name, direction) => {
    await openAt(FOURTH_AVE);
    const pressAfter = async (elapsed: number) => {
      await wait(elapsed);
      await fireEvent.press(screen.getByRole('button', { name }));
    };
    await pressAfter(0);
    await pressAfter(80);
    expect(readPlace().step).toBe(FOURTH_AVE + direction);
    await pressAfter(400);
    expect(readPlace().step).toBe(FOURTH_AVE + 2 * direction);
  });

  it('un appui double sur « Commencer la dizaine » ne saute pas le Pater', async () => {
    await openAt(findMystery('simple', 1));
    await press('Commencer la dizaine');
    await fireEvent.press(screen.getByRole('button', { name: 'Suivant' }));
    expectPlace('Pater, première dizaine');
  });

  it('chaque grain ramène en haut du texte ; un mystère choisi dans la feuille aussi', async () => {
    await openAt(FOURTH_AVE);
    // Le simulacre de React Native : une seule fonction pour tous les défilements de l'app.
    const { scrollTo } = ScrollView.prototype as unknown as { readonly scrollTo: jest.Mock };
    scrollTo.mockClear();
    await touchPage();
    expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: false }]]);
    await openSheet();
    scrollTo.mockClear();
    await choose('Deuxième mystère joyeux : La Visitation');
    expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: false }]]);
  });
});

describe('un défilement n’avance jamais', () => {
  const expectStill = () => {
    expect(readPlace().step).toBe(FOURTH_AVE);
    expect(announceSpy).not.toHaveBeenCalled();
  };

  it('la page bouge sous le doigt, même un peu : ce n’était pas une touche', async () => {
    await openAt(FOURTH_AVE);
    await putFinger();
    await wait(50);
    await scrollPage();
    await wait(50);
    await liftFinger({ x: 0, y: -8 });
    expectStill();
  });

  it('un doigt posé pour arrêter la page l’arrête, sans plus ; la touche d’après avance', async () => {
    await openAt(FOURTH_AVE);
    await scrollPage();
    await touchPage({ x: 0, y: 0 }, 60);
    expectStill();
    await touchPage({ x: 0, y: 0 }, 200);
    expect(readPlace().step).toBe(FOURTH_AVE + 1);
  });

  it('un geste que le défilement reprend ne compte pas', async () => {
    await openAt(FOURTH_AVE);
    await putFinger();
    await fireEvent(getPage(), 'responderTerminate', touchEvent({ x: 0, y: -40 }));
    expectStill();
  });

  it('un long trait vers le haut ou en biais ne fait rien', async () => {
    await openAt(FOURTH_AVE);
    await touchPage({ x: 0, y: -200 });
    await touchPage({ x: 80, y: 90 });
    expectStill();
  });

  it('un glissement de côté tient la page le temps du geste, et la rend', async () => {
    await openAt(FOURTH_AVE);
    const canScroll = () => getScroll().props.scrollEnabled;
    for (const end of ['responderRelease', 'responderTerminate']) {
      await wait(1000);
      await putFinger();
      await moveFinger({ x: 4, y: 6 });
      expect(canScroll()).toBe(true);
      await moveFinger({ x: 30, y: 6 });
      expect(canScroll()).toBe(false);
      await fireEvent(getPage(), end, touchEvent({ x: 30, y: 6 }));
      expect(canScroll()).toBe(true);
    }
    // Trop court pour reculer.
    expectStill();
  });
});

describe('la vibration', () => {
  const [SHORT, TWICE, LONG] = [30, [0, 40, 90, 40], 220];
  /** Avance d'autant de pas, et rend ce que la main a senti. */
  const feel = async (count: number) => {
    for (let step = 0; step < count; step++) {
      await wait(1000);
      await askFor('activate');
    }
    return vibrateSpy.mock.calls.map(([pattern]) => pattern);
  };

  it('au pendant puis dans une dizaine : deux coups au Pater et au mystère, un coup bref à l’Ave, long au Gloria', async () => {
    await openApp('/chapelet');
    // Credo, Pater, trois Ave, Gloria, mystère, Pater, dix Ave, Gloria, mystère.
    expect(await feel(20)).toEqual([
      ...[SHORT, TWICE, SHORT, SHORT, SHORT, LONG],
      ...[TWICE, TWICE, ...Array.from({ length: 10 }, () => SHORT), LONG, TWICE],
    ]);
  });

  it('au complet, la dizaine finie se sent dès les grâces ; à la fin, des coups brefs', async () => {
    set({ rosaryForm: 'full' });
    await openAt(findStep('full', 5, 'ave', 10), { form: 'full' });
    expect(await feel(6)).toEqual([LONG, LONG, SHORT, SHORT, SHORT, SHORT]);
  });

  it('Miséricorde : deux coups au gros grain', async () => {
    await openAt(findStep('mercy', 1, 'sorrowful-passion', 9), { form: 'mercy' }, '/chapelet?forme=mercy');
    expect(await feel(3)).toEqual([SHORT, TWICE, SHORT]);
  });

  it('jamais en reculant', async () => {
    await openAt(FOURTH_AVE);
    await touchPage({ x: 90, y: 5 });
    await wait(1000);
    await press('Précédent');
    await askFor('previous');
    expect(readPlace().step).toBe(FOURTH_AVE - 3);
    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('se coupe depuis la feuille', async () => {
    await openAt(FOURTH_AVE);
    await openSheet();
    expect(screen.getByRole('switch', { name: 'Vibration à chaque grain' })).toBeChecked();
    await flip('Vibration à chaque grain');
    await closeSheet();
    await touchPage();
    expect(readPlace().step).toBe(FOURTH_AVE + 1);
    expect(vibrateSpy).not.toHaveBeenCalled();
  });
});

describe('changer en priant', () => {
  it('de série : le même grain, d’autres mystères', async () => {
    await openAt(FOURTH_AVE);
    await openSheet();
    await choose('Mystères : Glorieux');
    expect(readPlace()).toMatchObject({ series: 'glorious', step: FOURTH_AVE });
    await closeSheet();
    expectPlace('Ave, 4 sur 10, première dizaine');
    expect(screen.getByText(/mystère : La Résurrection$/, HIDDEN)).toBeOnTheScreen();
  });

  it('de mystère : la feuille y mène droit, se ferme, et le dit une fois partie', async () => {
    await openAt(FOURTH_AVE);
    await openSheet();
    expect(screen.getByRole('radio', { name: 'Premier mystère joyeux : L’Annonciation' })).toBeChecked();
    await choose('Quatrième mystère joyeux : La Présentation au Temple');
    expect(announceSpy).not.toHaveBeenCalled();
    await wait(1000);
    expect(screen.queryByTestId('bottom-sheet')).toBeNull();
    expectPlace('Quatrième mystère joyeux : La Présentation au Temple');
    expect(listAnnounced()).toEqual(['Quatrième mystère joyeux : La Présentation au Temple']);
    expect(readPlace().step).toBe(findMystery('simple', 4));
  });

  it('de forme : le même grain, et le choix se garde pour la prochaine fois', async () => {
    await openAt(findStep('simple', 3, 'ave', 7));
    await openSheet();
    expect(screen.getByRole('radio', { name: 'Forme : Simplifié' })).toBeChecked();
    await choose('Forme : Complet');
    await closeSheet();
    expectPlace('Ave, 7 sur 10, troisième dizaine');
    expect(readPlace()).toMatchObject({ form: 'full', step: findStep('full', 3, 'ave', 7) });
    // La place n'a pas changé pour l'oreille : rien ne se redit.
    expect(announceSpy).not.toHaveBeenCalled();
    await screen.unmount();
    await openApp('/chapelet');
    expectPlace('Ave, 7 sur 10, troisième dizaine');
    for (let step = 0; step < 4; step++) {
      await wait(400);
      await press('Suivant');
    }
    expectPlace('Grâces du mystère, troisième dizaine');
    expect(loadSettings(preferences).rosaryForm).toBe('full');
  });

  it('de forme pendant la fin du complet : la dernière prière du simplifié', async () => {
    set({ rosaryForm: 'full' });
    await openAt(findStep('full', null, 'litany'), { form: 'full' });
    expectPlace('Titre litany');
    await openSheet();
    await choose('Forme : Simplifié');
    await closeSheet();
    expect(readPlace()).toMatchObject({ form: 'simple', step: LAST_STEP });
    expect(screen.getByRole('button', { name: 'Terminer' })).toBeOnTheScreen();
  });

  it('de langue : le nom et le texte suivent, la place reste', async () => {
    await openAt(FOURTH_AVE);
    const readTexts = () =>
      [/^Ave,? María/, 'Texte de ave.'].map((text) => screen.queryByText(text, HIDDEN) !== null);
    // Au départ, le latin puis le français.
    expect(readTexts()).toEqual([true, true]);
    await openSheet();
    await choose('Langue des prières : Français');
    expect(readTexts()).toEqual([false, true]);
    await choose('Langue des prières : Latin');
    expect(readTexts()).toEqual([true, false]);
    await choose('Langue des prières : Français');
    await closeSheet();
    expectPlace('Je vous salue, Marie, 4 sur 10, première dizaine');
    expect(readPlace().step).toBe(FOURTH_AVE);
  });
});

describe('recommencer', () => {
  it('après confirmation seulement : la croix, la même série, et la place s’oublie', async () => {
    await openAt(FOURTH_AVE);
    await openSheet();
    await press('Recommencer');
    expect(readPlace().step).toBe(FOURTH_AVE);
    await press('Oui, reprendre au début');
    await wait(1000);
    expectPlace('Signe de la croix');
    expect(readPlace()).toBeNull();
    expect(screen.getByRole('radio', { name: 'Mystères : Joyeux' })).toBeChecked();
    expect(listAnnounced()).toEqual(['Signe de la croix']);
  });

  it.each(['Fermer', 'Réglages de lecture'])('quitter la feuille par « %s » renonce', async (way) => {
    await openAt(FOURTH_AVE);
    await openSheet();
    await press('Recommencer');
    await press(way);
    await wait(1000);
    if (way !== 'Fermer') await closeSheet();
    await openSheet();
    expect(screen.queryByRole('button', { name: 'Oui, reprendre au début' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Recommencer' })).toBeOnTheScreen();
    expect(readPlace().step).toBe(FOURTH_AVE);
  });
});

describe('la reprise', () => {
  const THIRD_DECADE = findStep('simple', 3, 'ave', 6);
  const HOUR = 3_600_000;

  it('rouvert avant trois heures, le chapelet reprend ; plus tard, il commence', async () => {
    await openAt(THIRD_DECADE, { savedAt: Date.now() - 2 * HOUR });
    expectPlace('Ave, 6 sur 10, troisième dizaine');
    await screen.unmount();
    await openAt(THIRD_DECADE, { savedAt: Date.now() - 4 * HOUR });
    expectPlace('Signe de la croix');
    expect(readPlace()).toBeNull();
  });

  it('minuit passe : ni le grain ni les mystères ne changent, app ouverte ou rouverte', async () => {
    jest.setSystemTime(new Date(2026, 11, 23, 23, 55));
    await openApp('/chapelet');
    await press('Suivant');
    expect(readPlace().series).toBe('glorious');
    // Jeudi : les mystères joyeux.
    await wait(20 * 60_000);
    for (let step = 0; step < findMystery('simple', 1) - 1; step++) {
      await press('Suivant');
      await wait(400);
    }
    expectPlace('Premier mystère glorieux : La Résurrection');
    await screen.unmount();
    await wait(2 * HOUR);
    await openApp('/chapelet');
    expectPlace('Premier mystère glorieux : La Résurrection');
    await screen.unmount();
    await wait(2 * HOUR);
    await openApp('/chapelet');
    expect(screen.getByRole('radio', { name: 'Mystères : Joyeux' })).toBeChecked();
  });

  it.each(['simple', 'full'] as const)(
    'un chapelet commencé en latin seul se retrouve au même grain du %s, avec son texte français',
    async (rosaryForm) => {
      set({ rosaryForm });
      await openAt(findStep('latin', 2, 'ave', 3), { form: 'latin' });
      expectPlace('Ave, 3 sur 10, deuxième dizaine');
      expect(screen.getByText('Texte de ave.', HIDDEN)).toBeOnTheScreen();
    },
  );

  it('« Reprendre là où j’étais » coupé : rien ne se reprend, aucune place ne se garde', async () => {
    set({ resumeReading: false });
    await openAt(FOURTH_AVE);
    expectPlace('Signe de la croix');
    await screen.unmount();
    preferences.remove(PLACE_KEY);
    await openApp('/chapelet');
    await choose('Mystères : Joyeux');
    await touchPage();
    expectPlace('Credo');
    expect(readPlace()).toBeNull();
  });
});

describe('la Miséricorde', () => {
  const MERCY = '/chapelet?forme=mercy';
  const SEVENTH = findStep('mercy', 2, 'sorrowful-passion', 7);

  it('un chapelet à part : son nom, ses prières, ni mystère ni forme à choisir', async () => {
    await openApp(MERCY);
    expect(screen.getByRole('header', { name: 'Chapelet de la Miséricorde' })).toBeOnTheScreen();
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expectPlace('Signe de la croix');
    await press('Suivant');
    expectPlace('Titre mercy-opening, puis Titre blood-and-water');
    await openSheet();
    expect(screen.queryByRole('radio', { name: /^(Mystères|Forme) :/ })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Langue des prières : Les deux' })).toBeOnTheScreen();
  });

  it('reprend sa place, et ne se mélange pas au Rosaire', async () => {
    await openAt(SEVENTH, { form: 'mercy' }, MERCY);
    expectPlace('Titre sorrowful-passion, 7 sur 10, deuxième dizaine');
    await screen.unmount();
    await openApp('/chapelet');
    expectPlace('Signe de la croix');
    expect(screen.getByRole('header', { name: 'Le chapelet' })).toBeOnTheScreen();
    await screen.unmount();
    await openAt(FOURTH_AVE, {}, MERCY);
    expectPlace('Signe de la croix');
    expect(screen.getByRole('header', { name: 'Chapelet de la Miséricorde' })).toBeOnTheScreen();
  });

  it('finit au dernier grain', async () => {
    await openAt(ROSARY_STEPS.mercy.length - 2, { form: 'mercy' }, MERCY);
    await press('Suivant');
    await wait(1000);
    await press('Terminer');
    expect(readPlace()).toBeNull();
    expect(screen).toHavePathname('/');
  });
});

describe('le texte masqué', () => {
  it('le compte et le nom restent, plus grands ; le texte part', async () => {
    await openAt(FOURTH_AVE);
    const measure = () => StyleSheet.flatten(screen.getByText('4', HIDDEN).props.style).fontSize as number;
    const shown = measure();
    await openSheet();
    await flip('Texte de la prière');
    await closeSheet();
    expect(screen.queryByText(/^Ave,? María/, HIDDEN)).toBeNull();
    expect(screen.queryByText('Texte de ave.', HIDDEN)).toBeNull();
    expect(measure()).toBeGreaterThan(shown);
    expect(screen.getByText('Ave', HIDDEN)).toBeOnTheScreen();
  });

  it('quand plusieurs prières se suivent au même pas, toutes sont nommées', async () => {
    set({ showRosaryText: false });
    await openAt(findStep('simple', 1, 'gloria-patri'));
    for (const name of ['Gloria Patri', 'Titre o-my-jesus', 'Titre o-mary-conceived']) {
      expect(screen.getByText(name, HIDDEN)).toBeOnTheScreen();
    }
  });

  it('la méditation reste : elle ne se sait pas par cœur', async () => {
    set({ showRosaryText: false });
    await openAt(findMystery('simple', 2));
    expect(screen.getByText('Méditation joyful 2, alinéa 1.', HIDDEN)).toBeOnTheScreen();
  });
});

describe('le lecteur d’écran', () => {
  it('se pose sur la page à l’ouverture', async () => {
    const focusSpy = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await openAt(FOURTH_AVE);
    const [[target, event] = [], ...others] = focusSpy.mock.calls;
    expect([event, others]).toEqual(['focus', []]);
    // Le simulacre de `View` : une référence donne accès à ses propriétés.
    expect(target).toHaveProperty('props.accessibilityLabel', 'Ave, 4 sur 10, première dizaine');
  });

  it('avance et recule par ses actions, aussi vite qu’on veut', async () => {
    await openAt(FOURTH_AVE);
    for (const action of ['activate', 'activate', 'previous']) await askFor(action);
    expect(readPlace().step).toBe(FOURTH_AVE + 1);
    expect(listAnnounced()).toEqual(['5', '6', '5'].map((rank) => `Ave, ${rank} sur 10, première dizaine`));
  });

  it('lit la prière à la demande, en entier, sans avancer ; le texte masqué aussi', async () => {
    for (const showRosaryText of [true, false]) {
      set({ showRosaryText });
      announceSpy.mockClear();
      await openAt(findStep('simple', 1, 'gloria-patri'));
      await askFor('read');
      expect(announceSpy.mock.calls).toEqual([
        [
          expect.stringMatching(
            /Glória Patri.*Texte de gloria-patri\. Texte de o-my-jesus\. Texte de o-mary-conceived\.$/s,
          ),
          { queue: true },
        ],
      ]);
      expect(readPlace().step).toBe(findStep('simple', 1, 'gloria-patri'));
      await screen.unmount();
    }
  });

  it('devant un mystère, il peut lire la méditation', async () => {
    await openAt(findMystery('simple', 1));
    expect(getPage().props.accessibilityActions.map(({ label }: { label: string }) => label)).toEqual([
      ...['Commencer la dizaine', 'Grain précédent', 'Lire la méditation'],
    ]);
    await askFor('read');
    expect(listAnnounced()).toEqual([
      expect.stringMatching(
        /^Passage joyful 1.*Référence joyful 1 Méditation Offrande joyful 1\. Méditation joyful 1/,
      ),
    ]);
    expect(readPlace().step).toBe(findMystery('simple', 1));
  });

  it('ne trouve ni le dessin ni les alinéas un à un : la page est un seul élément', async () => {
    await openAt(FOURTH_AVE);
    for (const text of ['4', 'sur 10', 'Texte de ave.', /^Ave,? María/]) {
      expect(screen.getByText(text, HIDDEN)).toBeOnTheScreen();
      expect(screen.queryByText(text)).toBeNull();
    }
  });
});

it.each<[string, WindowSize, Partial<AppSettings>]>([
  ['debout', PHONE, {}],
  ['couché', { width: 844, height: 390, fontScale: 1 }, {}],
  ['à 200 %', { width: 360, height: 740, fontScale: 2 }, {}],
  ['sur une tablette', { width: 820, height: 1180, fontScale: 1 }, {}],
  ['de la main gauche', PHONE, { hand: 'left' }],
  ['dans l’église', PHONE, { theme: 'church' }],
])('%s, la prière, le compte, les grains et les commandes sont là', async (_, size, settings) => {
  mockWindow = size;
  set(settings);
  await openAt(FOURTH_AVE);
  await fireEvent(screen.getByTestId('rosary-zone'), 'layout', {
    nativeEvent: { layout: { width: size.width, height: size.height - 170 } },
  });
  await touchPage();
  for (const text of ['Ave', '5', 'sur 10', /^Ave,? María/, 'Texte de ave.']) {
    expect(screen.getByText(text, HIDDEN)).toBeOnTheScreen();
  }
  expect(findLitBead()).not.toBeNull();
  for (const name of ['Retour', 'Favori', 'Mystères et réglages du chapelet', 'Précédent', 'Suivant']) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
});

it('de la main gauche, « Suivant » passe à gauche, sous le pouce', async () => {
  const readDirection = () =>
    StyleSheet.flatten(screen.getByRole('button', { name: 'Suivant' }).parent!.props.style).flexDirection;
  await openAt(FOURTH_AVE);
  expect(readDirection()).toBe('row');
  await screen.unmount();
  set({ hand: 'left' });
  await openAt(FOURTH_AVE);
  expect(readDirection()).toBe('row-reverse');
});

it('le thème « Église » n’a aucune gravure ; le mystère garde son nom et sa méditation', async () => {
  const countPictures = () => screen.root!.queryAll(({ type }) => /Image/.test(String(type))).length;
  await openAt(findMystery('simple', 1));
  expect(countPictures()).toBeGreaterThan(0);
  await screen.unmount();
  set({ theme: 'church' });
  await openAt(findMystery('simple', 1));
  expect(countPictures()).toBe(0);
  expect(screen.getByText('L’Annonciation', HIDDEN)).toBeOnTheScreen();
  expect(screen.getByText('Méditation joyful 1, alinéa 1.', HIDDEN)).toBeOnTheScreen();
});

it('le cœur garde ce chapelet-là : la série en cours, ou la Miséricorde', async () => {
  await openAt(FOURTH_AVE);
  await press('Favori');
  expect(screen.getByRole('button', { name: 'Favori' })).toBeSelected();
  await openSheet();
  await choose('Mystères : Glorieux');
  await closeSheet();
  expect(screen.getByRole('button', { name: 'Favori' })).not.toBeSelected();
});
