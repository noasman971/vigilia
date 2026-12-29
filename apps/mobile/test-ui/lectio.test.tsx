// La lectio divina quand la bibliothèque a son plan : l'écran, l'accueil, Découvrir et la recherche le suivent. Le plan est
// de fantaisie, à rebours, comme les 73 livres : le dépôt est public. Sans plan : lectio-computed.test.tsx.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import type { Diary } from '../src/companion/diary';
import { changeDiary } from '../src/companion/use-diary';
import { createLectioDocument } from '../test/companion/lectio-document';
import { createWholeLibrary } from '../test/companion/whole-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const DOCUMENT = createLectioDocument();
const library = createWholeLibrary({ bibles: ['fillion'] });
const readDocument = jest.fn((name: string) => (name === 'lectio' ? DOCUMENT : null));
/** Chapitre que cette Bible n'a pas, au milieu d'un livre : celui du jour 3. */
const MISSING = 'ap 20';

deliverLibrary({
  ...library,
  readDocument,
  readChapter: (bible, book, chapter) =>
    `${book} ${chapter}` === MISSING ? [] : library.readChapter(bible, book, chapter),
});
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
/** Ce que le cahier garde de la lectio. */
function readLectio(): Diary['lectio'] {
  let lectio: Diary['lectio'] | undefined;
  changeDiary((diary) => {
    ({ lectio } = diary);
    return diary;
  });
  return lectio!;
}
const listTexts = () =>
  screen.root!.queryAll(({ type }) => type === 'Text').map((text) => text.children.join(''));

// En premier : le plan d'une bibliothèque ne se lit qu'une fois.
it('tant que la lectio n’est pas commencée, ni l’accueil, ni Découvrir, ni la recherche ne lisent le plan', async () => {
  await openApp('/');
  expect(
    screen.getByRole('button', { name: 'Lectio divina Prier avec la Bible, un passage par jour' }),
  ).toBeOnTheScreen();
  await openApp('/decouvrir');
  expect(screen.getByRole('button', { name: 'Lectio divina' })).toBeOnTheScreen();
  await openApp('/recherche');
  expect(readDocument).not.toHaveBeenCalledWith('lectio');
});

it('l’écran dit le jour, les passages et les minutes de ce plan, sans crédit ni note', async () => {
  await openApp('/lectio');
  expect(screen.getByRole('header', { name: 'Livre 2m 15' })).toBeOnTheScreen();
  expect(screen.getByText('Puis Livre ap 22')).toBeOnTheScreen();
  expect(screen.getByText('Lectio divina, jour 1 sur 260')).toBeOnTheScreen();
  expect(screen.getByText('Environ 9 min de lecture')).toBeOnTheScreen();
  // Ce plan n'a pas les psaumes : la présentation ne dit pas le contraire.
  expect(
    screen.getByText(/toute la Bible est lue\. Les psaumes sont dans les heures de l’office\.$/),
  ).toBeOnTheScreen();
  for (const name of ['Les quatre temps', 'Le plan']) {
    expect(screen.getByRole('header', { name })).toBeOnTheScreen();
  }
  expect(listTexts().filter((text) => /Scriptura|d’où viennent/iu.test(text))).toEqual([]);
});

it('se lit dans la Bible de la bibliothèque, dans l’ordre de ce plan', async () => {
  await openApp('/lectio');
  await press('Commencer');
  expect(screen).toHavePathname('/lecture/1');
  expect(screen.getByRole('header', { name: 'Livre 2m 15' })).toBeOnTheScreen();
  // La lettrine est à part : le texte commence à sa deuxième lettre.
  expect(screen.getAllByText(/erset de 2m 15\./).length).toBeGreaterThan(0);
  await press('Continuer : Livre ap 22');
  expect(screen.getByRole('header', { name: 'Livre ap 22' })).toBeOnTheScreen();
  expect(screen.getByText('Scène inventée')).toBeOnTheScreen();
});

it('la recherche y mène', async () => {
  await openApp('/recherche');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'lectio');
  await press(/^Lectio divina/);
  expect(screen).toHavePathname('/lectio');
});

it('une lectio commencée avec un autre plan garde son jour, ses jours lus, ses versets et ses notes', async () => {
  const kept = { 29: ['gn|1|1'] };
  changeDiary((diary) => ({
    ...diary,
    lectio: {
      ...{ ...diary.lectio, day: 29, read: { 1: '2026-11-25', 28: '2026-12-22' } },
      ...{ kept, notes: { 29: 'Note inventée.' }, steps: { 29: 2 } },
    },
  }));
  const before = readLectio();
  await openApp('/');
  // Le numéro reste, le passage est celui du plan de la bibliothèque.
  await press(/^Lectio divina Jour 29 : Livre 1m 3, puis Livre 1jn 2$/);
  expect(screen.getByText(/^2 jours sur 260\./)).toBeOnTheScreen();
  await press('Reprendre');
  // Le verset gardé n'est pas du passage de ce jour : il attend quand même la méditation.
  expect(screen.getByText('Votre verset')).toBeOnTheScreen();
  expect(screen.getByText('Livre gn 1, 1')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Note inventée.')).toBeOnTheScreen();
  expect(readLectio()).toEqual(before);
});

it('un chapitre que cette Bible n’a pas se dit, et la page se lit quand même', async () => {
  changeDiary((diary) => ({ ...diary, lectio: { ...diary.lectio, steps: { 3: 1 } } }));
  await openApp('/lecture/3');
  expect(screen.getByRole('header', { name: 'Livre ap 20' })).toBeOnTheScreen();
  expect(screen.getByText('Ce chapitre n’est pas dans cette Bible.')).toBeOnTheScreen();
  // Le temps, en tête, puis le bouton au pied.
  await userEvent.setup().press(screen.getAllByRole('button', { name: 'Méditer' }).at(-1)!);
  expect(screen.getByText('Votre verset')).toBeOnTheScreen();
});
