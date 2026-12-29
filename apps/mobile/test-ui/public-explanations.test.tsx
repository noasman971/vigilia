// L'app publique : le français de la messe et ses explications, sans gestes ni consignes. Les textes sont ceux du dépôt.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { createWholeLibrary } from '../test/companion/whole-library';
import { deliverLibrary } from './support/library';
import { openApp, takeReadyPhone } from './support/phone';

const TEXTS = join(__dirname, '../../../content/bibliotheque');
const readJson = (path: string) => JSON.parse(readFileSync(join(TEXTS, path), 'utf8')) as unknown;
const { documents } = readJson('messe-gueranger/messe.json') as { documents: Record<string, unknown> };
/** Le français des trois vieux livres, comme la construction le réunit. */
const french: object = Object.assign(
  {},
  ...['messe-paroissien-1905', 'messe-paroissien-1913', 'messe-caloen-1882'].flatMap((id) =>
    readdirSync(join(TEXTS, id))
      .filter((name) => name.endsWith('.json'))
      .map((name) => (readJson(`${id}/${name}`) as { parts: Record<string, object> }).parts['mass/french']),
  ),
);
deliverLibrary({
  ...createWholeLibrary(),
  readDocument: (name) => (name === 'mass/french' ? french : (documents[name] ?? null)),
});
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
  await press('switch', 'Notes explicatives');
  expect(screen.queryAllByText(FIRST, DRAWN)).toHaveLength(0);
  expect(countPictures()).toBe(pictures);
});

it('la messe a son français, et la langue se choisit', async () => {
  await openApp('/messe');
  const FRENCH = /Le Seigneur soit avec vous/;
  expect(screen.getAllByText(FRENCH, DRAWN).length).toBeGreaterThan(0);
  await press('button', 'Réglages de lecture');
  await userEvent.setup().press(screen.getByRole('radio', { name: /Latin seul|^Langue.*Latin$/ }));
  expect(screen.queryAllByText(FRENCH, DRAWN)).toHaveLength(0);
});
