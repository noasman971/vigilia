// L'app publique : des explications de la messe, sans son français, ni gestes, ni consignes. Le texte est celui du dépôt.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { createWholeLibrary } from '../test/companion/whole-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const FILE = join(__dirname, '../../../content/bibliotheque/messe-gueranger/messe.json');
const { documents } = JSON.parse(readFileSync(FILE, 'utf8')) as { documents: Record<string, unknown> };
deliverLibrary({ ...createWholeLibrary(), readDocument: (name) => documents[name] ?? null });
beforeEach(() => void takeReadyPhone());

const press = (role: 'button' | 'switch', name: string | RegExp) =>
  userEvent.setup().press(screen.getByRole(role, { name }));
/** Le lecteur d'écran lit le bloc entier : les textes dessinés lui sont cachés. */
const DRAWN = { includeHiddenElements: true };
const FIRST = /Enfin, le moment du Sacrifice est arrivé/;

it('la messe a ses explications et ses gravures ; un seul interrupteur les cache', async () => {
  await openApp('/messe');
  expect(screen.getAllByText(FIRST, DRAWN).length).toBeGreaterThan(0);
  const countPictures = () => screen.root!.queryAll(({ type }) => type === 'Image').length;
  expect(countPictures()).toBeGreaterThan(5);
  await press('button', 'Réglages de lecture');
  // La feuille a la sienne.
  const pictures = countPictures();
  for (const name of ['Gestes et attitudes', 'Consignes du servant']) {
    expect(screen.queryByRole('switch', { name })).toBeNull();
  }
  expect(screen.queryByRole('radio', { name: /^Langue/ })).toBeNull();
  await press('switch', 'Notes explicatives');
  expect(screen.queryAllByText(FIRST, DRAWN)).toHaveLength(0);
  expect(countPictures()).toBe(pictures);
});
