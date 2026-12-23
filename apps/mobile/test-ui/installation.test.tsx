// Les états de la base, vus des écrans : en cours, échec, version précédente gardée. La vie de la base est le
// vrai code ; seuls les fichiers du téléphone sont simulés.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { computeMd5, makeDatabaseFile, MEGABYTE } from '../test/content/fake-phone';
import { DELIVERED, openApp, takePhone } from './support/phone';

it('montre la vraie progression, puis ouvre l’app dès que les textes sont là', async () => {
  const phone = takePhone();
  let finishDelivery = () => {};
  phone.ports.embedded.fetch = () =>
    new Promise((resolve) => {
      phone.cached = DELIVERED.slice(0, DELIVERED.length / 2);
      finishDelivery = () => {
        phone.cached = DELIVERED;
        resolve();
      };
    });
  await openApp();
  expect(screen.getByRole('header', { name: /^Nous préparons les textes/ })).toBeOnTheScreen();
  await act(() => jest.advanceTimersByTime(100));
  expect(screen.getByRole('progressbar', { name: 'Installation des textes' })).toHaveAccessibilityValue({
    now: 50,
    text: '50 %, 1,0 Mo sur 2,0',
  });

  await act(() => finishDelivery());
  expect(screen.getByRole('tab', { name: 'Aujourd’hui' })).toBeSelected();
});

it('dit la place qui manque ; « Réessayer » ouvre l’app une fois la place faite', async () => {
  const user = userEvent.setup();
  const phone = takePhone({ freeBytes: MEGABYTE });
  await openApp();
  expect(screen.getByRole('header', { name: /^Il manque de la place/ })).toBeOnTheScreen();
  expect(screen.getByText('Libérez environ 29 Mo, puis réessayez.')).toBeOnTheScreen();

  phone.freeBytes = 100 * MEGABYTE;
  await user.press(screen.getByRole('button', { name: 'Réessayer' }));
  expect(screen.getByRole('tab', { name: 'Aujourd’hui' })).toBeSelected();
});

it('garde la version précédente et le dit ; « Réessayer » installe la nouvelle', async () => {
  const user = userEvent.setup();
  const previous = makeDatabaseFile(2);
  const phone = takePhone({ files: { [`contenu-${computeMd5(previous)}.db`]: previous } });
  phone.delivered = makeDatabaseFile(3);
  await openApp();
  const notice = () =>
    screen.queryByRole('header', { name: 'Les nouveaux textes n’ont pas pu être installés.' });
  expect(screen.getByRole('tab', { name: 'Aujourd’hui' })).toBeSelected();
  expect(notice()).toBeOnTheScreen();

  phone.delivered = DELIVERED;
  await user.press(screen.getByRole('button', { name: 'Réessayer' }));
  expect(notice()).toBeNull();
  expect([...phone.files.keys()]).toEqual([phone.currentName]);
});
