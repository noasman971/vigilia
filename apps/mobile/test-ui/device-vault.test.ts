// Coffre relié au téléphone : un build Android n'a rien pour écrire, et l'app ne fournit jamais de nonce.
import * as Expo from 'expo';
import { AESEncryptionKey, aesEncryptAsync } from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { createDeviceVault, deviceCipher } from '../src/confession/device-vault';

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  isRunningInExpoGo: jest.fn(() => false),
}));
jest.mock('expo-sqlite', () => ({ ...jest.requireActual('expo-sqlite'), openDatabaseSync: jest.fn() }));
jest.mock('expo-crypto', () => ({
  AESKeySize: { AES256: 256 },
  AESEncryptionKey: { import: jest.fn(async () => 'clé native') },
  aesEncryptAsync: jest.fn(async () => ({ combined: () => new Uint8Array(3) })),
}));
/** Comme dans un build Android : le module natif manque, et le charger lève une erreur. */
const mockLoadSecureStore = jest.fn(() => {
  throw new Error("Cannot find native module 'ExpoSecureStore'");
});
jest.mock('expo-secure-store', () => mockLoadSecureStore());

const NOTEBOOK = { notes: { text: 'Une phrase neutre.', writtenOn: '2026-12-25' }, lastConfession: null };
const askForCode = jest.fn(async () => true);

it('build Android, même de développement : indisponible, sans charger expo-secure-store ni ouvrir de base', async () => {
  const vault = createDeviceVault(askForCode);
  expect(vault.protection).toBe('missing');
  expect(await vault.readLock()).toBe('unreadable');
  expect(await vault.open()).toEqual({ state: 'unavailable', code: 'NO_KEEPER' });
  expect(await vault.seal(NOTEBOOK)).toEqual({ isKept: false, code: 'NO_KEEPER' });
  expect(mockLoadSecureStore).not.toHaveBeenCalled();
  expect(openDatabaseSync).not.toHaveBeenCalled();
  expect(askForCode).not.toHaveBeenCalled();
});

it('Expo Go et iPhone : le trousseau se charge alors, et seulement alors', () => {
  jest.mocked(Expo.isRunningInExpoGo).mockReturnValueOnce(true);
  expect(() => createDeviceVault(askForCode)).toThrow(/ExpoSecureStore/);
  const system = jest.replaceProperty(Platform, 'OS', 'ios');
  expect(() => createDeviceVault(askForCode)).toThrow(/ExpoSecureStore/);
  system.restore();
});

it('sceller : une longueur de nonce, jamais un nonce, et la marque entière', async () => {
  const [clear, key, additionalData] = [new Uint8Array(1), new Uint8Array(32), new Uint8Array(2)];
  await deviceCipher.seal(clear, key, additionalData);
  expect(AESEncryptionKey.import).toHaveBeenCalledWith(key);
  expect(aesEncryptAsync).toHaveBeenCalledWith(clear, 'clé native', {
    nonce: { length: 12 },
    tagLength: 16,
    additionalData,
  });
});
