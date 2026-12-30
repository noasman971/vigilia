// Lectio du jour : l'accueil, les cinq temps, ce qui se garde quand l'app se ferme, et ce qui passe au cahier. Méditations et
// versets de fantaisie : le dépôt est public. Le 30 décembre 2026, la messe lit Luc 2, 15-20.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { changeDayLectio, type Diary } from '../src/companion/diary';
import { changeDiary, reloadDiary } from '../src/companion/use-diary';
import { changeBibleNotes } from '../src/screens/bible/use-bible-notes';
import { makeMeditation } from '../test/companion/meditations-document';
import { createWholeLibrary } from '../test/companion/whole-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const TODAY = '2026-12-30';
const MEDITATIONS = {
  hier: makeMeditation('Méditation d’hier', 'Tempora/Nat29'),
  jour: makeMeditation('Méditation du jour', 'Tempora/Nat30'),
};
const library = createWholeLibrary({ bibles: ['fillion'] });
const luke = Array.from({ length: 21 }, (_, index) => ({
  ...{ number: index + 1, text: `Verset ${index + 1} de lc, inventé,`, endsParagraph: false },
}));

deliverLibrary({
  ...library,
  readDocument: (name) => (name === 'lectio/meditations' ? MEDITATIONS : null),
  readChapter: (bible, book, chapter) =>
    book === 'lc' && chapter === 2 ? luke : library.readChapter(bible, book, chapter),
});
beforeEach(() => {
  takeReadyPhone();
  jest.setSystemTime(new Date(2026, 11, 30, 12));
});

const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const press = (name: string | RegExp) => user().press(screen.getByRole('button', { name }));
/** Bouton du pied : le même mot est aussi en haut, dans la barre des temps. */
const pressLast = (name: string) => user().press(screen.getAllByRole('button', { name }).at(-1)!);
function readDiary(): Diary {
  let kept: Diary | undefined;
  changeDiary((diary) => {
    kept = diary;
    return diary;
  });
  return kept!;
}
const readDay = () => readDiary().lectio.daily[TODAY];

it('l’accueil et Découvrir montrent le titre du jour, et mènent à la lectio', async () => {
  await openApp('/decouvrir');
  expect(screen.getByRole('button', { name: 'Méditation du jour Lectio divina' })).toBeOnTheScreen();
  await openApp('/');
  await press('Lectio divina Méditation du jour');
  expect(screen).toHavePathname('/lectio');
  expect(screen.getByRole('header', { name: 'Méditation du jour' })).toBeOnTheScreen();
  expect(screen.getByText('Lectio divina, mercredi 30 décembre')).toBeOnTheScreen();
  expect(screen.getAllByText('Saint Luc 2, 15-20')[0]).toBeOnTheScreen();
  expect(screen.getByText('Environ 15 min')).toBeOnTheScreen();
});

it('la semaine a ses sept jours ; un jour sans méditation mène à son évangile', async () => {
  await openApp('/lectio');
  const rows = screen.getAllByRole('button', { name: /^(?:Lun|Mar|Mercre|Jeu|Vendre|Same|Diman)/ });
  expect(rows).toHaveLength(7);
  expect(
    screen.getByRole('button', {
      name: 'Mercredi 30 décembre, aujourd’hui : Méditation du jour, Saint Luc 2, 15-20',
    }),
  ).toBeOnTheScreen();
  // Le 31 n'a pas la sienne : une autre du même évangile. Le 1er janvier a un autre évangile, sans méditation.
  expect(screen.getByRole('button', { name: /^Jeudi 31 décembre : Méditation d/ })).toBeOnTheScreen();
  await press('Vendredi 1er janvier : L’évangile du jour, Saint Luc 2, 21');
  expect(screen).toHavePathname('/evangile');
  expect(screen).toHaveSearchParams({ date: '2027-01-01' });
});

it('« Aller plus loin » mène au plan, inchangé, et dit d’où viennent les textes', async () => {
  await openApp('/lectio');
  await press('D’où viennent ces textes');
  expect(screen.getByText(/^Les paroles des Pères viennent de la Chaîne d’or/)).toBeOnTheScreen();
  await openApp('/lectio');
  await press('Lire toute la Bible Un plan de 260 jours, à son rythme');
  expect(screen).toHavePathname('/lectio/plan');
  expect(screen.getByText('Lectio divina, jour 1 sur 260')).toBeOnTheScreen();
});

it('un jour sans méditation le dit, et propose l’évangile', async () => {
  jest.setSystemTime(new Date(2027, 0, 1, 12));
  await openApp('/lectio');
  expect(screen.getByRole('header', { name: 'L’évangile du jour' })).toBeOnTheScreen();
  expect(screen.getByText('La méditation de ce jour n’est pas encore écrite.')).toBeOnTheScreen();
  await press('Lire l’évangile');
  expect(screen).toHavePathname('/evangile');
  // Ouverte par son adresse, la page de prière ne montre ni trou ni erreur.
  await openApp('/lectio/jour?date=2027-01-06');
  expect(screen.getByText('Saint Matthieu 2, 1-12')).toBeOnTheScreen();
});

it('le Vendredi saint, sans évangile à part, ne promet pas de méditation', async () => {
  const none = 'Pas de méditation pour ce jour.';
  await openApp('/lectio/jour?date=2027-03-26');
  expect(screen.getByText(none)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Lire l’évangile' })).toBeOnTheScreen();
  jest.setSystemTime(new Date(2027, 2, 26, 12));
  await openApp('/lectio');
  expect(screen.getByText(none)).toBeOnTheScreen();
});

it('se prie du début à la fin, puis range la note, la résolution et le verset', async () => {
  await openApp('/lectio');
  await press('Commencer');
  // Lire : cette bibliothèque n'a pas le missel de 1882, l'oraison reste en latin.
  expect(screen.getByText('Oraison de la messe, en latin')).toBeOnTheScreen();
  expect(screen.getByText('Demande inventée.')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Saint Luc 2, 15-20' })).toBeOnTheScreen();
  expect(screen.queryByText(/Verset 14 de lc|Verset 21 de lc/)).toBeNull();
  await user().press(screen.getByText(/^Verset 19 de lc/));
  expect(readDay()).toMatchObject({ kept: ['lc|2|19'] });

  await pressLast('Méditer');
  expect(screen.getByRole('header', { name: 'Verset 15 de lc, inventé.' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'De lc, inventé.' })).toBeOnTheScreen();
  expect(screen.getByText('« Parole inventée 1. »')).toBeOnTheScreen();
  expect(screen.getByText('Père inventé 2')).toBeOnTheScreen();
  // Un passage sans nom d'auteur n'en reçoit pas.
  expect(screen.getByText('La Chaîne d’or')).toBeOnTheScreen();
  await user().type(screen.getByLabelText('Ce que je veux garder'), 'Une note.');

  await pressLast('Prier');
  expect(screen.getByLabelText('Seigneur, dialogue inventé.')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Votre verset' })).toBeOnTheScreen();
  expect(screen.getByText('Saint Luc 2, 19')).toBeOnTheScreen();

  await pressLast('Contempler');
  expect(screen.getByText('« Verset 19 de lc, inventé, »')).toBeOnTheScreen();
  await press('Commencer');
  expect(screen.getByText('Restez en silence')).toBeOnTheScreen();

  await pressLast('Agir');
  expect(screen.getByText('Résolution inventée.')).toBeOnTheScreen();
  expect(screen.getByText('Méditation écrite pour Vigilia, à faire relire par un prêtre.')).toBeOnTheScreen();
  await press('Terminer');

  expect(screen).toHavePathname('/lectio');
  expect(screen.getByText('Résolution gardée dans Mon cahier. Deo gratias.')).toBeOnTheScreen();
  expect(screen.getByText('Priée aujourd’hui')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Relire' })).toBeOnTheScreen();
  expect(readDiary().notebook).toMatchObject([
    { kind: 'Résolution', date: '30 décembre', text: 'Résolution inventée.', isDone: false },
    { kind: 'Note', text: 'Méditation du jour (Saint Luc 2, 15-20) : Une note.' },
  ]);
  expect(readDay()).toEqual({ stage: 0, kept: [], note: '', resolution: '', isPrayed: true });
  let marks: unknown;
  changeBibleNotes((notes) => {
    ({ marks } = notes);
    return notes;
  });
  expect(marks).toMatchObject([{ kind: 'highlight', bible: 'fillion', book: 'lc', chapter: 2, verse: 19 }]);
});

it('l’app fermée, elle se rouvre au même temps, avec ce qui était écrit ; sa propre résolution passe avant l’autre', async () => {
  changeDiary((diary) => changeDayLectio(diary, TODAY, { stage: 4, resolution: 'La mienne.' }));
  reloadDiary();
  await openApp('/lectio');
  await press('Reprendre');
  expect(screen.getByDisplayValue('La mienne.')).toBeOnTheScreen();
  await press('Terminer');
  expect(readDiary().notebook).toMatchObject([{ kind: 'Résolution', text: 'La mienne.' }]);
});

it('la barre des temps mène de l’un à l’autre', async () => {
  await openApp('/lectio/jour');
  await press('Agir');
  expect(screen.getByRole('header', { name: 'Ma résolution' })).toBeOnTheScreen();
  await press('Lire');
  expect(screen.getByRole('header', { name: 'Je demande' })).toBeOnTheScreen();
  expect(readDay()).toMatchObject({ stage: 0, isPrayed: false });
});
