// « Mes données » : créer une sauvegarde, la restaurer, tout effacer. Le résultat se dit, et rien ne se promet.
import { act, userEvent } from '@testing-library/react-native';
import { Directory, Paths } from 'expo-file-system';
import { screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';
import { formatBackup, readBackup, type BackupContent } from '../src/backup/backup-file';
import type { Novena } from '../src/devotions/novena';
import { readNovenas } from '../src/devotions/stored-novenas';
import { DEFAULT_SETTINGS } from '../src/preferences/settings';
import { loadSettings, SETTINGS_KEY } from '../src/preferences/stored-settings';
import { PERSONAL_KEY } from '../src/personal/personal';
import { reloadPersonal } from '../src/personal/use-personal';
import { DIARY_CONTENT } from '../src/companion/diary-secrets';
import { DIARY_KEY } from '../src/companion/diary';
import { reloadDiary } from '../src/companion/use-diary';
import { BLOCKED_REMINDER } from '../src/reminders/reminder-words';
import { DEFAULT_REMINDER_SETTINGS } from '../src/reminders/reminders';
import { loadReminders } from '../src/reminders/stored-reminders';
import { reloadReminders } from '../src/reminders/use-reminders';
import { BIBLE_NOTES_KEY } from '../src/screens/bible/bible-notes';
import { FORMER_NOTES_KEY } from '../src/screens/bible/former-notes';
import { PSALMS } from '../src/screens/bible/shelf';
import { reloadBibleNotes } from '../src/screens/bible/use-bible-notes';
import { COLORS } from '../src/theme/tokens';
import { CONFESSION, CONTENT } from '../test/backup/backup-content';
import { listPosted, notificationPort, phoneAnswers, resetReminders } from './support/companion-ports';
import { backupPort, openApp, preferences, takeReadyPhone } from './support/phone';
import { diaryVault } from './support/fake-diary-vault';

const NOVENA: Novena = { id: 'n1', feast: null, firstDay: '2026-12-20', prayers: ['ave'], reminder: null };
const BACKUP: BackupContent<Novena> = {
  settings: { ...DEFAULT_SETTINGS, theme: 'dark', popeName: { accusative: 'Pium', ablative: 'Pio' } },
  reminders: DEFAULT_REMINDER_SETTINGS,
  novenas: [NOVENA],
  // Prénom « Anne », deux favoris, deux intentions, trois marques.
  personal: CONTENT.personal,
  bibleNotes: CONTENT.bibleNotes,
  // Lectio, commentaire, rappel de confession et lieu.
  diary: CONTENT.diary,
  confession: null,
};
/** Enregistrements d'un téléphone qui a tout ce que `BACKUP` porte. */
const KEPT = {
  [SETTINGS_KEY]: JSON.stringify(BACKUP.settings),
  'novenas.v1': JSON.stringify([NOVENA]),
  [PERSONAL_KEY]: JSON.stringify(BACKUP.personal),
  [BIBLE_NOTES_KEY]: JSON.stringify(BACKUP.bibleNotes),
  [DIARY_KEY]: JSON.stringify(BACKUP.diary),
};
const REMINDER = {
  id: 'reminder-1',
  target: { kind: 'rosary' },
  time: { hour: 20, minute: 30 },
  isOn: true,
} as const;
const PLACES = {
  'rosary-place.v1': JSON.stringify({ form: 'simple', series: 'joyful', step: 4, savedAt: 0 }),
  'reading-position.v1': JSON.stringify({ date: '2026-12-23' }),
};

const press = (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
const keep = (values: Readonly<Record<string, string>>) =>
  Object.entries(values).forEach(([key, value]) => preferences.set(key, value));
const readAll = () =>
  Object.fromEntries(
    [...Object.keys(KEPT), 'reminders.v1', ...Object.keys(PLACES)].map((key) => [key, preferences.get(key)]),
  );
/** Garde des valeurs, et les fait relire : l'app tient « Moi » et les marques en mémoire. */
const keepLive = (values: Readonly<Record<string, string>>) => {
  keep(values);
  reloadPersonal();
  reloadBibleNotes();
};
const getProfile = () => screen.getByRole('button', { name: /^Mon profil/ });
const getNames = () => screen.getByRole('button', { name: /^Noms au canon/ });
const silenceWarnings = () => jest.spyOn(console, 'warn').mockImplementation(() => undefined);

beforeEach(() => {
  takeReadyPhone();
  resetReminders();
});
afterEach(() => jest.restoreAllMocks());

describe('« Créer une sauvegarde »', () => {
  const SEND = 'Envoyer la sauvegarde à une autre app';
  const isWhole = (file: { readonly text: string } | null) =>
    expect(readBackup(file?.text ?? '', readNovenas)).toMatchObject({ kind: 'ready', content: BACKUP });
  const openWithData = async () => {
    keepLive(KEPT);
    await openApp('/reglages');
  };

  it('Android : dit d’abord que le fichier n’est pas protégé, puis l’écrit dans le dossier choisi, et le dit', async () => {
    await openWithData();
    expect(
      screen.getByText(
        /vos intentions, .*vos versets, leurs notes, votre lectio divina.*n’est pas protégé par un mot de passe/,
      ),
    ).toBeOnTheScreen();
    await press('Créer une sauvegarde');
    expect(await screen.findByText(/^Votre sauvegarde est dans le dossier/)).toBeOnTheScreen();
    expect(backupPort.saved?.name).toBe('vigilia-sauvegarde-2026-12-23.json');
    isWhole(backupPort.saved);
    expect(backupPort.sheetCount).toBe(0);
  });

  it('Android : renoncer au dossier ne dit rien, et n’écrit rien', async () => {
    await openWithData();
    backupPort.choosesFolder = false;
    await press('Créer une sauvegarde');
    expect(backupPort.saved).toBeNull();
    expect(screen.queryByText(/^Votre sauvegarde est|n’a pas pu/)).toBeNull();
  });

  it.each([
    ['Android, « Envoyer… »', true, SEND],
    ['iPhone, « Créer… »', false, 'Créer une sauvegarde'],
  ])(
    '%s : ouvre la feuille de partage, sans dire que le fichier est gardé',
    async (_phone, canSave, button) => {
      backupPort.canSave = canSave;
      await openWithData();
      expect(screen.queryAllByRole('button', { name: SEND })).toHaveLength(canSave ? 1 : 0);
      await press(button);
      // Un second appui pendant la feuille ne la rouvre pas, et ne dit pas d'échec.
      await press(button);
      expect(backupPort.sheetCount).toBe(1);
      expect(backupPort.copy?.name).toBe('vigilia-sauvegarde-2026-12-23.json');
      isWhole(backupPort.copy);
      await act(async () => backupPort.closeSheet());
      expect(screen.queryByText(/^Votre sauvegarde est|n’a pas pu/)).toBeNull();
      await press(button);
      expect(backupPort.sheetCount).toBe(2);
      await act(async () => backupPort.closeSheet());
    },
  );

  it('un échec se dit, à l’écriture comme à l’envoi', async () => {
    silenceWarnings();
    await openApp('/reglages');
    backupPort.failure = new Error('disque plein');
    await press('Créer une sauvegarde');
    expect(
      await screen.findByText(/^La sauvegarde n’a pas pu être écrite dans ce dossier/),
    ).toBeOnTheScreen();
    await press(SEND);
    expect(await screen.findByText(/^La sauvegarde n’a pas pu être créée/)).toBeOnTheScreen();
  });

  it('les marques posées quand l’app n’avait que le psautier y entrent aussi', async () => {
    const mark = { id: 'h', psalm: 50, at: 1, kind: 'bookmark' };
    keepLive({ [FORMER_NOTES_KEY]: JSON.stringify({ lastPsalm: 50, marks: [mark] }) });
    await openApp('/reglages');
    await press('Créer une sauvegarde');
    const reading = readBackup(backupPort.saved?.text ?? '', readNovenas);
    expect(reading).toMatchObject({
      content: { bibleNotes: { marks: [{ kind: 'bookmark', book: PSALMS, chapter: 50 }] } },
    });
    expect(preferences.get(FORMER_NOTES_KEY)).toBeNull();
  });

  describe('l’examen et le cahier', () => {
    const SECRETS_SWITCH = 'Y mettre aussi mon examen et mon cahier';
    const WARNING = /^Qui ouvrira ce fichier pourra lire votre examen, votre cahier/;
    const queryChoice = () => screen.queryByRole('switch', { name: SECRETS_SWITCH });
    const fillVault = () => {
      diaryVault.kept = DIARY_CONTENT.serialize(CONFESSION);
      reloadDiary();
    };
    const readSaved = () => readBackup(backupPort.saved?.text ?? '', readNovenas);

    it('sans rien d’écrit, rien n’est demandé ; l’écran dit seulement ce qui n’y est pas', async () => {
      await openWithData();
      expect(queryChoice()).toBeNull();
      expect(
        screen.getByText(/Votre examen, la date de votre dernière confession et votre cahier n’y sont pas\./),
      ).toBeOnTheScreen();
    });

    it('écrits, ils restent dehors tant que la personne ne le demande pas', async () => {
      fillVault();
      await openWithData();
      await press('Créer une sauvegarde');
      expect(readSaved()).toMatchObject({ content: { diary: BACKUP.diary, confession: null } });
      expect(backupPort.saved?.text).not.toMatch(/faults|notebook|lastConfession/);
    });

    it('demandés, l’écran prévient d’abord qu’ils s’y liront, puis les y met', async () => {
      fillVault();
      await openWithData();
      expect(queryChoice()).not.toBeChecked();
      expect(screen.queryByText(WARNING)).toBeNull();
      await userEvent.setup().press(screen.getByRole('switch', { name: SECRETS_SWITCH }));
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      expect(screen.queryByText(/n’y sont pas/)).toBeNull();
      expect(backupPort.saved).toBeNull();
      await press('Créer une sauvegarde');
      expect(readSaved()).toMatchObject({ content: { confession: CONFESSION } });
      // Le choix ne se garde pas, et rien ne s'écrit en clair sur le téléphone.
      expect(Object.values(readAll()).join()).not.toMatch(/faults|notebook/);
    });

    it('le coffre ne s’ouvre pas : rien ne se propose, plutôt qu’un cahier vide', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      fillVault();
      diaryVault.failure = { state: 'unavailable', code: 'KEY_UNREAD' };
      reloadDiary();
      await openWithData();
      expect(queryChoice()).toBeNull();
    });
  });

  it('la copie du cache part à l’ouverture suivante de l’app', async () => {
    backupPort.copy = { name: 'vigilia-sauvegarde-2026-12-22.json', text: '{}' };
    await openApp('/');
    expect(backupPort.copy).toBeNull();
  });
});

describe('« Restaurer une sauvegarde »', () => {
  const chooseFile = async (choice: typeof backupPort.choice) => {
    backupPort.choice = choice;
    await press('Restaurer une sauvegarde');
  };

  it('montre ce qui sera remplacé, puis remplace tout, à l’écran aussi', async () => {
    keep({ ...PLACES, 'novenas.v1': JSON.stringify([{ ...NOVENA, id: 'old' }]) });
    await openApp('/reglages');
    await chooseFile(formatBackup(BACKUP, '2026-12-20'));
    expect(screen.getByRole('header', { name: 'Restaurer cette sauvegarde ?' })).toBeOnTheScreen();
    expect(screen.getByText('Sauvegarde du dimanche 20 décembre 2026.')).toBeOnTheScreen();
    expect(
      screen.getByText(
        /^Elle remplacera vos réglages, .* vos neuvaines, .* vos versets, leurs notes, votre lectio divina/,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^Votre examen, .* ne sont pas dans ce fichier, et restent/)).toBeOnTheScreen();
    expect(screen.queryByText(/Illisible|plus ancien/)).toBeNull();
    // Rien n'a encore changé.
    expect(JSON.parse(preferences.get('novenas.v1') ?? '[]')).toMatchObject([{ id: 'old' }]);

    await press('Oui, restaurer');
    expect(await screen.findByText('Votre sauvegarde est restaurée.')).toBeOnTheScreen();
    expect(loadSettings(preferences)).toEqual(BACKUP.settings);
    expect(readNovenas(JSON.parse(preferences.get('novenas.v1') ?? '[]')).kept).toEqual([NOVENA]);
    expect(screen.getByRole('header', { name: 'Réglages' })).toHaveStyle({ color: COLORS.dark.ink });
    expect(getNames()).toHaveAccessibleName(/Pape : Pio/);
    // « Moi » et la Bible aussi, sans relancer l'app.
    expect(getProfile()).toHaveAccessibleName('Mon profil Anne');
    expect(JSON.parse(preferences.get(PERSONAL_KEY) ?? 'null')).toEqual(BACKUP.personal);
    expect(JSON.parse(preferences.get(BIBLE_NOTES_KEY) ?? 'null')).toEqual(BACKUP.bibleNotes);
    expect(JSON.parse(preferences.get(DIARY_KEY) ?? 'null')).toEqual(BACKUP.diary);
    // Les places restent : le fichier n'en parle pas.
    expect(preferences.get('rosary-place.v1')).toBe(PLACES['rosary-place.v1']);
  });

  it('l’examen et le cahier du fichier reviennent dans le coffre, jamais en clair', async () => {
    await openApp('/reglages');
    await chooseFile(formatBackup({ ...BACKUP, confession: CONFESSION }, '2026-12-28'));
    expect(screen.getByText(/^Elle remplacera .*votre examen, .* et votre cahier\./)).toBeOnTheScreen();
    await press('Oui, restaurer');
    expect(await screen.findByText('Votre sauvegarde est restaurée.')).toBeOnTheScreen();
    expect(DIARY_CONTENT.parse(diaryVault.kept ?? '')).toEqual(CONFESSION);
    expect(preferences.get(DIARY_KEY)).not.toMatch(/faults|notebook|lastConfession/);
  });

  it('le coffre ne s’ouvre pas : le reste revient, et l’app dit que l’examen n’est pas revenu', async () => {
    silenceWarnings();
    diaryVault.failure = { state: 'unavailable', code: 'KEY_UNREAD' };
    reloadDiary();
    await openApp('/reglages');
    await chooseFile(formatBackup({ ...BACKUP, confession: CONFESSION }, '2026-12-28'));
    await press('Oui, restaurer');
    expect(
      await screen.findByText(/^Votre sauvegarde est restaurée, sauf votre examen et votre cahier/),
    ).toBeOnTheScreen();
    expect(loadSettings(preferences)).toEqual(BACKUP.settings);
    expect(diaryVault.kept).toBeNull();
  });

  it('un fichier d’avant « Moi » et la Bible : l’app dit qu’il ne les a pas, et garde ceux du téléphone', async () => {
    keepLive(KEPT);
    await openApp('/reglages');
    await chooseFile(
      formatBackup({ ...BACKUP, novenas: [], personal: null, bibleNotes: null, diary: null }, '2026-12-20'),
    );
    expect(
      screen.getByText(
        /^Elle remplacera vos réglages, votre diocèse, les noms .*, vos rappels de prière et vos neuvaines\./,
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(/^Ce fichier est plus ancien : votre prénom, .* n’y sont pas, et restent/),
    ).toBeOnTheScreen();
    await press('Oui, restaurer');
    expect(await screen.findByText('Votre sauvegarde est restaurée.')).toBeOnTheScreen();
    expect(preferences.get('novenas.v1')).toBe('[]');
    expect(preferences.get(PERSONAL_KEY)).toBe(KEPT[PERSONAL_KEY]);
    expect(preferences.get(BIBLE_NOTES_KEY)).toBe(KEPT[BIBLE_NOTES_KEY]);
    expect(JSON.parse(preferences.get(DIARY_KEY) ?? 'null')).toEqual(BACKUP.diary);
    expect(getProfile()).toHaveAccessibleName('Mon profil Anne');
  });

  it('d’anciennes marques du psautier ne se mêlent pas ensuite à celles du fichier', async () => {
    const mark = { id: 'h', psalm: 50, at: 1, kind: 'bookmark' };
    keepLive({ [FORMER_NOTES_KEY]: JSON.stringify({ lastPsalm: 50, marks: [mark] }) });
    await openApp('/reglages');
    await chooseFile(formatBackup(BACKUP, '2026-12-20'));
    await press('Oui, restaurer');
    expect(await screen.findByText('Votre sauvegarde est restaurée.')).toBeOnTheScreen();
    expect(preferences.get(FORMER_NOTES_KEY)).toBeNull();
    expect(JSON.parse(preferences.get(BIBLE_NOTES_KEY) ?? 'null')).toEqual(BACKUP.bibleNotes);
  });

  it('« Reprendre là où j’étais » restauré sur « Non » oublie les deux places', async () => {
    keep(PLACES);
    await openApp('/reglages');
    const settings = { ...DEFAULT_SETTINGS, resumeReading: false };
    await chooseFile(formatBackup({ ...BACKUP, settings }, '2026-12-20'));
    await press('Oui, restaurer');
    expect(await screen.findByText('Votre sauvegarde est restaurée.')).toBeOnTheScreen();
    expect(Object.keys(PLACES).map((key) => preferences.get(key))).toEqual([null, null]);
  });

  it('refermer sans confirmer ne change rien et ne dit rien', async () => {
    keep(PLACES);
    await openApp('/reglages');
    const before = readAll();
    await chooseFile(formatBackup(BACKUP, '2026-12-20'));
    await press('Fermer');
    expect(readAll()).toEqual(before);
    expect(screen.queryByText(/restaurée|rien n’a changé/i)).toBeNull();
  });

  it('renoncer à choisir ne dit rien', async () => {
    await openApp('/reglages');
    await chooseFile(null);
    expect(screen.queryByText(/pas pu|rien n’a changé/i)).toBeNull();
  });

  it.each([
    ['un autre fichier', '{"liste":[]}', 'Ce fichier n’est pas une sauvegarde de Vigilia. Rien n’a changé.'],
    ['un fichier vide', '', 'Ce fichier n’est pas une sauvegarde de Vigilia. Rien n’a changé.'],
    [
      'une version plus récente',
      '{"format":"vigilia-sauvegarde","version":2}',
      'Cette sauvegarde vient d’une version plus récente de l’app. Rien n’a changé.',
    ],
    [
      'un fichier que le téléphone n’ouvre pas',
      new Error('hors ligne'),
      'Votre téléphone n’a pas pu ouvrir ce fichier. Rien n’a changé.',
    ],
  ])('%s est refusé, sans feuille ni changement', async (_, choice, sentence) => {
    silenceWarnings();
    keep(PLACES);
    await openApp('/reglages');
    const before = readAll();
    await chooseFile(choice);
    expect(await screen.findByText(sentence)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Oui, restaurer' })).toBeNull();
    expect(readAll()).toEqual(before);
  });

  it('téléphone plein au milieu de l’écriture : rien n’a changé, et l’app le dit', async () => {
    silenceWarnings();
    keep({ ...PLACES, 'novenas.v1': JSON.stringify([{ ...NOVENA, id: 'old' }]) });
    await openApp('/reglages');
    const before = readAll();
    await chooseFile(formatBackup(BACKUP, '2026-12-20'));
    const write = preferences.set;
    let writeCount = 0;
    jest.spyOn(preferences, 'set').mockImplementation((key, value) => {
      writeCount += 1;
      if (writeCount === 3) throw new Error('database or disk is full');
      write(key, value);
    });
    await press('Oui, restaurer');
    expect(await screen.findByText(/^La restauration n’a pas abouti : rien n’a changé\./)).toBeOnTheScreen();
    expect(writeCount).toBe(3);
    expect(readAll()).toEqual(before);
    expect(screen.getByRole('header', { name: 'Réglages' })).toHaveStyle({ color: COLORS.light.ink });
  });

  it('ce qui est illisible se compte', async () => {
    const file = JSON.parse(formatBackup(BACKUP, '2026-12-20'));
    file.data.novenas.push({ id: 'n2' });
    await openApp('/reglages');
    await chooseFile(JSON.stringify(file));
    expect(screen.getByText('Illisible dans ce fichier, et laissé de côté : 1 neuvaine.')).toBeOnTheScreen();
  });

  describe('les rappels du fichier', () => {
    const RINGS = 'Ce fichier contient des rappels : ils sonneront sur ce téléphone.';
    const reminders = { ...DEFAULT_REMINDER_SETTINGS, reminders: [REMINDER] };
    const novenas = [{ ...NOVENA, reminder: { hour: 20, minute: 0 } }];
    const restore = async (content: Partial<BackupContent<Novena>>) => {
      await openApp('/reglages');
      await chooseFile(formatBackup({ ...BACKUP, ...content }, '2026-12-20'));
      const isAnnounced = screen.queryByText(RINGS) !== null;
      await press('Oui, restaurer');
      await screen.findByText('Votre sauvegarde est restaurée.');
      await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
      return isAnnounced;
    };

    it('sonnent de nouveau, neuvaine et confession comprises : l’app le dit avant, et demande l’autorisation', async () => {
      const ask = jest.spyOn(notificationPort, 'askPermission');
      expect(await restore({ reminders, novenas })).toBe(true);
      expect(ask).toHaveBeenCalledTimes(1);
      expect(loadReminders(preferences).settings.reminders).toEqual([REMINDER]);
      const ids = listPosted().map(({ id }) => id);
      expect(ids.filter((id) => id.startsWith('confession:'))).not.toEqual([]);
      expect(ids.filter((id) => !id.startsWith('confession:'))).toEqual(
        ['daily:reminder-1'].concat(
          ['23', '24', '25', '26', '27', '28'].map((day) => `novena:n1:2026-12-${day}`),
        ),
      );
    });

    it('une neuvaine finie ne sonnera plus : rien ne se dit ni ne se demande', async () => {
      const ask = jest.spyOn(notificationPort, 'askPermission');
      const isOver = novenas.map((novena) => ({ ...novena, firstDay: '2026-12-01' }));
      expect(await restore({ novenas: isOver, diary: null })).toBe(false);
      expect(ask).not.toHaveBeenCalled();
      expect(listPosted()).toEqual([]);
    });

    it('la ligne des réglages suit : l’heure de la neuvaine revenue, ou son refus par le téléphone', async () => {
      await restore({ novenas, diary: null });
      expect(screen.getByText(/^Prochain : aujourd’hui, 20.h$/)).toBeOnTheScreen();
      await screen.unmount();
      preferences.clear();
      phoneAnswers.isAllowed = false;
      await restore({ novenas, diary: null });
      expect(screen.getByText(BLOCKED_REMINDER)).toBeOnTheScreen();
    });

    it('aucun ne sonne : rien ne se dit ni ne se demande, et ceux d’avant s’ôtent du téléphone', async () => {
      const ask = jest.spyOn(notificationPort, 'askPermission');
      keep({ 'reminders.v1': JSON.stringify(reminders) });
      reloadReminders();
      const isOff = { ...reminders, reminders: [{ ...REMINDER, isOn: false }] };
      expect(await restore({ reminders: isOff, diary: null })).toBe(false);
      expect(ask).not.toHaveBeenCalled();
      expect(listPosted()).toEqual([]);
    });

    it('refusés par le téléphone : la sauvegarde est restaurée quand même', async () => {
      phoneAnswers.isAllowed = false;
      await restore({ reminders });
      expect(loadReminders(preferences).settings.reminders).toEqual([REMINDER]);
      expect(listPosted()).toEqual([]);
    });
  });
});

describe('« Effacer mes données »', () => {
  const DONE =
    'Vos réglages, votre prénom, votre image, vos favoris, vos intentions, vos jours de prière, vos versets, ' +
    'leurs notes, votre lectio divina, le commentaire choisi, votre rappel de confession, le lieu d’où vous ' +
    'cherchez une église, votre examen, la date de votre dernière confession, votre cahier, votre diocèse, les ' +
    'noms saisis au canon, vos rappels de prière, vos neuvaines, les horaires de confession mis à jour et votre place dans la messe, ' +
    'dans la Bible, dans l’office et dans le chapelet sont effacés.';

  it('nomme avant tout ce qui part, puis vide tout, copie de sauvegarde comprise', async () => {
    keepLive({ ...PLACES, ...KEPT, 'theme-before-church.v1': '"dark"', [FORMER_NOTES_KEY]: '{}' });
    await openApp('/reglages');
    expect(getProfile()).toHaveAccessibleName('Mon profil Anne');
    // Dépliés, les champs des noms montrent ce qui est gardé ; ils ne doivent pas y survivre.
    await userEvent.setup().press(getNames());
    expect(screen.getByDisplayValue('Pium')).toBeOnTheScreen();
    backupPort.copy = { name: 'vigilia-sauvegarde-2026-12-23.json', text: '{}' };
    await press('Effacer mes données');
    expect(screen.getByRole('header', { name: 'Effacer mes données ?' })).toBeOnTheScreen();
    const question = screen.getByText(/^Les réglages reviennent à ceux du départ\./);
    for (const name of [
      /noms/,
      /Votre prénom, votre image, vos favoris, vos intentions, vos jours de prière/,
      /vos versets, leurs notes/,
      /votre lectio divina, .*votre rappel de confession/,
      /votre examen, .*votre cahier/,
      /vos neuvaines/,
      /votre place dans la messe, dans la Bible, dans l’office et dans le chapelet/,
    ]) {
      expect(question).toHaveTextContent(name);
    }
    await press('Oui, tout effacer');
    expect(await screen.findByText(DONE)).toBeOnTheScreen();
    expect(new Set(Object.values(readAll()))).toEqual(new Set([null]));
    expect(preferences.get('theme-before-church.v1')).toBeNull();
    expect(preferences.get(FORMER_NOTES_KEY)).toBeNull();
    expect(backupPort.copy).toBeNull();
    expect(screen.queryByDisplayValue('Pium')).toBeNull();
    expect(getNames()).toHaveAccessibleName(/Pape : Leone/);
    expect(getProfile()).toHaveAccessibleName('Mon profil Prénom et image');
  });

  it('l’image d’un verset envoyé, dans le cache, part à l’ouverture de l’app et avec tout le reste', async () => {
    const images = new Directory(Paths.cache, 'images');
    images.create();
    await openApp('/reglages');
    expect(images.exists).toBe(false);
    images.create();
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(await screen.findByText(DONE)).toBeOnTheScreen();
    expect(images.exists).toBe(false);
  });

  it('dit le résultat une fois la feuille partie, et le redit la fois suivante', async () => {
    await openApp('/reglages');
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(await screen.findByText(DONE)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Oui, tout effacer' })).toBeNull();

    // Rouverte, la feuille remet la zone à vide : sans cela, un second effacement ne changerait rien à dire.
    await press('Effacer mes données');
    expect(screen.queryByText(DONE)).toBeNull();
    await press('Oui, tout effacer');
    expect(await screen.findByText(DONE)).toBeOnTheScreen();
  });

  it('une copie que le téléphone garde se dit ; un effacement refusé aussi', async () => {
    silenceWarnings();
    await openApp('/reglages');
    backupPort.failure = new Error('refusé');
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(await screen.findByText(/sauf la copie temporaire d’une sauvegarde/)).toBeOnTheScreen();
    jest.spyOn(preferences, 'clear').mockImplementation(() => {
      throw new Error('database or disk is full');
    });
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(await screen.findByText(/sont effacés\. Le reste n’a pas pu l’être/)).toBeOnTheScreen();
  });

  it('le coffre de la confession résiste : rien d’autre ne s’efface', async () => {
    keep(PLACES);
    await openApp('/reglages');
    const before = readAll();
    diaryVault.erasure = 'unchanged';
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(await screen.findByText(/^L’effacement n’a pas abouti : rien n’a changé/)).toBeOnTheScreen();
    expect(readAll()).toEqual(before);
  });

  it('le fichier du coffre reste : l’app dit qu’elle le reprendra', async () => {
    await openApp('/reglages');
    diaryVault.erasure = 'unfinished';
    await press('Effacer mes données');
    await press('Oui, tout effacer');
    expect(await screen.findByText(/^L’effacement n’est pas fini/)).toBeOnTheScreen();
  });

  describe('les rappels confiés au téléphone', () => {
    const REMINDERS = { ...DEFAULT_REMINDER_SETTINGS, reminders: [REMINDER] };
    const openWithReminders = async () => {
      keep({ 'reminders.v1': JSON.stringify(REMINDERS) });
      reloadReminders();
      await openApp('/reglages');
      await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
      expect(listPosted()).toHaveLength(1);
    };

    it('partent aussi', async () => {
      await openWithReminders();
      await press('Effacer mes données');
      await press('Oui, tout effacer');
      expect(await screen.findByText(DONE)).toBeOnTheScreen();
      expect(listPosted()).toEqual([]);
    });

    it('ceux d’une neuvaine aussi, et la ligne des réglages n’en annonce plus', async () => {
      keep({ 'novenas.v1': JSON.stringify([{ ...NOVENA, reminder: { hour: 20, minute: 0 } }]) });
      await openApp('/reglages');
      await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
      expect(listPosted()).not.toEqual([]);
      expect(screen.getByText(/^Prochain : aujourd’hui, 20.h$/)).toBeOnTheScreen();
      await press('Effacer mes données');
      await press('Oui, tout effacer');
      expect(await screen.findByText(DONE)).toBeOnTheScreen();
      expect(listPosted()).toEqual([]);
      expect(screen.queryByText(/^Prochain/)).toBeNull();
      expect(screen.getByText('Choisir une heure')).toBeOnTheScreen();
    });

    it('le téléphone refuse de les ôter : l’app le dit, et recommence à son retour', async () => {
      silenceWarnings();
      const listen = jest.spyOn(AppState, 'addEventListener');
      await openWithReminders();
      const cancel = jest.spyOn(notificationPort, 'cancel').mockRejectedValue(new Error('panne'));
      await press('Effacer mes données');
      await press('Oui, tout effacer');
      expect(await screen.findByText(/^Vos données sont effacées, sauf des rappels/)).toBeOnTheScreen();
      cancel.mockRestore();
      await act(async () => {
        for (const [, tell] of listen.mock.calls) tell('active');
        await jest.advanceTimersByTimeAsync(100);
      });
      expect(listPosted()).toEqual([]);
    });
  });
});
