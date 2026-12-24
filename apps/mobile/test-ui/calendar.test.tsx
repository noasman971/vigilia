// Calendrier de la vraie app, avec la vraie base : le temps liturgique, dans la liste et dans un jour.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { openApp, takeReadyPhone } from './support/phone';

beforeEach(() => void takeReadyPhone());

it('la liste dit où un temps commence ; un jour ouvert dit dans quel temps il tombe', async () => {
  const user = userEvent.setup();
  await openApp('/calendrier');
  // En décembre 2026, un seul temps commence : Noël, le 25. L'Avent a commencé le 29 novembre.
  expect(screen.getAllByText(/^Début /)).toEqual([screen.getByText('Début du temps de Noël')]);
  expect(screen.queryByText('Avent')).toBeNull();
  await user.press(screen.getByRole('button', { name: /^Jeudi 24 décembre, / }));
  expect(screen.getByText('Avent')).toBeOnTheScreen();
});
