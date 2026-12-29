// Rappels de prière : l'Angélus chaque jour, une heure par neuvaine, et le téléphone qui suit, refuse ou oublie. Avec le texte
// de l'Angélus, inventé ; sans lui : without-texts.test.tsx.
import { act, userEvent, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';
import { BLOCKED_REMINDER, DISCREET_TITLE } from '../src/reminders/reminder-words';
import { reloadReminders } from '../src/reminders/use-reminders';
import { createFantasyLibrary } from '../test/screens/bible/fantasy-bibles';
import { COMPANION_DOCUMENTS } from './support/companion-documents';
import {
  listPosted,
  notificationPort,
  phoneAnswers,
  resetReminders,
  touchReminder,
} from './support/companion-ports';
import { deliverLibrary } from './support/library';
import { openApp, preferences, takeReadyPhone } from './support/phone';

deliverLibrary({
  ...createFantasyLibrary({ bibles: ['fillion'] }),
  readDocument: (name) => COMPANION_DOCUMENTS[name] ?? null,
});

/** Il est midi, le mercredi 23 décembre 2026 : midi vient de sonner. */
const NOVENA = { id: 'n1', feast: null, firstDay: '2026-12-22', prayers: [], reminder: null };
const REFUSAL = 'Votre téléphone n’autorise pas les rappels de l’app.';

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));
const press = async (name: string | RegExp) => {
  await userEvent.setup().press(screen.getByRole('button', { name }));
  await settle();
};
const getSwitch = (name: string | RegExp) => screen.getByRole('switch', { name });
const flip = async (name: string | RegExp) => {
  await userEvent.setup().press(getSwitch(name));
  await settle();
};
const choose = async (name: string) => {
  await userEvent.setup().press(screen.getByRole('radio', { name }));
  await settle();
};
/** « 12:00 », « 18:00 » : ce que le téléphone garde pour chaque jour. */
const listDaily = () =>
  listPosted()
    .filter(({ date }) => date === null)
    .map(({ time }) => `${time.hour}:${String(time.minute).padStart(2, '0')}`);
const listNovenaDays = () => listPosted().flatMap(({ date }) => (date === null ? [] : [date]));
/** L'app revient au premier plan : elle relit l'autorisation, et refait ses rappels. */
const returnToApp = (listen: jest.SpyInstance) =>
  act(async () => {
    for (const [, tell] of listen.mock.calls) tell('active');
    await jest.advanceTimersByTimeAsync(100);
  });
const add = async () => {
  await press('Ajouter un rappel de l’Angélus');
  await press('Ajouter');
};
/** Rappels de l'Angélus gardés, à ces heures. */
const keepDaily = (hours: readonly number[], isOn = true) => {
  const reminders = hours.map((hour, rank) => ({
    ...{ id: `reminder-${rank + 1}`, target: { kind: 'angelus' }, time: { hour, minute: 0 }, isOn },
  }));
  preferences.set('reminders.v1', JSON.stringify({ reminders, wording: 'discreet' }));
  reloadReminders();
};
const keepNovenas = (...patches: readonly object[]) =>
  preferences.set('novenas.v1', JSON.stringify(patches.map((patch) => ({ ...NOVENA, ...patch }))));
const EVENING = { hour: 20, minute: 0 };
/** Mercredi 30 décembre 2026, 21 h : le neuvième jour de la neuvaine, son heure passée. */
const LAST_EVENING = new Date(2026, 11, 30, 21);
/** Le téléphone n'écrit plus rien. */
const fillPhone = () => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  jest.spyOn(preferences, 'set').mockImplementation(() => {
    throw new Error('disque plein');
  });
};
const NOT_KEPT = /^Votre téléphone n’a pas pu garder ce choix/;

beforeEach(() => {
  takeReadyPhone();
  resetReminders();
});
afterEach(() => jest.restoreAllMocks());

// En premier : la reprise d'une messe ne se prend qu'une fois par lancement, et ce fichier n'en fait qu'un pour ses écrans.
it('un rappel touché app fermée : sa page passe avant la reprise d’une messe', async () => {
  const mass = { date: '2026-12-23', massNumber: 1, blockId: 'introitus-1', part: 0, savedAt: Date.now() };
  preferences.set('reading-position.v1', JSON.stringify(mass));
  touchReminder('daily:reminder-1', { kind: 'angelus' });
  await openApp('/');
  await settle();
  expect(screen).toHavePathname('/angelus');
});

describe('« Rappels de prière »', () => {
  it('rien n’est demandé au téléphone tant qu’aucun rappel n’est réglé', async () => {
    const ask = jest.spyOn(notificationPort, 'askPermission');
    await openApp('/rappels');
    expect(screen.getByText(/^Aucun rappel\./)).toBeOnTheScreen();
    await press('Ajouter un rappel de l’Angélus');
    await press('Fermer');
    expect(ask).not.toHaveBeenCalled();
    expect(listPosted()).toEqual([]);
    expect(preferences.get('reminders.v1')).toBeNull();
    await add();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(listDaily()).toEqual(['12:00']);
  });

  it('s’ajoute à l’heure choisie, change d’heure, s’éteint, se rallume et se supprime', async () => {
    await openApp('/rappels');
    await press('Ajouter un rappel de l’Angélus');
    await press('Une heure plus tôt');
    await press('Cinq minutes plus tard');
    await press('Ajouter');
    expect(listDaily()).toEqual(['11:05']);
    await add();
    expect(listDaily()).toEqual(['11:05', '12:00']);

    await press(/^11.h.05, Angélus ou Regina cæli/);
    await press('Une heure plus tard');
    await press('Terminé');
    expect(listDaily().sort()).toEqual(['12:00', '12:05']);

    const noon = /^Rappel de 12.h, Angélus/;
    expect(getSwitch(noon)).toBeChecked();
    await flip(noon);
    expect(getSwitch(noon)).not.toBeChecked();
    expect(listDaily()).toEqual(['12:05']);
    await flip(noon);
    expect(listDaily().sort()).toEqual(['12:00', '12:05']);

    await press(/^12.h, Angélus/);
    await press('Supprimer ce rappel');
    expect(screen.queryByRole('switch', { name: noon })).toBeNull();
    expect(listDaily()).toEqual(['12:05']);
  });

  it('montre le prochain, et ce que l’écran verrouillé en dira : discret, ou précis', async () => {
    await openApp('/rappels');
    await add();
    expect(screen.getByText(/^Prochain : Angélus ou Regina cæli, demain, 12.h\.$/)).toBeOnTheScreen();
    await add();
    expect(screen.getByText(/^Prochain : Angélus ou Regina cæli, aujourd’hui, 18.h\.$/)).toBeOnTheScreen();
    expect(screen.getByText(/^Vigilia, aujourd’hui, 18.h$/)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Sur l’écran verrouillé : Discret' })).toBeChecked();
    expect(screen.getByText(DISCREET_TITLE)).toBeOnTheScreen();
    expect(new Set(listPosted().map(({ title }) => title))).toEqual(new Set([DISCREET_TITLE]));
    await choose('Sur l’écran verrouillé : Précis');
    expect(screen.queryByText(DISCREET_TITLE)).toBeNull();
    expect(new Set(listPosted().map(({ title }) => title))).toEqual(new Set(['Angélus ou Regina cæli']));
  });

  it('refusé par le téléphone : l’app le dit, mène à ses réglages, et n’annonce aucun prochain rappel', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    phoneAnswers.isAllowed = false;
    await openApp('/rappels');
    await add();
    expect(screen.getByText(REFUSAL)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ouvrir les réglages du téléphone' })).toBeOnTheScreen();
    expect(screen.queryByText(/^Prochain/)).toBeNull();
    expect(listPosted()).toEqual([]);
    // Autorisé depuis, dans les réglages du téléphone : le rappel part au retour.
    phoneAnswers.isAllowed = true;
    await returnToApp(listen);
    expect(screen.queryByText(REFUSAL)).toBeNull();
    expect(listDaily()).toEqual(['12:00']);
  });

  it('le téléphone ne peut pas garder le choix : l’écran le dit, et rien ne sonne', async () => {
    await openApp('/rappels');
    fillPhone();
    await add();
    expect(screen.getByText(NOT_KEPT)).toBeOnTheScreen();
    expect(listPosted()).toEqual([]);
  });

  it('une heure changée que le téléphone ne garde pas : la feuille le dit elle-même, et l’heure ne bouge pas', async () => {
    keepDaily([12]);
    await openApp('/rappels');
    await press(/^12.h, Angélus/);
    fillPhone();
    await press('Une heure plus tard');
    const sheet = within(screen.getByTestId('bottom-sheet'));
    expect(sheet.getByText(NOT_KEPT)).toBeOnTheScreen();
    expect(sheet.getByLabelText(/^Heure : 12/)).toBeOnTheScreen();
    expect(listDaily()).toEqual(['12:00']);
  });

  it('un rappel éteint : aucun n’est à venir, et l’écran ne dit pas qu’il n’y en a pas', async () => {
    keepDaily([12], false);
    await openApp('/rappels');
    expect(screen.getByText('Aucun rappel à venir.')).toBeOnTheScreen();
    expect(screen.queryByText(/Ajoutez-en un/)).toBeNull();
  });

  it('six heures, midi et six heures du soir déjà pris : une autre heure se propose', async () => {
    keepDaily([6, 12, 18]);
    await openApp('/rappels');
    await add();
    expect(listDaily()).toHaveLength(4);
  });

  it('l’heure choisie a déjà son rappel : la feuille le dit', async () => {
    keepDaily([12]);
    await openApp('/rappels');
    await press('Ajouter un rappel de l’Angélus');
    expect(screen.queryByText('Un rappel sonne déjà à cette heure.')).toBeNull();
    for (let hour = 18; hour > 12; hour -= 1) await press('Une heure plus tôt');
    expect(screen.getByText('Un rappel sonne déjà à cette heure.')).toBeOnTheScreen();
  });

  it('vingt-quatre rappels : le bouton s’efface, et l’écran dit quoi faire', async () => {
    keepDaily(
      Array.from({ length: 24 }, (_, hour) => hour),
      false,
    );
    await openApp('/rappels');
    expect(screen.getAllByRole('switch')).toHaveLength(24);
    expect(screen.getByText(/^Vingt-quatre rappels sont gardés/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Ajouter un rappel de l’Angélus' })).toBeNull();
  });
});

describe('d’où l’on y vient', () => {
  it('Moi et Réglages : la ligne dit le prochain, ou qu’il est bloqué', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    await openApp('/moi');
    await press(/^Rappels de prière.*Choisir une heure/s);
    expect(screen).toHavePathname('/rappels');
    await add();
    await act(async () => router.navigate('/reglages'));
    expect(screen.getByText(/^Prochain : demain, 12.h$/)).toBeOnTheScreen();
    phoneAnswers.isAllowed = false;
    await returnToApp(listen);
    expect(screen.queryByText(/^Prochain/)).toBeNull();
    await press(new RegExp(`^Rappels de prière.*${BLOCKED_REMINDER}`, 's'));
    expect(screen).toHavePathname('/rappels');
    await act(async () => router.dismissTo('/moi'));
    await press(new RegExp(`^Rappels de prière.*${BLOCKED_REMINDER}`, 's'));
    expect(screen).toHavePathname('/rappels');
  });

  it('la page de l’Angélus : une cloche', async () => {
    await openApp('/angelus');
    await press('Rappels de prière');
    expect(screen).toHavePathname('/rappels');
  });
});

describe('une heure par neuvaine', () => {
  it('sur sa page : un rappel par jour, jusqu’au neuvième, à l’heure choisie ; éteint, plus aucun', async () => {
    const ask = jest.spyOn(notificationPort, 'askPermission');
    keepNovenas({});
    await openApp('/neuvaine/n1');
    expect(ask).not.toHaveBeenCalled();
    await flip(/^Rappel de chaque jour/);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(listNovenaDays()).toEqual(
      [
        '2026-12-23',
        '2026-12-24',
        '2026-12-25',
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
        '2026-12-29',
      ].concat('2026-12-30'),
    );
    await press('Une heure plus tôt');
    await press('Terminé');
    expect(new Set(listPosted().map(({ time }) => time.hour))).toEqual(new Set([19]));
    expect(screen.getByText('Un rappel par jour, jusqu’au mercredi 30 décembre.')).toBeOnTheScreen();
    await flip(/^Rappel de chaque jour/);
    expect(listPosted()).toEqual([]);
  });

  it('changer de jour déplace ses rappels ; l’arrêter les ôte du téléphone', async () => {
    keepNovenas({ reminder: EVENING });
    await openApp('/neuvaine/n1');
    await settle();
    expect(listNovenaDays().at(-1)).toBe('2026-12-30');
    await press('Changer de jour ou de prières');
    await press('Un jour avant');
    expect(listNovenaDays().at(-1)).toBe('2026-12-31');
    await press('Arrêter cette neuvaine');
    await press('Oui, l’arrêter');
    expect(listPosted()).toEqual([]);
  });

  it('dans la liste des rappels, sa ligne dit son heure et mène à sa page', async () => {
    keepNovenas({ reminder: EVENING });
    await openApp('/rappels');
    await settle();
    expect(screen.getByText(/^Prochain : Neuvaine, aujourd’hui, 20.h\.$/)).toBeOnTheScreen();
    await press(/^Sans fête.*Chaque jour à 20.h/s);
    expect(screen).toHavePathname('/neuvaine/n1');
  });

  it('refusé par le téléphone : sa page le dit aussi', async () => {
    phoneAnswers.isAllowed = false;
    keepNovenas({});
    await openApp('/neuvaine/n1');
    await flip(/^Rappel de chaque jour/);
    await press('Terminé');
    expect(screen.getByText(REFUSAL)).toBeOnTheScreen();
  });

  it('ouvrir l’heure puis fermer ne demande et ne garde rien ; « Ajouter » allume, à l’heure choisie', async () => {
    const ask = jest.spyOn(notificationPort, 'askPermission');
    keepNovenas({});
    await openApp('/neuvaine/n1');
    await press(/Choisir une heure/);
    await press('Fermer');
    expect(ask).not.toHaveBeenCalled();
    expect(listPosted()).toEqual([]);
    expect(getSwitch(/^Rappel de chaque jour/)).not.toBeChecked();
    await press(/Choisir une heure/);
    await press('Une heure plus tard');
    expect(listPosted()).toEqual([]);
    await press('Ajouter');
    expect(ask).toHaveBeenCalledTimes(1);
    expect(new Set(listPosted().map(({ time }) => time.hour))).toEqual(new Set([21]));
  });

  it('chaque neuvaine a la sienne, et l’une s’éteint sans l’autre', async () => {
    keepNovenas({ reminder: EVENING }, { id: 'n2', reminder: { hour: 7, minute: 0 } });
    await openApp('/neuvaine/n2');
    await settle();
    const listIds = () => new Set(listPosted().map(({ id }) => id.split(':')[1]));
    expect(listIds()).toEqual(new Set(['n1', 'n2']));
    expect(screen.getByRole('button', { name: /^7.h, Un rappel par jour/ })).toBeOnTheScreen();
    await flip(/^Rappel de chaque jour/);
    expect(listIds()).toEqual(new Set(['n1']));
  });

  it('neuvième jour, heure passée : sa page dit que plus rien n’est à venir, et ne demande rien', async () => {
    jest.setSystemTime(LAST_EVENING);
    const ask = jest.spyOn(notificationPort, 'askPermission');
    keepNovenas({});
    await openApp('/neuvaine/n1');
    await flip(/^Rappel de chaque jour/);
    await press('Terminé');
    expect(screen.getByText('Plus aucun rappel à venir : c’est le neuvième jour.')).toBeOnTheScreen();
    expect(screen.queryByText(/^Un rappel par jour/)).toBeNull();
    expect(ask).not.toHaveBeenCalled();
    expect(listPosted()).toEqual([]);
  });

  it('neuvième jour, une heure encore à venir : l’autorisation se demande alors, et il sonne ce soir', async () => {
    jest.setSystemTime(LAST_EVENING);
    const ask = jest.spyOn(notificationPort, 'askPermission');
    keepNovenas({});
    await openApp('/neuvaine/n1');
    await flip(/^Rappel de chaque jour/);
    await press('Une heure plus tard');
    expect(ask).not.toHaveBeenCalled();
    await press('Une heure plus tard');
    await press('Une heure plus tard');
    expect(ask).toHaveBeenCalledTimes(1);
    expect(listPosted().map(({ date, time }) => [date, time.hour])).toEqual([['2026-12-30', 23]]);
  });

  it('la même neuvaine dans la liste : aucun rappel à venir, sans dire qu’il n’y en a pas', async () => {
    jest.setSystemTime(LAST_EVENING);
    keepNovenas({ reminder: EVENING });
    await openApp('/rappels');
    expect(screen.getByText('Aucun rappel à venir.')).toBeOnTheScreen();
    expect(screen.queryByText(/Ajoutez-en un/)).toBeNull();
  });
});

it('au lancement, rien ne se demande, même avec un rappel allumé que le téléphone n’autorise pas', async () => {
  phoneAnswers.isAllowed = false;
  const ask = jest.spyOn(notificationPort, 'askPermission');
  keepDaily([12]);
  keepNovenas({ reminder: EVENING });
  await openApp('/');
  await settle();
  expect(ask).not.toHaveBeenCalled();
  expect(listPosted()).toEqual([]);
});

describe('un rappel touché', () => {
  it('app ouverte : la page de sa prière, ou celle du jour de sa neuvaine', async () => {
    keepNovenas({ reminder: EVENING });
    await openApp('/rappels');
    await add();
    await act(async () => touchReminder('daily:reminder-1'));
    expect(screen).toHavePathname('/angelus');
    await act(async () => touchReminder('novena:n1:2026-12-23'));
    expect(screen).toHavePathname('/neuvaine/n1');
    expect(screen.getByRole('header', { name: 'Deuxième jour' })).toBeOnTheScreen();
  });
});
