// L'accueil et Découvrir quand la bibliothèque a ses textes. Tous sont inventés : le dépôt est public.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { changeDiary } from '../src/companion/use-diary';
import { changeBibleNotes } from '../src/screens/bible/use-bible-notes';
import { createWholeLibrary } from '../test/companion/whole-library';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

/** À Noël, la bibliothèque a l'évangile de la troisième messe ; l'app ouvre la première. */
const DAYS = {
  ...(COMPANION_DOCUMENTS.days as object),
  verses: {
    '2026-12-24': { reference: 'Matthieu 1, 18', french: 'Verset de la vigile.', latin: 'Lorem.' },
    '2026-12-25': { reference: 'Jean 1, 1', french: 'Verset de la troisième messe.', latin: 'Ipsum.' },
  },
  gospels: {
    '2026-12-24': { book: 'mt', chapter: 1, verse: 18, reference: 'Évangile inventé', french: 'Texte.' },
    '2026-12-25': { book: 'jn', chapter: 1, verse: 1, reference: 'Saint Jean 1, 1-14', french: 'Texte.' },
  },
};

const library = createWholeLibrary({ bibles: ['crampon', 'tours'] });
/** S. Luc 2 en entier ; les autres chapitres n'ont qu'un verset, et donc aucun évangile. */
const LUKE_2 = Array.from({ length: 52 }, (_, index) => index + 1);
const writeVerse = (bible: string, number: number) =>
  number === 33 ? `Il dit : « verset ${number}, ${bible} ».` : `Verset ${number}, ${bible}.`;

deliverLibrary({
  ...library,
  readDocument: (name) => (name === 'days' ? DAYS : (COMPANION_DOCUMENTS[name] ?? null)),
  readChapter: (bible, book, chapter) =>
    book === 'lc' && chapter === 2
      ? LUKE_2.map((number) => ({ number, text: writeVerse(bible, number), endsParagraph: false }))
      : library.readChapter(bible, book, chapter),
});
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
/** Pâques 2027 : 28 mars. */
const setEasterTime = (hour: number) => jest.setSystemTime(new Date(2027, 2, 28, hour));

describe('au temps pascal, avec le texte de l’Angélus', () => {
  it('à midi, le premier bouton est le Regina cæli', async () => {
    setEasterTime(12);
    await openApp('/');
    expect(screen.queryByRole('button', { name: 'L’angélus' })).toBeNull();
    // Le bouton y mène déjà : la tuile reste à l'examen.
    expect(screen.getByRole('button', { name: 'Examen' })).toBeOnTheScreen();
    await press('Regina cæli');
    expect(screen).toHavePathname('/angelus');
    expect(screen.getByLabelText(/^Regína cæli/)).toBeOnTheScreen();
  });

  it('le matin, la tuile et la ligne disent le Regina cæli', async () => {
    setEasterTime(8);
    await openApp('/');
    expect(screen.getByRole('button', { name: 'Regina cæli' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Angélus/ })).toBeNull();
    await press(/^Regina cæli,? Matin, midi et soir$/);
    expect(screen).toHavePathname('/angelus');
  });
});

it('hors du temps pascal : l’angélus à midi, et la tuile de l’examen', async () => {
  await openApp('/');
  expect(screen.getByRole('button', { name: 'Examen' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Regina/ })).toBeNull();
  await press('L’angélus');
  expect(screen.getByText('Prière angelus')).toBeOnTheScreen();
});

it('le soir, l’accueil ne dit rien des points cochés', async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 21));
  await openApp('/examen');
  expect(changeDiary((diary) => ({ ...diary, faults: { 'c1.0': { count: 2 } } }))).toBe(true);
  await screen.unmount();
  await openApp('/');
  expect(screen.getByText('Commandements, préceptes, péchés capitaux')).toBeOnTheScreen();
  expect(screen.queryByText(/à dire|point/)).toBeNull();
});

it('l’évangile de la bibliothèque est dit s’il est celui de la messe, sinon celui de la messe', async () => {
  await openApp('/');
  await press(/^Jeudi 24 décembre, /);
  expect(screen.getByText('« Verset de la vigile. »')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^L’évangile du jour Évangile inventé/ })).toBeOnTheScreen();

  await press(/^Vendredi 25 décembre, /);
  expect(screen.queryByText('« Verset de la troisième messe. »')).toBeNull();
  expect(screen.getByRole('button', { name: /^L’évangile du jour Saint Luc 2, 1-14/ })).toBeOnTheScreen();
  // La phrase est alors le premier verset de l'évangile montré.
  expect(screen.getByText('Saint Luc 2, 1 (Bible crampon)')).toBeOnTheScreen();
  expect(screen.getByText('« Verset 1, crampon. »')).toBeOnTheScreen();
});

describe('un jour sans phrase choisie', () => {
  it('le premier verset de l’évangile, tel quel, dans la Bible que lit la personne, et son lien', async () => {
    changeBibleNotes((notes) => ({ ...notes, bible: 'tours' }));
    // Dimanche dans l'octave de Noël : Luc 2, 33-40. Ce verset a déjà ses guillemets.
    jest.setSystemTime(new Date(2026, 11, 27, 12));
    await openApp('/');
    expect(screen.getByText('Saint Luc 2, 33 (Bible tours)')).toBeOnTheScreen();
    expect(screen.getByText('Il dit : « verset 33, tours ».')).toBeOnTheScreen();
    await press('Lire l’évangile du jour');
    expect(screen).toHavePathname('/evangile');
    expect(screen).toHaveSearchParams({ date: '2026-12-27' });
  });

  it('rien si aucune Bible française n’a tout le passage', async () => {
    // Mercredi 23 décembre 2026 : Luc 3, dont ces Bibles n'ont que le premier verset.
    await openApp('/');
    expect(screen.queryByText(/^Saint Luc 3, 1 /)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Lire l’évangile du jour' })).toBeNull();
  });
});

it('la lectio se montre aujourd’hui, jamais sous la date d’un autre jour', async () => {
  await openApp('/');
  expect(screen.getByRole('button', { name: /^Lectio divina/ })).toBeOnTheScreen();
  await press(/^Vendredi 25 décembre, /);
  expect(screen.getByRole('header', { name: 'Vendredi 25 décembre 2026' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Lectio divina/ })).toBeNull();
});

it('Découvrir a tout : la lectio, la confession, les livres, les saints, et les grandes fêtes', async () => {
  await openApp('/decouvrir');
  for (const name of ['Lectio divina', 'Confession', 'Livres', 'Les saints', 'Grandes fêtes']) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
  expect(screen.queryByRole('button', { name: 'Bible' })).toBeNull();
  await press('Grandes fêtes');
  expect(screen).toHavePathname('/fetes');
  await press('Ouvrir le calendrier');
  expect(screen).toHavePathname('/calendrier');
});
