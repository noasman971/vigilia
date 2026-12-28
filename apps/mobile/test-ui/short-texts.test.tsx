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

it('sous un titre, le nom latin et la nature font une seule phrase, sur toute la largeur', async () => {
  await openApp('/messe');
  const words = screen.getByText('Introitus, propre', HIDDEN);
  // Ni dans une rangée, ni dans une case à sa mesure : la colonne lui laisse sa largeur.
  expect(words).not.toHaveStyle({ alignSelf: 'flex-start' });
  expect(words.parent).not.toHaveStyle({ flexDirection: 'row' });
  expect(words.parent).not.toHaveStyle({ alignItems: 'flex-start' });
});

it('une référence écrite à côté de « propre » peut aller à la ligne, à gauche', async () => {
  await openApp('/messe');
  const references = screen.getAllByText(/^[A-Z][a-z]+ \d+:\d+/, HIDDEN);
  expect(references.length).toBeGreaterThan(0);
  for (const reference of references) expect(reference).not.toHaveStyle({ textAlign: 'right' });
});

it('devant un long titre, « Mémoire : » garde sa largeur : seul le titre va à la ligne', async () => {
  // S. Matthieu, un mercredi des Quatre-Temps : la carte de l'accueil dit la mémoire.
  jest.setSystemTime(new Date(2022, 8, 21, 12));
  await openApp('/');
  const [label] = screen.getAllByText(/^Mémoire\s:$/);
  expect(label).not.toHaveStyle({ flexShrink: 1 });
  expect(screen.getByText('Feria Quarta Quattuor Temporum Septembris')).toHaveStyle(ROOMY);
  // Aligné à gauche, le titre garde sa colonne à côté de « Mémoire : », et n'y passe pas dessous.
  expect(label!.parent).toHaveStyle({ flexDirection: 'row' });
  expect(label!.parent).not.toHaveStyle({ flexWrap: 'wrap' });
});

it('le lieu lu prend toute la place que les flèches lui laissent', async () => {
  await openApp('/messe');
  const place = screen.getByRole('button', { name: /^Parties/ });
  expect(place).toHaveStyle(ROOMY);
  // Le passage lu, et celui qui suit s'il tient, font une seule ligne.
  const names = within(place)
    .getAllByText(/./)
    .flatMap(({ props, parent }) => [props['numberOfLines'], parent?.props['numberOfLines']]);
  expect(names).toContain(1);
});

it('un lien garde son trait : celui de sa case, et non du texte, qu’Android perdait en le repeignant', async () => {
  await openApp('/office?date=2026-04-03&heure=complies');
  const words = screen.getByText(/^Complies d’aujourd’hui, /);
  expect(words).not.toHaveStyle({ textDecorationLine: 'underline' });
  expect(StyleSheet.flatten(words.parent!.props.style).borderBottomWidth).toBeGreaterThan(0);
});

it('un jeudi, dont le « J » dépasse, la case de la date est plus large que la date', async () => {
  await openApp('/office?date=2026-12-24&heure=complies');
  expect(screen.getByText(/^Jeudi\s24 décembre$/).children.join('')).toBe('Jeudi\n24 décembre ');
  expect(screen.getByRole('button', { name: 'Jeudi 24 décembre 2026, ouvrir le calendrier' })).toBeVisible();
});

it('le premier du mois s’écrit en chiffres alignés : en chiffres elzéviriens, « 1ᵉʳ » se lisait « Iᵉʳ »', async () => {
  const readFigures = (date: RegExp) =>
    StyleSheet.flatten(screen.getAllByText(date)[0]!.props.style).fontVariant;
  await openApp('/messe?date=2027-01-01');
  expect(readFigures(/^Vendredi 1ᵉʳ janvier 2027$/)).toEqual(['lining-nums']);
  await cleanup();
  await openApp('/office?date=2027-01-01&heure=complies');
  expect(readFigures(/^Vendredi\s1ᵉʳ janvier 2027$/)).toEqual(['lining-nums']);
  await cleanup();
  // Ailleurs dans une phrase, les chiffres elzéviriens restent : c'est bien « 1ᵉʳ » qui les change.
  await openApp('/office?date=2027-01-02&heure=complies');
  expect(readFigures(/^Samedi\s2 janvier 2027$/)).toEqual(['oldstyle-nums']);
});
