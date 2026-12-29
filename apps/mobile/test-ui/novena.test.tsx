// Neuvaines, avec la vraie base : choisir la fête, commencer, changer de jour, arrêter, et rien après le neuvième jour.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const KEY = 'novenas.v1';
const CHRISTMAS = { file: 'Sancti/12-25', date: '2026-12-25' };
/** Mercredi 23 décembre 2026 : huitième jour. */
const CURRENT = { id: 'n1', feast: CHRISTMAS, firstDay: '2026-12-16', prayers: ['salve-regina'] };

beforeEach(() => void takeReadyPhone());

const press = async (name: string | RegExp) =>
  userEvent.setup().press(await screen.findByRole('button', { name }, { timeout: 20_000 }));
const readNovenas = () => JSON.parse(preferences.get(KEY) ?? '[]');
const save = (...novenas: object[]) => preferences.set(KEY, JSON.stringify(novenas));

it('une fête, « Commencer », les prières choisies, et la neuvaine vient en tête des dévotions', async () => {
  await openApp('/prieres');
  await press('Nouvelle neuvaine');
  await press(/^In Epiphania Domini, Mercredi 6 janvier/);
  expect(screen.getByText('Du lundi 28 décembre au mardi 5 janvier 2027.')).toBeOnTheScreen();
  await press('Choisir les prières');
  await userEvent.setup().press(screen.getByRole('checkbox', { name: 'Salve Regina' }));
  expect(screen.getByRole('checkbox', { name: 'Salve Regina' })).toBeChecked();
  await press('Fermer');
  await press('Commencer');
  expect(screen.getByRole('header', { name: 'Neuvaine' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Commence le lundi 28 décembre' })).toBeOnTheScreen();
  expect(screen.getByText('In Epiphania Domini')).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Salve, Regína/)).toBeOnTheScreen();
  expect(readNovenas()).toEqual([
    {
      id: expect.stringMatching(/^n\d+$/),
      feast: { file: 'Sancti/01-06', date: '2027-01-06' },
      firstDay: '2026-12-28',
      prayers: ['salve-regina'],
      reminder: null,
    },
  ]);
  await press('Retour');
  expect(screen).toHavePathname('/prieres');
  // Le chapelet est la première dévotion de l'écran ; la neuvaine passe juste avant lui.
  const buttons = screen.getAllByRole('button');
  const novena = buttons[buttons.indexOf(screen.getByRole('button', { name: 'Chapelet' })) - 1];
  expect(novena).toHaveAccessibleName(/In Epiphania Domini.*Commence le lundi 28 décembre/);
  expect(screen.getAllByRole('header')[1]).toHaveAccessibleName('Dévotions');
});

it('fête à moins de neuf jours : la neuvaine s’ouvre à son jour du moment, et l’écran le dit', async () => {
  await openApp('/neuvaine/nouvelle');
  await press(/^In Nativitate Domini/);
  expect(
    screen.getByText('Cette fête est proche : la neuvaine s’ouvre aujourd’hui, à son huitième jour.'),
  ).toBeOnTheScreen();
  await press('Commencer');
  expect(screen.getByRole('header', { name: 'Huitième jour' })).toBeOnTheScreen();
  expect(screen.getByText(/^Aucune prière choisie\. Priez avec votre livre/)).toBeOnTheScreen();
});

it('la feuille des prières a sa hauteur en dp : en part de l’écran, elle montait au premier choix', async () => {
  await openApp('/neuvaine/nouvelle');
  await press('Sans fête');
  // Le réglage du premier jour porte son nom, à l'écran aussi.
  expect(screen.getByText('Premier jour')).toBeOnTheScreen();
  await press('Choisir les prières');
  const { maxHeight } = StyleSheet.flatten(screen.getByTestId('bottom-sheet').props.style);
  expect(maxHeight).toEqual(expect.any(Number));
});

const EVE_NOTE = /^Le neuvième jour est la veille de la fête\./;

it('« la veille de la fête » ne se dit que si le neuvième jour l’est', async () => {
  await openApp('/neuvaine/nouvelle');
  await press(/^In Epiphania Domini, Mercredi 6 janvier/);
  expect(screen.getByText(EVE_NOTE)).toBeOnTheScreen();
  await press('Un jour plus tard');
  expect(screen.getByText('Du mardi 29 décembre au mercredi 6 janvier 2027.')).toBeOnTheScreen();
  expect(screen.queryByText(EVE_NOTE)).toBeNull();
  await press('Un jour plus tôt');
  expect(screen.getByText(EVE_NOTE)).toBeOnTheScreen();
});

it('minuit passe pendant le choix : la neuvaine sans fête part du nouveau jour', async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 59, 30));
  await openApp('/neuvaine/nouvelle');
  await press('Sans fête');
  expect(screen.getByText('Du mercredi 23 décembre au jeudi 31 décembre.')).toBeOnTheScreen();
  await act(async () => void jest.advanceTimersByTime(60_000));
  // Vrai exposant à l'écran ; le lecteur d'écran, lui, garde « 1er ».
  const dates = screen.getByText('Du jeudi 24 décembre au vendredi 1ᵉʳ janvier 2027.');
  expect(dates).toHaveAccessibleName('Du jeudi 24 décembre au vendredi 1er janvier 2027.');
  expect(screen.getByRole('button', { name: 'Un jour plus tôt' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Un jour plus tard' })).toBeEnabled();
  await press('Commencer');
  expect(screen.getByRole('header', { name: 'Premier jour' })).toBeOnTheScreen();
  expect(readNovenas()[0].firstDay).toBe('2026-12-24');
});

describe('téléphone plein', () => {
  const REFUSED = /^Votre téléphone n’a rien enregistré/;
  let refusals: jest.SpyInstance[] = [];
  /** Le téléphone refuse d'écrire et d'effacer, jusqu'à `accept`. */
  const refuse = () => {
    const fail = () => {
      throw new Error('database or disk is full');
    };
    refusals = [
      jest.spyOn(preferences, 'set').mockImplementation(fail),
      jest.spyOn(preferences, 'remove').mockImplementation(fail),
      jest.spyOn(console, 'warn').mockImplementation(() => undefined),
    ];
  };
  const accept = () => refusals.forEach((refusal) => refusal.mockRestore());
  afterEach(accept);

  it('« Commencer » reste sur le formulaire, le dit à chaque essai, et garde le brouillon', async () => {
    await openApp('/neuvaine/nouvelle');
    await press('Sans fête');
    await press('Un jour plus tard');
    refuse();
    const announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    const countSaid = () => announceSpy.mock.calls.filter(([sentence]) => REFUSED.test(sentence)).length;
    for (const times of [1, 2]) {
      await press('Commencer');
      expect(screen).toHavePathname('/neuvaine/nouvelle');
      expect(screen.getByText(REFUSED)).toBeOnTheScreen();
      expect(countSaid()).toBe(times);
    }
    accept();
    await press('Commencer');
    expect(screen.getByRole('header', { name: 'Commence le jeudi 24 décembre' })).toBeOnTheScreen();
    expect(readNovenas()).toHaveLength(1);
  });

  it('changer ou arrêter : rien ne change à l’écran non plus, et il le dit', async () => {
    save(CURRENT);
    await openApp('/neuvaine/n1');
    await press('Changer de jour ou de prières');
    refuse();
    await press('Un jour avant');
    expect(screen.getByRole('header', { name: 'Huitième jour', includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(REFUSED)).toBeOnTheScreen();
    await press('Arrêter cette neuvaine');
    await press('Oui, l’arrêter');
    expect(screen).toHavePathname('/neuvaine/n1');
    expect(screen.getByText(REFUSED)).toBeOnTheScreen();
    // Rouverte, la feuille ne redit pas un refus passé.
    await press('Fermer');
    await press('Changer de jour ou de prières');
    expect(screen.queryByText(REFUSED)).toBeNull();
    accept();
    expect(readNovenas()).toEqual([CURRENT]);
  });
});

it('« Changer de jour » déplace la neuvaine ; l’arrêter demande confirmation, et l’efface', async () => {
  save(CURRENT);
  await openApp('/prieres');
  await press(/^In Nativitate Domini/);
  expect(screen).toHavePathname('/neuvaine/n1');
  await press('Changer de jour ou de prières');
  await press('Un jour avant');
  expect(screen.getByRole('header', { name: 'Septième jour', includeHiddenElements: true })).toBeTruthy();
  expect(readNovenas()[0].firstDay).toBe('2026-12-17');
  await press('Arrêter cette neuvaine');
  expect(readNovenas()).toHaveLength(1);
  await press('Oui, l’arrêter');
  expect(screen).toHavePathname('/prieres');
  expect(preferences.get(KEY)).toBeNull();
  expect(screen.queryByRole('button', { name: /^In Nativitate Domini/ })).toBeNull();
});

it('finie, elle s’efface à l’ouverture suivante, sans un mot', async () => {
  save({ ...CURRENT, firstDay: '2026-12-14' });
  await openApp('/neuvaine/n1');
  expect(screen).toHavePathname('/prieres');
  expect(preferences.get(KEY)).toBeNull();
  expect(screen.queryByText(/finie|manqu/)).toBeNull();
});

it('trois au plus : le formulaire dit comment en commencer une autre', async () => {
  save(CURRENT, { ...CURRENT, id: 'n2' }, { ...CURRENT, id: 'n3', feast: null });
  await openApp('/neuvaine/nouvelle');
  expect(screen.getByText(/^Trois neuvaines sont déjà gardées/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Sans fête' })).toBeNull();
});

it('depuis le calendrier, un autre jour que ceux de la liste', async () => {
  await openApp('/calendrier');
  await press(/^Mardi 29 décembre, /);
  await press('Neuvaine avant ce jour');
  expect(screen).toHavePathname('/neuvaine/nouvelle');
  expect(await screen.findByText('Mardi 29 décembre 2026')).toBeOnTheScreen();
  expect(screen.getByText('Du dimanche 20 décembre au lundi 28 décembre.')).toBeOnTheScreen();
});

it('sans fête, elle commence aujourd’hui', async () => {
  await openApp('/neuvaine/nouvelle');
  await press('Sans fête');
  await press('Commencer');
  expect(screen.getByRole('header', { name: 'Premier jour' })).toBeOnTheScreen();
  expect(readNovenas()[0]).toMatchObject({ feast: null, firstDay: '2026-12-23', prayers: [] });
});
