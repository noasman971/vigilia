// Avant chaque fichier de tests : téléphone simulé, écrans chargés.
import { getMockContext } from 'expo-router/testing-library';

/** Babel transforme tout React Native au premier passage : 13 min mesurées sur un poste très chargé. */
const LOADING_TIMEOUT_MS = 20 * 60_000;

// Seuls les modules qui touchent le téléphone sont remplacés (`phone.ts`). Tout le reste est le vrai code :
// routes, écrans, moteur, vie de la base.
jest.mock('../../src/content/device-ports', () => ({ createDevicePorts: () => null }));
jest.mock('../../src/library/device-library', () => ({
  createLibraryPorts: jest.requireActual('./library').createLibraryPorts,
}));
jest.mock('../../src/content/content-session', () => ({
  createContentSession: () => jest.requireActual('./phone').contentSession,
}));
jest.mock('../../src/preferences/store', () => {
  const { preferences } = jest.requireActual('./phone');
  const { loadSettings } = jest.requireActual('../../src/preferences/stored-settings');
  return { preferences, readStoredSettings: () => loadSettings(preferences) };
});
jest.mock('../../src/backup/backup-port', () => ({
  backupPort: jest.requireActual('./phone').backupPort,
}));
jest.mock('../../src/companion/diary-vault', () => ({
  createDiaryVault: jest.requireActual('./fake-diary-vault').createDiaryVault,
}));
jest.mock('../../src/reminders/notification-port', () => ({
  notificationPort: jest.requireActual('./companion-ports').notificationPort,
}));
jest.mock('../../src/device/position-port', () => ({
  findPosition: () => jest.requireActual('./companion-ports').phoneAnswers.position(),
}));
jest.mock('../../src/device/clipboard-port', () => ({
  copyText: (text: string) => jest.requireActual('./companion-ports').copyText(text),
}));
jest.mock('../../src/device/speech-port', () => ({
  speechPort: jest.requireActual('./fake-speech').speechPort,
}));
jest.mock('../../src/search/expo-search-folder', () => ({
  createExpoSearchFolder: () => jest.requireActual('../../test/search/fake-folder').createFakeFolder(),
}));

// Une longue page se monte d'un coup : un test qui cherche ce qui ne doit pas y être n'en regarderait sinon que le début. Ses
// étapes ont leurs propres tests (`staged-page.test.tsx`).
jest.mock('../../src/reading/page-stages', () => ({ planStages: () => [], planStagesFrom: () => [] }));
jest.mock('../../src/books/chapter-stages', () => ({ planChapterStages: () => [] }));

// Avant le premier test, et pas pendant : son délai ne mesure alors que lui.
beforeAll(() => {
  const routes = getMockContext('./src/app');
  for (const route of routes.keys()) routes(route);
}, LOADING_TIMEOUT_MS);
