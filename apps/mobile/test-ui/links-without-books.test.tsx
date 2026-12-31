// Sans la base des livres, aucun renvoi : ni ligne vide, ni promesse. La messe ouvre la Bible quand même.
import { screen } from 'expo-router/testing-library';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

deliverLibrary(createFantasyLibrary({ bibles: ['fillion'] }));
beforeEach(() => void takeReadyPhone());

it('un chapitre de la Bible n’a ni « Lu à la messe » ni « Chez les Pères »', async () => {
  await openApp('/bible?livre=lc&chapitre=2');
  expect(screen.getByText('Chapitre précédent')).toBeOnTheScreen();
  expect(screen.queryByText('Lu à la messe')).toBeNull();
  expect(screen.queryByText('Chez les Pères')).toBeNull();
});

it.each([
  ['/bible/messes?livre=lc&chapitre=2', 'Aucune messe n’est notée pour ce chapitre.'],
  ['/bible/peres?livre=lc&chapitre=2', 'Aucun livre n’est relié à ce chapitre.'],
  ['/bible/peres', 'Aucun livre n’est relié à ce chapitre.'],
])('%s : l’écran le dit', async (address, words) => {
  await openApp(address);
  expect(screen.getByText(words)).toBeOnTheScreen();
});

it('l’évangile du jour ne propose aucun livre', async () => {
  await openApp('/evangile?date=2026-12-27');
  expect(screen.getByText('Voir dans la Bible')).toBeOnTheScreen();
  expect(screen.queryByText('Lire un Père sur cet évangile')).toBeNull();
});

it('l’accueil n’a pas de « Parole d’un Père »', async () => {
  await openApp('/');
  expect(screen.getByText('Le lendemain')).toBeOnTheScreen();
  expect(screen.queryByText('Parole d’un Père')).toBeNull();
});
