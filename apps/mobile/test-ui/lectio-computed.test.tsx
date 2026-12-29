// La lectio divina quand la bibliothèque n'a pas de plan (la version publique) : l'app en calcule un, et l'écran est le même
// qu'avec celui de la bibliothèque (lectio.test.tsx). Les 73 livres sont de fantaisie.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { changeDiary } from '../src/companion/use-diary';
import { createWholeLibrary } from '../test/companion/whole-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

deliverLibrary(createWholeLibrary({ bibles: ['crampon'] }));
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

it('le premier jour commence la Genèse et saint Matthieu, sur le même écran', async () => {
  await openApp('/lectio');
  expect(screen.getByRole('header', { name: /^Livre gn 1 à \d+$/ })).toBeOnTheScreen();
  expect(screen.getByText('Puis Livre mt 1')).toBeOnTheScreen();
  expect(screen.getByText('Lectio divina, jour 1 sur 260')).toBeOnTheScreen();
  expect(screen.getByText(/En 260 jours, toute la Bible est lue, psaumes compris\.$/)).toBeOnTheScreen();
  for (const name of ['Les quatre temps', 'Le plan']) {
    expect(screen.getByRole('header', { name })).toBeOnTheScreen();
  }
});

it('se lit dans la Bible de la bibliothèque, de l’Ancien Testament au Nouveau', async () => {
  await openApp('/lectio');
  await press('Commencer');
  expect(screen).toHavePathname('/lecture/1');
  expect(screen.getByRole('header', { name: 'Livre gn 1' })).toBeOnTheScreen();
  // La lettrine est à part : le texte commence à sa deuxième lettre.
  expect(screen.getAllByText(/erset de gn 1\./).length).toBeGreaterThan(0);
  await press('Continuer : Livre mt 1');
  expect(screen.getByRole('header', { name: 'Livre mt 1' })).toBeOnTheScreen();
});

it('une lectio commencée avec un autre plan garde son numéro de jour et ses jours lus', async () => {
  changeDiary((diary) => ({
    ...diary,
    lectio: { ...diary.lectio, day: 29, read: { 1: '2026-11-25', 28: '2026-12-22' } },
  }));
  await openApp('/');
  expect(
    screen.getByRole('button', { name: /^Lectio divina Jour 29 : .+, puis Livre mc 1$/ }),
  ).toBeOnTheScreen();
  await openApp('/lectio');
  expect(screen.getByText(/^2 jours sur 260\./)).toBeOnTheScreen();
});
