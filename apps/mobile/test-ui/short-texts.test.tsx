// Textes courts, qu'Android 15 coupait en deux dans une case faite à leur mesure (`src/ui/app-text.tsx`). Jest ne coupe
// aucune ligne : ces tests gardent la place donnée à chacun ; la ligne, elle, se voit à l'écran.
import { cleanup, userEvent, within } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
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
  // Sur la page de titre, il passe dessous, au milieu : « Mémoire : » ne reste pas seul au bord de l'écran.
  expect(label!.parent).toHaveStyle({ flexWrap: 'wrap', justifyContent: 'center' });
});

it('le lieu lu prend toute la place que les flèches lui laissent', async () => {
  await openApp('/messe');
  const place = within(screen.getByRole('button', { name: /^Parties/ })).getByText('Parties');
  expect(place.parent).toHaveStyle(ROOMY);
});

it('un lien garde son trait : celui de sa case, et non du texte, qu’Android perdait en le repeignant', async () => {
  await openApp('/office?date=2026-04-03&heure=complies');
  const words = screen.getByText(/^Complies d’aujourd’hui, /);
  expect(words).not.toHaveStyle({ textDecorationLine: 'underline' });
  expect(StyleSheet.flatten(words.parent!.props.style).borderBottomWidth).toBeGreaterThan(0);
});

it('un jeudi, dont le « J » dépasse, la case de la date est plus large que la date', async () => {
  await openApp('/messe?date=2026-12-24');
  const [titlePage] = screen.getAllByText('Jeudi 24 décembre 2026');
  expect(titlePage!.children.join('')).toBe(' Jeudi 24 décembre 2026 ');
  expect(screen.getByRole('button', { name: 'Jeudi 24 décembre 2026, ouvrir le calendrier' })).toBeVisible();
});

it('le premier du mois s’écrit en chiffres alignés : en chiffres elzéviriens, « 1ᵉʳ » se lisait « Iᵉʳ »', async () => {
  await openApp('/messe?date=2027-01-01');
  const readFigures = (date: string) =>
    StyleSheet.flatten(screen.getAllByText(date)[0]!.props.style).fontVariant;
  expect(readFigures('Vendredi 1ᵉʳ janvier 2027')).toEqual(['lining-nums']);
  await cleanup();
  await openApp('/messe?date=2027-01-02');
  expect(readFigures('Samedi 2 janvier 2027')).toEqual(['oldstyle-nums']);
});
