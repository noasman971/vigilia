// Neuvaines, avec la vraie base : choisir la fête, commencer, changer de jour, arrêter, et rien après le neuvième jour.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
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

it('une fête, « Commencer », les prières choisies, et la neuvaine vient en tête de la liste', async () => {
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
    },
  ]);
  await press('Retour');
  expect(screen).toHavePathname('/prieres');
  const [first] = screen.getAllByRole('button');
  expect(first).toHaveAccessibleName(/In Epiphania Domini.*Commence le lundi 28 décembre/);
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
