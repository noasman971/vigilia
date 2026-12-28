// Les écrans de la maquette, avec une bibliothèque qui a ses textes. Tous sont inventés : le dépôt est public.
import { act, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { screen } from 'expo-router/testing-library';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { listPosted, phoneAnswers, touchReminder } from './support/companion-ports';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});
beforeEach(() => void takeReadyPhone());

it.each([
  ['/', 'Jour inventé 23'],
  ['/recherche', 'Pour commencer'],
  ['/evangile', 'Voir dans la Bible'],
  ['/saison', 'Lire la Nativité'],
  ['/fetes', 'Grandes fêtes'],
  ['/chapelets', 'Couronne inventée'],
  ['/chapelet', 'Au départ'],
  ['/chapelet?chapelet=michel', 'Couronne inventée'],
  ['/chapelet?serie=joyful&mystere=1', 'Méditation inventée.'],
  ['/angelus', 'Prière angelus'],
  ['/oraison/pater', 'Prière pater'],
  ['/moment/matin', 'Pour continuer'],
  ['/prieres', 'Groupe inventé'],
  ['/saints', 'Saint inventé'],
  ['/saint/12-23', 'Saint inventé'],
  ['/livres', 'Livres'],
  ['/lectio', 'Lectio divina'],
  ['/confession', 'Se confesser pas à pas'],
  ['/examen', 'Partie inventée'],
  ['/examen/guide', 'Se confesser pas à pas'],
  ['/cahier', 'Mon cahier'],
  ['/rappel', 'Arrêté'],
  ['/reglages', 'Gestes et attitudes'],
  ['/messe', 'Introït'],
  ['/office', 'Office'],
  ['/moi', 'Mes intentions'],
  ['/decouvrir', 'Les saints'],
])('%s se dessine : « %s »', async (url, words) => {
  await openApp(url);
  expect((await screen.findAllByText(words, { includeHiddenElements: true })).length).toBeGreaterThan(0);
});

it('le chapelet avance, recule et se termine', async () => {
  await openApp('/chapelet');
  // Le premier pas du document a deux prières : deux pages.
  expect(screen.queryByText('Phrase inventée.')).toBeNull();
  await press('Suivant');
  expect(screen.getByText('Phrase inventée.')).toBeOnTheScreen();
  // Un appui trop proche du précédent est un rebond du doigt.
  jest.advanceTimersByTime(2000);
  await press('Suivant');
  expect(screen.getByText('Mystère inventé')).toBeOnTheScreen();
  jest.advanceTimersByTime(2000);
  await press('Prier la dizaine');
  expect(screen.getByText('Petit grain')).toBeOnTheScreen();
  jest.advanceTimersByTime(2000);
  await press('Précédent');
  expect(screen.getByText('Mystère inventé')).toBeOnTheScreen();
});

it('l’étagère n’étire pas ses livres : une rangée qui passe à la ligne et étire leur ôte leur proportion', async () => {
  await openApp('/livres');
  const book = screen.getByRole('button', { name: 'Livre, inventé' });
  expect(StyleSheet.flatten(book.props.style)).toMatchObject({ aspectRatio: 3 / 4.3 });
  expect(StyleSheet.flatten(book.parent?.props.style)).toMatchObject({
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  });
});

it('chercher : un mot tapé donne ce qui le porte, et la Bible reste à un appui', async () => {
  await openApp('/recherche');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'vepres');
  await press(/^Vêpres/);
  expect(screen).toHavePathname('/office');
});

it('une fête ouvre l’accueil à son jour', async () => {
  await openApp('/fetes');
  await press(/^Jour inventé 25, /);
  expect(screen).toHavePathname('/');
  expect(screen.getAllByText('Jour inventé 25').length).toBeGreaterThan(0);
});

it('la date de la dernière confession se choisit et se dit', async () => {
  await openApp('/confession');
  await press('Ma dernière confession : choisir une date');
  await press('Mardi 22 décembre 2026');
  expect(screen.getByText('Ma dernière confession, hier')).toBeOnTheScreen();
});

describe('rappel de confession', () => {
  const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
  beforeEach(() => void (phoneAnswers.isAllowed = true));

  it('s’allume, change de rythme et d’heure, puis s’éteint : le téléphone suit', async () => {
    await openApp('/rappel');
    expect(screen.getByText(/^Un rappel discret/)).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Rappel de confession : Activé' }));
    await settle();
    expect(listPosted()[0]).toMatchObject({ title: 'Le moment que vous avez choisi', time: { hour: 10 } });
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Rythme : Premier vendredi' }));
    await settle();
    expect(listPosted().map(({ date }) => date)).toEqual(
      expect.arrayContaining(['2027-01-01', '2027-02-05', '2027-03-05']),
    );
    expect(screen.queryByText('Quel jour')).toBeNull();
    await press(/^À quelle heure/);
    await press('Une heure plus tard');
    await settle();
    expect(listPosted().every(({ time }) => time.hour === 11)).toBe(true);
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Rappel de confession : Arrêté' }));
    await settle();
    expect(listPosted()).toEqual([]);
  });

  it('sans autorisation, le dit et mène aux réglages du téléphone', async () => {
    phoneAnswers.isAllowed = false;
    await openApp('/rappel');
    await userEvent.setup().press(screen.getByRole('radio', { name: 'Rappel de confession : Activé' }));
    await settle();
    expect(screen.getByText('Votre téléphone n’autorise pas les rappels de l’app.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ouvrir les réglages du téléphone' })).toBeOnTheScreen();
    expect(listPosted()).toEqual([]);
  });

  it('touché, il ouvre « Confession »', async () => {
    await openApp('/');
    await act(async () => touchReminder('confession:2027-01-02'));
    expect(screen).toHavePathname('/confession');
  });

  it('touché app fermée, il l’ouvre sur « Confession », l’accueil derrière', async () => {
    touchReminder('confession:2027-01-02');
    await openApp('/');
    await settle();
    expect(screen).toHavePathname('/confession');
  });
});
