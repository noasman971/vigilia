// Les livres des Pères de l'Église : leur écran, rangé par auteur, et ce que leurs livres ont de particulier. Tout est inventé.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { FATHER_DOCUMENTS } from '../test/books/fantasy-book';
import { deliverBooks } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

deliverBooks({
  ...{ bibles: [], books: [], readChapter: () => [], rosary: null },
  ...{ rows: { all: () => [] }, close: () => undefined },
  readDocument: (name) => FATHER_DOCUMENTS[name] ?? null,
});
beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('« Livres » y mène, et ne mêle pas leurs livres aux autres', async () => {
  await openApp('/livres');
  expect(button(/^Le Bateau/)).toBeOnTheScreen();
  expect(screen.queryByText('Lettre au port')).toBeNull();
  expect(screen.queryByText('La Marée')).toBeNull();
  await press('Pères de l’Église 4 livres, rangés par auteur');
  expect(screen).toHavePathname('/peres');
});

it('chaque Père a son nom, son siège, ses dates et ses livres', async () => {
  await openApp('/peres');
  expect(screen.getAllByRole('header').flatMap(({ props }) => props.children as string)).toEqual([
    'Pères de l’Église',
    'Saint Ancien',
    'Saint Timon du Phare',
    'Auteur inconnu',
  ]);
  expect(screen.getByText('Évêque du Phare, mort vers 99.')).toBeOnTheScreen();
  await press('Lettre au port Traduit par Une passagère');
  expect(screen).toHavePathname('/livre/lettre');
});

it('un livre ancien sans auteur connu a sa place, après les Pères, et n’est donné à personne', async () => {
  await openApp('/peres');
  expect(screen.getByText('Livre des premiers temps de l’Église, sans nom d’auteur.')).toBeOnTheScreen();
  expect(button('La Marée Écrit vers l’an 90\u00a0; traduit par Une passagère')).toBeOnTheScreen();
  expect(screen.queryByText(/apôtres/)).toBeNull();
});

it('un livre d’une seule partie montre ses sections sans les replier', async () => {
  await openApp('/livre/lettre');
  expect(screen.queryByRole('button', { expanded: true })).toBeNull();
  await press('Partie 2, Du retour.');
  expect(screen.getByRole('header', { name: 'Lettre au port, partie 2' })).toBeOnTheScreen();
  expect(button('Du départ. Partie précédente')).toBeOnTheScreen();
});

it('un passage perdu se dit à sa place', async () => {
  await openApp('/livre/lettre/1.2');
  expect(screen.getByTestId('book-line-1')).toHaveTextContent('Il manque ici la page du phare.');
});

it('l’ouverture de la lettre ne dit son titre qu’une fois', async () => {
  await openApp('/livre/lettre/1.0');
  expect(screen.getAllByRole('header', { name: /^Lettre au port/ })).toHaveLength(1);
});

it('« À propos » mène à ceux qui ont transcrit le texte', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await openApp('/livre/lettre/a-propos');
  await userEvent.setup().press(screen.getByRole('link', { name: 'Voir qui a transcrit ce texte' }));
  expect(open).toHaveBeenCalledWith('https://exemple.invalid/lettre?historique');
});

it('un recueil nomme chaque lettre par son titre, et l’historique de chacune', async () => {
  await openApp('/livre/lettres');
  await press('Lettre à l’île');
  expect(screen.getByRole('header', { name: 'Lettres' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Lettre à l’île' })).toBeOnTheScreen();
  await press('Lettre au large Lettre suivante');
  expect(screen.getByRole('header', { name: 'Lettre au large' })).toBeOnTheScreen();
  await openApp('/livre/lettres/a-propos');
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await userEvent.setup().press(screen.getByRole('link', { name: 'Voir qui a transcrit : Lettre au large' }));
  expect(open).toHaveBeenCalledWith('https://exemple.invalid/large?historique');
});

it('« À propos » dit les fautes de copie que Vigilia a corrigées, et leur page', async () => {
  await openApp('/livre/lettres/a-propos');
  expect(screen.getByRole('header', { name: 'Fautes de copie corrigées' })).toBeOnTheScreen();
  expect(screen.getByText('« à l’ile », corrigé en « à l’île », page 12')).toBeOnTheScreen();
  await openApp('/livre/lettre/a-propos');
  expect(screen.queryByRole('header', { name: 'Fautes de copie corrigées' })).toBeNull();
});

it('« À propos » ouvre aussi la page du second site, quand un livre vient de deux', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await openApp('/livre/discours/a-propos');
  await userEvent
    .setup()
    .press(screen.getByRole('link', { name: 'Ouvrir la page de la source : Second discours' }));
  expect(open).toHaveBeenCalledWith('https://exemple.invalid/second');
});

it('une longue liste de fautes de copie se range par parties, qui se déplient quand on le demande', async () => {
  await openApp('/livre/discours/a-propos');
  expect(screen.getByRole('header', { name: 'Fautes de copie corrigées' })).toBeOnTheScreen();
  expect(screen.queryByText('« vagne 1 », corrigé en « vague 1 », page 1')).toBeNull();
  await press('Corrections 1 à 200');
  expect(screen.getByText('« vagne 200 », corrigé en « vague 200 », page 200')).toBeOnTheScreen();
  expect(screen.queryByText('« vagne 201 », corrigé en « vague 201 », page 201')).toBeNull();
  await press('Corrections 201 à 245');
  expect(screen.getByText('« vagne 245 », corrigé en « vague 245 », page 245')).toBeOnTheScreen();
  await press('Corrections 1 à 200');
  expect(screen.queryByText('« vagne 1 », corrigé en « vague 1 », page 1')).toBeNull();
});

it('« À propos » dit ce qu’il faut savoir du texte, s’il y a quelque chose à savoir', async () => {
  await openApp('/livre/lettres/a-propos');
  expect(screen.getByRole('header', { name: 'À savoir' })).toBeOnTheScreen();
  expect(screen.getByText('Quelqu’un a rajeuni la langue de ces lettres.')).toBeOnTheScreen();
  await openApp('/livre/lettre/a-propos');
  expect(screen.queryByRole('header', { name: 'À savoir' })).toBeNull();
});

it('un chapitre sans titre se nomme par son numéro, et la table montre ses premiers mots', async () => {
  await openApp('/livre/discours');
  expect(screen.getByRole('button', { name: 'Premier discours' })).toBeOnTheScreen();
  expect(screen.getByText('Le port est loin…')).toBeOnTheScreen();
  await press('Chapitre II, Le port est loin…');
  expect(screen.getAllByRole('header')).toHaveLength(1);
  expect(screen.getByRole('header', { name: 'Premier discours, chapitre II' })).toBeOnTheScreen();
  expect(button('Premier discours, chapitre I Chapitre précédent')).toBeOnTheScreen();
  await press('Second discours, chapitre I Chapitre suivant');
  expect(screen.getByRole('header', { name: 'Second discours, chapitre I' })).toBeOnTheScreen();
});
