// L'app construite sans aucun texte de la bibliothèque : le même dessin que la maquette. Un texte absent laisse la place au
// texte public, latin compris ; sans texte public, son élément se masque, sans laisser de trou.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...{ bibles: [], books: [], readChapter: () => [], readDocument: () => null, rosary: null },
  ...{ rows: { all: () => [] }, close: () => undefined },
});
// Mercredi 23 décembre 2026, à midi.
beforeEach(() => void takeReadyPhone());

const setPhoneTime = (hour: number) => jest.setSystemTime(new Date(2026, 11, 23, hour));
const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));
const listTexts = () =>
  screen.root!.queryAll(({ type }) => type === 'Text').map((text) => text.children.join(''));

const ADDRESSES = [
  ...['/', '/decouvrir', '/saison', '/fetes', '/evangile', '/prieres', '/moment/matin', '/moment/soir'],
  ...['/oraison/pater', '/angelus', '/chapelets', '/chapelet', '/confession', '/examen/guide', '/cahier'],
  ...['/rappel', '/reglages', '/diocese', '/recherche', '/messe', '/office', '/moi'],
];

it.each(ADDRESSES)(
  '%s ne dit jamais qu’un texte manque, et ne laisse ni guillemets ni ligne vides',
  async (url) => {
    await openApp(url);
    const texts = listTexts();
    expect(texts.length).toBeGreaterThan(0);
    expect(
      texts.filter((text) => /n’est pas dans (cette version de )?l’app|Prenez votre livre|«\s*»/u.test(text)),
    ).toEqual([]);
    expect(texts.filter((text) => text.trim() === '')).toEqual([]);
  },
);

describe('l’accueil', () => {
  it('le matin : la prière du matin de la maquette, en latin', async () => {
    setPhoneTime(8);
    await openApp('/');
    await userEvent.setup().press(screen.getAllByRole('button', { name: /^Prière du matin/ })[0]!);
    expect(screen).toHavePathname('/moment/matin');
    expect(screen.getByText('Pour continuer')).toBeOnTheScreen();
    expect(screen.getByText(/^Jam lucis orto/i)).toBeOnTheScreen();
    // Un seul texte : rien à choisir.
    expect(screen.queryByRole('radio', { name: /^Langue/ })).toBeNull();
  });

  it('le soir : la prière du soir, sans lien vers un examen absent', async () => {
    setPhoneTime(21);
    await openApp('/');
    await userEvent.setup().press(screen.getAllByRole('button', { name: /^Prière du soir/ })[0]!);
    expect(screen).toHavePathname('/moment/soir');
    expect(screen.queryByRole('button', { name: 'Faire l’examen complet' })).toBeNull();
  });

  it('l’évangile du jour dit son passage en français', async () => {
    await openApp('/');
    expect(screen.getByRole('button', { name: /^L’évangile du jour Saint / })).toBeOnTheScreen();
  });
});

it('Découvrir : la confession, la Bible et les fêtes, faute de livres et de saints', async () => {
  await openApp('/decouvrir');
  for (const name of [/^Confession/, /^Bible/, /^Grandes fêtes/]) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
  expect(screen.queryByRole('button', { name: /^(Lectio|Livres|Les saints)/ })).toBeNull();
});

it('Confession : le rappel, le cahier et la dernière confession restent ; l’examen se masque', async () => {
  await openApp('/confession');
  for (const name of [/^Rappel/, /^Mon cahier/, /^Se confesser pas à pas/]) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
  expect(screen.queryByRole('button', { name: /^Examen/ })).toBeNull();
});

it('une fête ouvre l’accueil à son jour', async () => {
  await openApp('/fetes');
  await userEvent.setup().press((await screen.findAllByRole('button', { name: /25 décembre/ }))[0]!);
  expect(screen).toHavePathname('/');
});

it('Prières : le matin et le soir de la maquette, et une ancienne adresse y mène', async () => {
  await openApp('/prieres');
  await press(/^Prière du matin|^Le matin|^Matin/);
  expect(screen).toHavePathname('/moment/matin');
  await screen.unmount();
  await openApp('/priere/matin');
  expect(screen.getByText('Pour continuer')).toBeOnTheScreen();
});

it('l’évangile : le latin, son passage en français, et la messe à un appui', async () => {
  await openApp('/evangile');
  expect(screen.getByText(/^Saint /)).toBeOnTheScreen();
  await press('Suivre la messe');
  expect(screen).toHavePathname('/messe');
});

it('l’office, sans les explications des heures : ni lien, ni entrée dans la recherche', async () => {
  await openApp('/office');
  expect(screen.getByRole('header', { name: 'Sexte' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Comprendre/ })).toBeNull();
  await screen.unmount();
  await openApp('/recherche');
  await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'heures');
  expect(screen.queryByRole('button', { name: /^Les huit heures/ })).toBeNull();
  await screen.unmount();
  // Une adresse gardée d'une autre version de l'app le dit, au lieu d'une page vide.
  await openApp('/office/comprendre?heure=tierce');
  expect(screen.getByText('Cette explication n’est pas dans cette version de l’app.')).toBeOnTheScreen();
});

describe('chercher', () => {
  it('une prière, une heure, un chapelet par leur nom', async () => {
    await openApp('/recherche');
    expect(screen.getByText('Pour commencer')).toBeOnTheScreen();
    await userEvent.setup().type(screen.getByLabelText('Chercher dans l’app'), 'vepres');
    await press(/^Vêpres/);
    expect(screen).toHavePathname('/office');
  });
});
