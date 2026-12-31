// Le téléphone d'un test : fichiers et pannes simulés, mais la vraie base publique dès qu'elle s'ouvre.
import { chooseDay } from '../../src/liturgy/chosen-day';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ContentSession } from '../../src/content/content-session';
import type { OpenContent } from '../../src/content/content-state';
import { createOpenContent } from '../../src/content/open-content';
import { FakePhone, makeDatabaseFile, type PhoneOptions } from '../../test/content/fake-phone';
import { createNodeConnection } from '../../test/node-connection';
import { createMemoryStore } from '../../test/preferences/memory-store';
import { diaryVault } from './fake-diary-vault';
import { FakeBackupPort } from './fake-backup-port';

const DATABASE_PATH = join(__dirname, '../../../../content/build/public.sqlite');

/** Mercredi 23 décembre 2026, à midi : un jour ordinaire de l'Avent. */
const NOON = new Date(2026, 11, 23, 12);

/** Fichier livré avec l'app, de 2 Mo : seuls son en-tête et son MD5 comptent, la vraie base s'ouvre après. */
export const DELIVERED = makeDatabaseFile(1, 4000);

// Le vrai module : `setup.ts` n'en remplace la fabrique que pour l'app.
const { createContentSession } = jest.requireActual<typeof import('../../src/content/content-session')>(
  '../../src/content/content-session',
);

/** Ce que l'app garde sur le téléphone, d'un lancement à l'autre du même test. */
export const { store: preferences } = createMemoryStore();

/** Fichiers de sauvegarde du téléphone. */
export const backupPort = new FakeBackupPort();

let publicContent: OpenContent | null = null;

/** Base publique, ouverte une fois par fichier de tests. La fermer ne fait rien : le test suivant la lit. */
function openPublicContent(): OpenContent {
  if (!existsSync(DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
  }
  publicContent ??= createOpenContent(
    createNodeConnection(new DatabaseSync(DATABASE_PATH, { readOnly: true })),
    DATABASE_PATH,
  );
  return { ...publicContent, close: () => undefined };
}

let session: ContentSession | null = null;

function getSession(): ContentSession {
  if (session === null) throw new Error('Aucun téléphone : appeler `takePhone` avant d’ouvrir l’app.');
  return session;
}

/** Session de l'app. `content-context.tsx` n'en crée qu'une : celle-ci mène à celle du test en cours. */
export const contentSession: ContentSession = {
  getState: () => getSession().getState(),
  subscribe: (listener) => getSession().subscribe(listener),
  start: () => getSession().start(),
  retry: () => getSession().retry(),
};

/**
 * Relit ce que l'app garde en mémoire tant qu'elle vit : prénom, favoris, intentions, marques de la Bible et des livres. Sans cela, un
 * test verrait ceux du test d'avant.
 */
function forgetSessions(): void {
  jest
    .requireActual<typeof import('../../src/personal/use-personal')>('../../src/personal/use-personal')
    .reloadPersonal();
  jest
    .requireActual<typeof import('../../src/screens/bible/use-bible-notes')>(
      '../../src/screens/bible/use-bible-notes',
    )
    .reloadBibleNotes();
  jest
    .requireActual<typeof import('../../src/screens/books/use-book-notes')>(
      '../../src/screens/books/use-book-notes',
    )
    .reloadBookNotes();
  diaryVault.reset();
  jest
    .requireActual<typeof import('../../src/companion/use-diary')>('../../src/companion/use-diary')
    .reloadDiary();
}

/** Prend un téléphone neuf : il est midi, aucun réglage n'est gardé, et la base n'est pas installée. */
export function takePhone(options: Partial<PhoneOptions> = {}): FakePhone {
  const phone = new FakePhone({ embedded: DELIVERED, ...options });
  const open = (name: string) => {
    phone.ports.open(name);
    return openPublicContent();
  };
  jest.useFakeTimers({ now: NOON });
  preferences.clear();
  forgetSessions();
  backupPort.reset();
  session = createContentSession({ ...phone.ports, open });
  return phone;
}

/** Prend un téléphone où la base est déjà installée : l'app s'ouvre tout de suite. */
export function takeReadyPhone(): FakePhone {
  const { currentName } = new FakePhone({ embedded: DELIVERED });
  // Le jour choisi à l'accueil vit en mémoire : chaque test repart d'aujourd'hui.
  chooseDay('', '');
  return takePhone({ files: { [currentName]: DELIVERED } });
}

/** Ouvre l'app par un lien. Les vraies routes : une route cassée fait échouer tous ces tests. */
export function openApp(url = '/') {
  // Chargé ici : ce module pose des `afterEach`, interdits dans un test qui recharge celui-ci (`isolateModules`).
  const { renderRouter } = jest.requireActual<typeof import('expo-router/testing-library')>(
    'expo-router/testing-library',
  );
  return renderRouter('./src/app', { initialUrl: url });
}
