// « Comprendre Tierce » : le lien sous le nom de l'heure, les neuf pages, et le retour à l'heure qu'on allait prier. Tous les
// textes sont inventés : le dépôt est public.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { createHourGuides } from '../test/companion/hour-guides-document';
import { createWholeLibrary } from '../test/companion/whole-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const library = createWholeLibrary({ bibles: ['fillion'] });
const guides = createHourGuides();
deliverLibrary({
  ...library,
  bibles: library.bibles.map((bible) => ({ ...bible, credit: 'Édition inventée' })),
  readDocument: (name) => (name === 'office/hours' ? guides : null),
});
// Mercredi 23 décembre 2026, à midi : l'heure du moment est Sexte.
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const getHeader = (name: string) => screen.getByRole('header', { name });

const HOURS = [
  ['matines', 'Matines', 'matins'],
  ['laudes', 'Laudes', 'lauds'],
  ['prime', 'Prime', 'prime'],
  ['tierce', 'Tierce', 'terce'],
  ['sexte', 'Sexte', 'sext'],
  ['none', 'None', 'none'],
  ['vepres', 'Vêpres', 'vespers'],
  ['complies', 'Complies', 'compline'],
] as const;

it.each(HOURS)('la page %s dit tout, dans l’ordre', async (address, name, hour) => {
  await openApp(`/office/comprendre?heure=${address}`);
  const texts = screen
    .root!.queryAll(({ type }) => type === 'Text')
    .map((text) => text.children.join(''))
    .filter((text) => text !== '');
  const expected = [
    ...[name, `Accroche inventée ${hour}.`, 'Quand ?', `Moment inventé ${hour}.`, 'Pourquoi cette heure ?'],
    ...[`Raison inventée ${hour}.`, 'Seconde raison inventée.', 'Ce qu’on y prie', `Prière inventée ${hour}`],
    ...['Un Père de l’Église en parle', `« Parole inventée ${hour}. »`, 'Père inventé', 'Dans la Bible'],
    ...['Psaume 5, 1', 'Livre mt 20, 1', `Prier ${name}`, 'Lire aussi', 'Les huit heures'],
    ...['D’où viennent ces textes', 'Mention inventée de ces textes.', 'Source inventée de la parole.'],
  ].map((text) => text.replace(/ (?=[?»;:!])|(?<=«) /gu, '\u00a0'));
  const flat = texts.map((text) => text.replace(/[\u00a0\u202f]/gu, '\u00a0'));
  const places = expected.map((text) => flat.indexOf(text));
  expect(expected.filter((_text, index) => places[index] === -1)).toEqual([]);
  expect(places).toEqual([...places].sort((one, other) => one - other));
  // Les sept autres heures, et elle seule en moins.
  for (const [, other] of HOURS) {
    const row = screen.queryByRole('button', { name: new RegExp(`^${other} Accroche`, 'u') });
    if (other === name) expect(row).toBeNull();
    else expect(row).toBeOnTheScreen();
  }
});

it('la page générale mène à chacune des huit heures', async () => {
  await openApp('/office/comprendre');
  expect(getHeader('Les huit heures')).toBeOnTheScreen();
  expect(screen.getByText('Page générale inventée.')).toBeOnTheScreen();
  expect(screen.getByText('Mention inventée de ces textes.')).toBeOnTheScreen();
  // Elle ne cite aucun Père : sa source n'a rien à faire là.
  expect(screen.queryByText('Source inventée de la parole.')).toBeNull();
  for (const [, name] of HOURS) {
    expect(screen.getByRole('button', { name: new RegExp(`^${name} Accroche`, 'u') })).toBeOnTheScreen();
  }
  await press(/^None Accroche/);
  expect(getHeader('None')).toBeOnTheScreen();
  await press(/^Les huit heures/);
  expect(getHeader('Les huit heures')).toBeOnTheScreen();
});

it('le lien est sous le nom de l’heure, avant « Début », et « Prier » ramène au même jour', async () => {
  await openApp('/office?heure=tierce&date=2026-12-25');
  const texts = screen.root!.queryAll(({ type }) => type === 'Text').map((text) => text.children.join(''));
  const link = texts.indexOf('Comprendre Tierce');
  expect(link).toBeGreaterThan(texts.indexOf('Ad Tertiam'));
  expect(link).toBeLessThan(texts.indexOf('Début'));
  await press('Comprendre Tierce');
  expect(screen).toHavePathname('/office/comprendre');
  // Par une autre heure : elle se prie ce jour-là aussi.
  await press(/^None Accroche/);
  await press('Prier None');
  expect(screen).toHavePathname('/office');
  expect(getHeader('None')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Vendredi 25 décembre 2026/ })).toBeOnTheScreen();
});

it('« Retour » ramène à l’heure, même après avoir lu d’autres pages', async () => {
  await openApp('/office?heure=laudes');
  await press('Comprendre Laudes');
  await press(/^Prime Accroche/);
  await press('Retour');
  expect(screen).toHavePathname('/office');
  expect(getHeader('Laudes')).toBeOnTheScreen();
});

it('un verset s’ouvre dans la Bible, à sa place', async () => {
  await openApp('/office/comprendre?heure=prime');
  expect(screen.getAllByText(/^Verset de mt 20\./)[0]).toBeOnTheScreen();
  await press(/^Livre mt 20, 1/);
  expect(screen).toHavePathname('/bible');
  expect(getHeader('Chapitre 20')).toBeOnTheScreen();
});

it('l’édition de la Bible est citée au bas de la page', async () => {
  await openApp('/office/comprendre?heure=prime');
  expect(screen.getByText('Versets : Bible fillion, Édition inventée.')).toBeOnTheScreen();
});

it('le Petit Office n’a pas d’explication : pas de lien', async () => {
  await openApp('/office?livre=vierge&heure=tierce');
  expect(getHeader('Tierce')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Comprendre/ })).toBeNull();
});

it('« Chercher » trouve la page générale', async () => {
  await openApp('/recherche');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'heures');
  await press(/^Les huit heures/);
  expect(screen).toHavePathname('/office/comprendre');
});

it('une heure que l’adresse nomme mal ouvre la page générale', async () => {
  await openApp('/office/comprendre?heure=minuit');
  expect(getHeader('Les huit heures')).toBeOnTheScreen();
});
