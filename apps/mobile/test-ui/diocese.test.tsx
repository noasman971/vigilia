// L'évêque au canon : le diocèse trouvé par la position, ou choisi dans la liste. Diocèses et personnes inventés.
import type { DioceseBishops, DioceseLimits, StoredBishop } from '@vigilia/content-schema';
import { act, userEvent } from '@testing-library/react-native';
import { screen } from 'expo-router/testing-library';
import { Alert, AppState } from 'react-native';
import type { PositionAnswer } from '../src/device/position-port';
import { POSITION_WORDS } from '../src/dioceses/explain-position';
import { forgetDioceseSearch } from '../src/dioceses/use-followed-diocese';
import { DEFAULT_SETTINGS } from '../src/preferences/settings';
import { loadSettings, SETTINGS_KEY } from '../src/preferences/stored-settings';
import { writeStoredJson } from '../src/preferences/stored-json';
import type { PositionPermission } from '../src/screens/churches/position-permission';
import { say } from '../src/ui/brief-notice';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { phoneAnswers } from './support/companion-ports';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

const mockPhone = { permission: 'unasked' as PositionPermission };
jest.mock('../src/screens/churches/position-permission', () => ({
  readPositionPermission: () => Promise.resolve(mockPhone.permission),
}));

const LATIN = { accusative: 'Nomen', ablative: 'Nomine' };
const bishop = (name: string, french: string, latin: StoredBishop['latin']): StoredBishop => ({
  ...{ name, french, latin },
});
const LIMITS: DioceseLimits = {
  date: '2026-12-29',
  dioceses: [
    { id: 'ouest', lines: [0] },
    { id: 'est', lines: [1] },
  ],
  lines: [
    [480_000, 0, 10_000, 0, 0, 10_000, -10_000, 0, 0, -10_000],
    [480_000, 10_000, 10_000, 0, 0, 10_000, -10_000, 0, 0, -10_000],
  ],
};
const BISHOPS: DioceseBishops = {
  date: '2026-12-29',
  dioceses: [
    { id: 'ouest', name: 'Diocèse de l’Ouest', bishop: bishop('Prénom Un', 'Prénom', LATIN) },
    { id: 'est', name: 'Diocèse d’Orient', bishop: bishop('Autre Deux', 'Autre', null) },
    { id: 'vide', name: 'Diocèse de Vide', bishop: null },
  ],
};
deliverLibrary(
  createFantasyLibrary({
    bibles: ['fillion'],
    documents: { 'dioceses/limits': LIMITS, 'dioceses/bishops': BISHOPS },
  }),
);

const answerPosition = jest.fn<Promise<PositionAnswer>, []>();
const IN_THE_WEST = { status: 'found', lat: 48.5, lon: 0.5 } as const;
const OUTSIDE = { status: 'found', lat: 10, lon: 10 } as const;
/** La raison donnée avant la question du téléphone, et la réponse de la personne. */
const explain = jest.spyOn(Alert, 'alert');
const answerWhy = (word: string) =>
  explain.mockImplementation((_title, _why, buttons) =>
    buttons?.find(({ text }) => text === word)?.onPress?.(),
  );
beforeEach(() => {
  takeReadyPhone();
  say('');
  forgetDioceseSearch();
  mockPhone.permission = 'unasked';
  answerPosition.mockReset();
  answerPosition.mockResolvedValue(IN_THE_WEST);
  answerWhy(POSITION_WORDS.accept);
  phoneAnswers.position = answerPosition;
});

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
const open = async (url: string) => {
  await openApp(url);
  await settle();
};
const press = async (name: string | RegExp) => {
  await userEvent.setup().press(screen.getByRole('button', { name }));
  await settle();
};
/** L'app passe derrière une autre, puis revient. */
const comeBack = async () => {
  const listeners = jest.mocked(AppState.addEventListener).mock.calls;
  await act(async () => {
    for (const [event, listener] of listeners) if (event === 'change') listener('active');
    await jest.advanceTimersByTimeAsync(100);
  });
};
const readKept = () => {
  const { dioceseId, followsPosition } = loadSettings(preferences);
  return { dioceseId, followsPosition };
};
const keep = (changes: Partial<typeof DEFAULT_SETTINGS>) =>
  writeStoredJson(preferences, SETTINGS_KEY, { ...DEFAULT_SETTINGS, ...changes });

describe('à l’ouverture d’une messe', () => {
  it('trouve le diocèse, n’en garde que le nom, et le canon nomme son évêque', async () => {
    await open('/messe');
    expect(readKept()).toEqual({ dioceseId: 'ouest', followsPosition: true });
    expect(preferences.get(SETTINGS_KEY)).not.toContain('48.5');
    await open('/reglages');
    expect(
      screen.getByRole('button', { name: /^Diocèse.*Diocèse de l’Ouest\. Mgr Prénom Un/ }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Noms au canon\. Pape : Leone, évêque : Nomine/ }),
    ).toBeOnTheScreen();
  });

  it('dit pourquoi avant la question du téléphone, une seule fois', async () => {
    await open('/messe');
    expect(explain).toHaveBeenCalledTimes(1);
    expect(explain.mock.calls[0]?.[1]).toBe(POSITION_WORDS.why);
    mockPhone.permission = 'granted';
    forgetDioceseSearch();
    await open('/messe');
    expect(explain).toHaveBeenCalledTimes(1);
    expect(answerPosition).toHaveBeenCalledTimes(2);
  });

  it('« Non merci » : le téléphone ne demande rien, et l’app ne cherche plus d’elle-même', async () => {
    answerWhy(POSITION_WORDS.decline);
    await open('/messe');
    expect(answerPosition).not.toHaveBeenCalled();
    expect(readKept()).toEqual({ dioceseId: null, followsPosition: false });
    expect(screen.getByText(POSITION_WORDS.declined)).toBeOnTheScreen();
  });

  it('ne redemande rien après un refus', async () => {
    mockPhone.permission = 'refused';
    await open('/messe');
    expect(answerPosition).not.toHaveBeenCalled();
  });

  it.each([
    ['un diocèse choisi', { dioceseId: 'est', followsPosition: false }],
    ['un évêque saisi', { dioceseId: 'est', bishopName: LATIN }],
  ])('%s : la position ne se lit pas', async (_, changes) => {
    keep(changes);
    await open('/messe');
    expect(answerPosition).not.toHaveBeenCalled();
    expect(readKept().dioceseId).toBe('est');
  });

  it('hors des diocèses connus, l’évêque d’hier ne reste pas ; sans réponse du téléphone, il reste', async () => {
    keep({ dioceseId: 'ouest' });
    answerPosition.mockResolvedValue({ status: 'unavailable' });
    await open('/messe');
    expect(readKept().dioceseId).toBe('ouest');
    // Rien n'a été lu : la recherche repart au retour, sans attendre une demi-heure.
    answerPosition.mockResolvedValue(OUTSIDE);
    await comeBack();
    expect(readKept().dioceseId).toBeNull();
    // Cette fois la position a été lue : elle sert une demi-heure.
    answerPosition.mockResolvedValue(IN_THE_WEST);
    await comeBack();
    expect(readKept().dioceseId).toBeNull();
  });

  it('cherche de nouveau après « Effacer mes données »', async () => {
    await open('/messe');
    await open('/reglages');
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(readKept().dioceseId).toBeNull();
    await open('/messe');
    expect(readKept().dioceseId).toBe('ouest');
  });

  it('aucun autre écran ne lit la position', async () => {
    await open('/reglages');
    await open('/');
    expect(answerPosition).not.toHaveBeenCalled();
  });
});

describe('« Diocèse »', () => {
  it('se choisit dans la liste, cherché par le nom de l’évêque ; la position ne change plus rien', async () => {
    await open('/diocese');
    await userEvent.setup().type(screen.getByLabelText('Chercher un diocèse ou un évêque'), 'deux');
    expect(screen.queryByRole('button', { name: /Ouest/ })).toBeNull();
    await press(/^Diocèse d’Orient\. Mgr Autre Deux/);
    expect(readKept()).toEqual({ dioceseId: 'est', followsPosition: false });
  });

  it('un nom que personne ne porte le dit', async () => {
    await open('/diocese');
    await userEvent.setup().type(screen.getByLabelText('Chercher un diocèse ou un évêque'), 'zzz');
    expect(screen.getByText('Aucun diocèse de ce nom.')).toBeOnTheScreen();
  });

  it('revient à la position, ou dit pourquoi non', async () => {
    keep({ dioceseId: 'est', followsPosition: false });
    answerPosition.mockResolvedValueOnce({ status: 'refused' });
    await open('/diocese');
    await press(/^Selon ma position/);
    expect(screen.getByText(/La position n’est pas permise ici/)).toBeOnTheScreen();
    expect(readKept()).toEqual({ dioceseId: 'est', followsPosition: false });
    await press(/^Selon ma position/);
    expect(readKept()).toEqual({ dioceseId: 'ouest', followsPosition: true });
  });

  it('un choix fait pendant la recherche l’emporte sur la réponse tardive', async () => {
    let answerLate: (answer: PositionAnswer) => void = () => undefined;
    answerPosition.mockReturnValue(new Promise((resolve) => (answerLate = resolve)));
    await open('/diocese');
    await press(/^Selon ma position/);
    expect(screen.getByText('Recherche de votre position…')).toBeOnTheScreen();
    await press(/^Diocèse d’Orient\. Mgr Autre Deux/);
    expect(screen.queryByText('Recherche de votre position…')).toBeNull();
    await act(async () => answerLate(IN_THE_WEST));
    await settle();
    expect(readKept()).toEqual({ dioceseId: 'est', followsPosition: false });
  });

  it.each([
    ['trouvé par la position : ôté', true, null],
    ['choisi dans la liste : gardé', false, 'ouest'],
  ])('hors des diocèses connus, le diocèse %s', async (_, followsPosition, dioceseId) => {
    keep({ dioceseId: 'ouest', followsPosition });
    answerPosition.mockResolvedValue(OUTSIDE);
    await open('/diocese');
    await press(/^Selon ma position/);
    expect(screen.getByText('Vous n’êtes dans aucun diocèse que l’app connaît.')).toBeOnTheScreen();
    expect(readKept()).toEqual({ dioceseId, followsPosition });
  });

  it('un siège vacant le dit ; un nom latin pas encore relu aussi', async () => {
    keep({ dioceseId: 'est', followsPosition: false });
    await open('/reglages');
    await press(/^Noms au canon\. Pape : Leone, évêque : N\. en latin, Autre en français/);
    expect(screen.getByText('Au canon : « Autre » en français. Le latin garde « N. ».')).toBeOnTheScreen();
    await open('/diocese');
    expect(screen.getByRole('button', { name: 'Diocèse de Vide. Pas d’évêque à nommer' })).toBeOnTheScreen();
  });
});
