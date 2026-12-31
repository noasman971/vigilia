// Confessions lues sur les sites des paroisses : la fiche, la mise à jour du jour, et le signalement d'une erreur.
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Linking } from 'react-native';
import { PARISH_ADDRESS, type ParishDocument } from '../src/churches/parish-times';
import { changeDiary } from '../src/companion/use-diary';
import { NO_REPORT_ADDRESS } from '../src/report/report-address';
import { goNorth, makeLibrary, PLACE } from '../test/churches/directory-fixtures';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockPhone = { ask: jest.fn<Promise<string | null>, [string]>(), address: '' };
jest.mock('../src/screens/churches/position-permission', () => ({
  readPositionPermission: () => Promise.resolve('refused'),
}));
jest.mock('../src/screens/churches/times-port', () => ({
  askTimes: (address: string) => mockPhone.ask(address),
}));
jest.mock('../src/report/report-address', () => {
  const own = { ...jest.requireActual<object>('../src/report/report-address') };
  return Object.defineProperty(own, 'REPORT_ADDRESS', { get: () => mockPhone.address });
});

const PAGE = 'https://paroisse.example/confessions';
const parish = (
  id: string,
  name: string,
  kilometres: number,
  rules: ParishDocument['e'][number][9][2],
): ParishDocument['e'][number] => [
  ...([id, name, '1 rue Haute', 'Bourg-Inventé', '', 'FR', goNorth(kilometres), PLACE.lon, 0] as const),
  [PAGE, '2026-12-22', rules],
];
const document: ParishDocument = {
  ...{ le: '2026-12-22', z: ['Europe/Paris'] },
  e: [
    parish('ember:lue', 'Paroisse lue', 1, [[127, 1020, 1080, 0]]),
    parish('ember:annoncee', 'Paroisse annoncée', 2, []),
  ],
};
const churches = makeLibrary({ others: { 'churches/paroisses': document } });
deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => churches.readDocument(name),
});

beforeEach(() => {
  takeReadyPhone();
  mockPhone.address = '';
  mockPhone.ask.mockReset();
  mockPhone.ask.mockResolvedValue(null);
});
afterEach(() => jest.restoreAllMocks());

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
const open = async (url: string) => {
  await openApp(url);
  await settle();
};
const press = async (name: string | RegExp, role: 'button' | 'radio' = 'button') => {
  await userEvent.setup().press(screen.getByRole(role, { name }));
  await settle();
};

it('une heure lue : son jour de lecture, et la page de la paroisse', async () => {
  const openLink = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  await open('/eglise/p-0');
  expect(screen.getByText('Prochaines confessions')).toBeOnTheScreen();
  expect(screen.getByText(/^Horaire lu sur le site de la paroisse le 22 décembre 2026\.$/)).toBeOnTheScreen();
  expect(screen.getByText('Mass times from Ember')).toBeOnTheScreen();
  await press('Site internet');
  expect(openLink).toHaveBeenCalledWith(PAGE);
});

it('aucune heure sûre : l’app le dit, et renvoie à la page', async () => {
  await open('/eglise/p-1');
  expect(screen.getByText('Les confessions sont annoncées sur le site de la paroisse.')).toBeOnTheScreen();
  expect(screen.getByText(/l’app n’a pas su en lire les heures avec certitude/)).toBeOnTheScreen();
  expect(screen.getByText('Voir la page de la paroisse')).toBeOnTheScreen();
});

it('les heures du jour remplacent celles du relevé, demandées une fois, sans dire où l’on est', async () => {
  changeDiary((diary) => ({ ...diary, place: PLACE }));
  const times = { 'ember:lue': [PAGE, '2026-12-23', [[127, 1200, 1230, 0]]] };
  mockPhone.ask.mockResolvedValue(JSON.stringify({ version: 1, le: '2026-12-23', e: times }));
  await open('/eglises');
  expect(screen.getAllByText(/^Confession : aujourd’hui de 20/).length).toBeGreaterThan(0);
  expect(screen.queryByText('Paroisse annoncée')).toBeNull();
  expect(mockPhone.ask.mock.calls).toEqual([[PARISH_ADDRESS]]);
  expect(preferences.get('parish-times.v1')).not.toBeNull();
  await open('/eglises');
  expect(mockPhone.ask).toHaveBeenCalledTimes(1);
});

describe('« Signaler une erreur d’horaire »', () => {
  const REPORT = 'Signaler une erreur d’horaire';

  it('sans adresse choisie, le dit et n’ouvre rien', async () => {
    const openLink = jest.spyOn(Linking, 'openURL');
    await open('/eglise/p-0');
    await press(REPORT);
    expect(screen.getByText(NO_REPORT_ADDRESS)).toBeOnTheScreen();
    expect(openLink).not.toHaveBeenCalled();
  });

  it('prépare un courriel avec les bonnes heures, que la personne envoie elle-même', async () => {
    mockPhone.address = 'horaires@vigilia.example';
    const openLink = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    await open('/eglise/p-0');
    await press(REPORT);
    expect(screen.getByRole('button', { name: 'Préparer le courriel' })).toBeDisabled();
    await userEvent.setup().type(screen.getByLabelText('Les bonnes heures'), 'samedi 15 h');
    await press('Préparer le courriel');
    const [link = ''] = openLink.mock.calls[0] ?? [];
    expect(link).toMatch(/^mailto:horaires@vigilia\.example\?/);
    expect(decodeURIComponent(link)).toContain('Numéro : ember:lue');
    expect(decodeURIComponent(link)).toContain('Bonnes heures : samedi 15 h');
  });

  it('« Plus de confession » ne demande pas d’heure', async () => {
    mockPhone.address = 'horaires@vigilia.example';
    await open('/eglise/p-0');
    await press(REPORT);
    await press('Ce qui ne va pas : Plus de confession', 'radio');
    expect(screen.queryByLabelText('Les bonnes heures')).toBeNull();
    expect(screen.getByRole('button', { name: 'Préparer le courriel' })).toBeEnabled();
  });
});

it('un horaire retiré après un signalement : l’app le dit, sans renvoyer à une page qui se trompe', async () => {
  jest.setSystemTime(new Date(2026, 11, 26, 12));
  changeDiary((diary) => ({ ...diary, place: PLACE }));
  const times = { 'ember:lue': ['', '', [], '2026-12-25'] };
  mockPhone.ask.mockResolvedValue(JSON.stringify({ version: 1, le: '2026-12-26', e: times }));
  await open('/eglises');
  await open('/eglise/p-0');
  expect(screen.getByText('Heures de confession à demander sur place.')).toBeOnTheScreen();
  expect(
    screen.getByText(/^Plus d’horaire connu depuis un signalement, le 25 décembre 2026\.$/),
  ).toBeOnTheScreen();
  expect(screen.queryByText('Voir la page de la paroisse')).toBeNull();
});
