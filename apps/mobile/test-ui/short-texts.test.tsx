// Textes courts, qu'Android 15 coupait en deux dans une case faite à leur mesure (`src/ui/app-text.tsx`). Jest ne coupe
// aucune ligne : ces tests gardent la place donnée à chacun ; la ligne, elle, se voit à l'écran.
import { userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { openApp, takeReadyPhone } from './support/phone';

const ROOMY = { flexGrow: 1, flexShrink: 1 };
/** Le lecteur d’écran lit le bloc entier, par son étiquette. */
const HIDDEN = { includeHiddenElements: true };

beforeEach(() => void takeReadyPhone());

const press = (name: string | RegExp) => userEvent.setup().press(screen.getByRole('button', { name }));

it('dans « Parties », le nom et ce qu’on en dit se partagent toute la ligne', async () => {
  await openApp('/messe');
  await press(/^Parties/);
  const row = within(screen.getByRole('button', { name: /^Introït/ }));
  expect(row.getByText('Introït')).toHaveStyle(ROOMY);
  expect(row.getByText(/propre/)).toHaveStyle({ ...ROOMY, textAlign: 'right' });
});

it('une prière à cocher prend toute la ligne', async () => {
  await openApp('/neuvaine/nouvelle');
  await userEvent
    .setup()
    .press(await screen.findByRole('button', { name: /^In Epiphania Domini/ }, { timeout: 20_000 }));
  await press('Choisir les prières');
  const row = within(screen.getByRole('checkbox', { name: 'Salve Regina' }));
  expect(row.getByText('Salve Regina')).toHaveStyle(ROOMY);
});

it('sous un titre, le nom latin et la nature font une seule phrase', async () => {
  await openApp('/messe');
  expect(screen.getByText(/^Introitus\s+propre$/, HIDDEN)).toHaveStyle({ textAlign: 'center' });
});

it('une référence écrite à côté de « propre » prend le reste de la ligne', async () => {
  await openApp('/messe');
  const references = screen.getAllByText(/^[A-Z][a-z]+ \d+:\d+/, HIDDEN);
  expect(references.length).toBeGreaterThan(0);
  for (const reference of references) expect(reference).toHaveStyle({ ...ROOMY, textAlign: 'right' });
});

it('devant un long titre, « Mémoire : » garde sa largeur : seul le titre va à la ligne', async () => {
  // S. Matthieu, un mercredi des Quatre-Temps.
  await openApp('/messe?date=2022-09-21');
  const [label] = screen.getAllByText(/^Mémoire\s:$/);
  expect(label).not.toHaveStyle({ flexShrink: 1 });
  expect(screen.getByText('Feria Quarta Quattuor Temporum Septembris')).toHaveStyle({ flexShrink: 1 });
});

it('un jeudi, dont le « J » dépasse, la case de la date est plus large que la date', async () => {
  await openApp('/messe?date=2026-12-24');
  const [titlePage] = screen.getAllByText('Jeudi 24 décembre 2026');
  expect(titlePage!.children.join('')).toBe(' Jeudi 24 décembre 2026 ');
  expect(screen.getByRole('button', { name: 'Jeudi 24 décembre 2026, ouvrir le calendrier' })).toBeVisible();
});
