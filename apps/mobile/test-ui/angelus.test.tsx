// Angélus et Regina cæli, avec la vraie base : celui du jour, l'autre à une touche, le texte absent dit absent.
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { openApp, takeReadyPhone } from './support/phone';

const MISSING = 'Le texte de l’Angélus n’est pas encore dans l’app. Prenez votre livre.';

beforeEach(() => void takeReadyPhone());

it('en Avent, l’Angélus dit que son texte manque ; le Regina cæli est à une touche', async () => {
  const user = userEvent.setup();
  await openApp('/prieres');
  await user.press(screen.getByRole('button', { name: 'Angélus et Regina cæli' }));
  expect(screen).toHavePathname('/angelus');
  expect(screen.getByRole('header', { name: 'Angélus' })).toBeOnTheScreen();
  expect(screen.getByText(MISSING)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Source/ })).toBeNull();
  await user.press(screen.getByRole('radio', { name: 'Prière : Regina cæli' }));
  expect(screen.getByRole('header', { name: 'Regina cæli' })).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Regína cæli/)).toBeOnTheScreen();
  expect(screen.queryByText(MISSING)).toBeNull();
  expect(screen.getByRole('button', { name: 'Source : Regina cæli' })).toBeOnTheScreen();
});

it('au temps pascal, l’écran s’ouvre sur le Regina cæli', async () => {
  jest.setSystemTime(new Date(2027, 2, 28, 12));
  await openApp('/angelus');
  expect(screen.getByRole('radio', { name: 'Prière : Regina cæli' })).toBeChecked();
  expect(screen.getByLabelText(/^Regína cæli/)).toBeOnTheScreen();
  expect(screen.getByText(/^Au temps pascal, cette page s’ouvre sur le Regina cæli/)).toBeOnTheScreen();
});
