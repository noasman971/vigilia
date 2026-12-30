// Coffre relié au téléphone. Les modules d'Expo sont simulés, mais sur un vrai SQLite, un vrai AES-GCM et de vrais fichiers,
// ceux de Node : une adresse, une longueur ou une donnée liée qui change se voit ici, et rendrait les notes illisibles là-bas.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as Expo from 'expo';
import { AESEncryptionKey, aesDecryptAsync, aesEncryptAsync, AESSealedData } from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { DIARY_CONTENT } from '../src/companion/diary-secrets';
import { createDeviceVault, deviceCipher } from '../src/confession/device-vault';
import { NOTEBOOK_CONTENT } from '../src/confession/notebook';
import { BOX_FORMAT, openBox } from '../src/confession/sealed-box';
import androidBox from '../test/confession/android-box.json';
import { createFakeDeviceGuard } from '../test/confession/fake-device-guard';
import { createFakeSecureStore } from '../test/confession/fake-phone';

const mockRoot = mkdtempSync(join(tmpdir(), 'vigilia-telephone-'));
afterAll(() => rmSync(mockRoot, { recursive: true, force: true }));

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  isRunningInExpoGo: jest.fn(() => false),
  requireOptionalNativeModule: jest.fn((name: string) => (name === 'DeviceGuard' ? mockDeviceGuard : null)),
}));

/** Module natif d'Android : `null` quand l'app compilée ne l'a pas. */
let mockDeviceGuard: ReturnType<typeof createFakeDeviceGuard>['guard'] | null = null;

/** Clés natives créées, et si elles ont été lâchées. */
const mockNativeKeys: { readonly bits: number; isReleased: boolean }[] = [];
jest.mock('expo-crypto', () => {
  const { randomBytes } = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  const { nodeCipher } = jest.requireActual('../test/confession/node-cipher');
  class Key {
    isReleased = false;
    readonly secret: Uint8Array;
    constructor(bytes: Uint8Array) {
      this.secret = bytes;
      mockNativeKeys.push(this);
    }
    get bits() {
      return this.secret.length * 8;
    }
    /** Une clé lâchée ne sert plus. */
    use() {
      if (this.isReleased) throw new Error('clé lâchée');
      return new Uint8Array(this.secret);
    }
    async bytes() {
      return this.use();
    }
    release() {
      this.isReleased = true;
    }
  }
  return {
    AESKeySize: { AES128: 128, AES192: 192, AES256: 256 },
    AESEncryptionKey: {
      generate: jest.fn(async (bits: number) => new Key(new Uint8Array(randomBytes(bits / 8)))),
      import: jest.fn(async (bytes: Uint8Array) => new Key(new Uint8Array(bytes))),
    },
    AESSealedData: { fromCombined: jest.fn((combined: Uint8Array) => ({ combined: () => combined })) },
    aesEncryptAsync: jest.fn(async (clear: Uint8Array, key: Key, options: { additionalData: Uint8Array }) => {
      const box = await nodeCipher.seal(clear, key.use(), options.additionalData);
      return { combined: async () => box };
    }),
    aesDecryptAsync: jest.fn(
      async (
        sealed: { combined(): Uint8Array },
        key: Key,
        options: { additionalData?: Uint8Array } | undefined,
      ) => nodeCipher.open(sealed.combined(), key.use(), options?.additionalData ?? new Uint8Array()),
    ),
  };
});

jest.mock('expo-file-system', () => {
  const { existsSync, rmSync: remove } = jest.requireActual<typeof import('node:fs')>('node:fs');
  const { fileURLToPath, pathToFileURL: toUrl } = jest.requireActual<typeof import('node:url')>('node:url');
  class Entry {
    readonly uri: string;
    constructor(...parts: (string | Entry)[]) {
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
    }
    get exists() {
      return existsSync(fileURLToPath(this.uri));
    }
    delete() {
      remove(fileURLToPath(this.uri), { recursive: true });
    }
  }
  const at = (name: string) => new Entry(toUrl(`${mockRoot}/${name}`).href);
  return {
    Directory: Entry,
    File: Entry,
    Paths: {
      get document() {
        return at('document');
      },
      get cache() {
        return at('cache');
      },
    },
  };
});

jest.mock('expo-sqlite', () => {
  const { mkdirSync } = jest.requireActual<typeof import('node:fs')>('node:fs');
  const { fileURLToPath } = jest.requireActual<typeof import('node:url')>('node:url');
  const { DatabaseSync } = jest.requireActual<typeof import('node:sqlite')>('node:sqlite');
  return {
    ...jest.requireActual('expo-sqlite'),
    openDatabaseSync: jest.fn((name: string, _options: object, directory = `file:///${mockRoot}/SQLite`) => {
      mkdirSync(fileURLToPath(directory), { recursive: true });
      const database = new DatabaseSync(fileURLToPath(`${directory}/${name}`));
      return {
        execSync: (sql: string) => database.exec(sql),
        runSync: (sql: string, values: (number | Uint8Array | null)[]) =>
          database.prepare(sql).run(...values),
        getAllSync: (sql: string) => database.prepare(sql).all(),
        closeSync: () => database.close(),
      };
    }),
  };
});

/** Faux : comme dans un build Android, où le module natif manque, et où le charger lève une erreur. */
let mockHasSecureStore = false;
const mockSecure = createFakeSecureStore();
const mockLoadSecureStore = jest.fn(() => {
  if (!mockHasSecureStore) throw new Error("Cannot find native module 'ExpoSecureStore'");
  return mockSecure.store;
});
jest.mock('expo-secure-store', () => mockLoadSecureStore());

/** Le vrai : les tests des écrans le remplacent (`support/setup.ts`). */
const { createDiaryVault } = jest.requireActual<typeof import('../src/companion/diary-vault')>(
  '../src/companion/diary-vault',
);

const NOTEBOOK = { notes: { text: 'Une phrase neutre.', writtenOn: '2026-12-25' }, lastConfession: null };
const askForCode = jest.fn(async () => true);
const DIRECTORY = pathToFileURL(join(mockRoot, 'document', 'vault')).href;

beforeEach(() => {
  mockNativeKeys.length = 0;
  askForCode.mockImplementation(async () => true);
});

it('build Android sans le module, même de développement : indisponible, sans charger expo-secure-store ni ouvrir de base', async () => {
  const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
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
  expect(() => createDeviceVault(NOTEBOOK_CONTENT, askForCode)).toThrow(/ExpoSecureStore/);
  const system = jest.replaceProperty(Platform, 'OS', 'ios');
  expect(() => createDeviceVault(NOTEBOOK_CONTENT, askForCode)).toThrow(/ExpoSecureStore/);
  system.restore();
});

describe('app Android compilée, avec le module', () => {
  const android = createFakeDeviceGuard();
  beforeEach(() => {
    mockDeviceGuard = android.guard;
    android.state.key = null;
  });
  afterEach(() => {
    mockDeviceGuard = null;
    rmSync(join(mockRoot, 'document'), { recursive: true, force: true });
  });

  it('écrire, relancer l’app, relire : la clé emballée est dans la base, et expo-secure-store ne se charge pas', async () => {
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    expect(vault.protection).toBe('phoneKey');
    expect(await vault.open()).toEqual({ state: 'empty' });
    expect(openDatabaseSync).not.toHaveBeenCalled();
    expect(await vault.seal(NOTEBOOK)).toEqual({ isKept: true });
    expect(await createDeviceVault(NOTEBOOK_CONTENT, askForCode).open()).toEqual({
      state: 'readable',
      notebook: NOTEBOOK,
      isKeyInOldBackups: false,
    });
    for (const call of jest.mocked(openDatabaseSync).mock.calls) {
      expect(call).toEqual(['vault.db', { useNewConnection: true }, DIRECTORY]);
    }
    expect(android.state.createdKeys).toBe(1);
    expect(mockLoadSecureStore).not.toHaveBeenCalled();
    expect(askForCode).not.toHaveBeenCalled();
  });

  it('build suivant sans le module : le coffre est dit fermé, jamais absent, et rien ne s’écrit', async () => {
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    await vault.open();
    await vault.seal(NOTEBOOK);
    mockDeviceGuard = null;
    jest.mocked(openDatabaseSync).mockClear();
    const closed = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    // « missing » enverrait les notes suivantes en clair dans les préférences.
    expect(closed.protection).not.toBe('missing');
    expect(await closed.open()).toEqual({ state: 'unavailable', code: 'NO_KEEPER' });
    expect(await closed.seal(NOTEBOOK)).toEqual({ isKept: false, code: 'NO_KEEPER' });
    expect(openDatabaseSync).not.toHaveBeenCalled();
    mockDeviceGuard = android.guard;
    expect(await createDeviceVault(NOTEBOOK_CONTENT, askForCode).open()).toMatchObject({
      notebook: NOTEBOOK,
    });
  });

  it('effacer sans le module : les fichiers partent, mais la clé reste, et l’app ne dit pas « effacé »', async () => {
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    await vault.open();
    await vault.seal(NOTEBOOK);
    mockDeviceGuard = null;
    expect(await createDeviceVault(NOTEBOOK_CONTENT, askForCode).erase()).toBe('unfinished');
    expect([android.state.key === null, existsSync(join(mockRoot, 'document', 'vault'))]).toEqual([
      false,
      false,
    ]);
    // Le build suivant, qui a le module, finit.
    mockDeviceGuard = android.guard;
    expect(await createDeviceVault(NOTEBOOK_CONTENT, askForCode).erase()).toBe('erased');
    expect(android.state.key).toBeNull();
  });

  it('coffre qui ne peut même pas se créer : un ancien reste fermé ; sans ancien, tout reste comme avant', async () => {
    const vault = createDeviceVault(DIARY_CONTENT, askForCode);
    await vault.open();
    await vault.seal({ faults: {}, lastConfession: '2026-12-20', notebook: [] });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fail = () =>
      jest.mocked(Expo.requireOptionalNativeModule).mockImplementationOnce(() => {
        throw new Error('panne');
      });
    fail();
    expect(createDiaryVault().protection).not.toBe('missing');
    rmSync(join(mockRoot, 'document'), { recursive: true, force: true });
    fail();
    expect(createDiaryVault().protection).toBe('missing');
    expect(warn.mock.calls).toEqual([['Coffre absent de ce téléphone.'], ['Coffre absent de ce téléphone.']]);
    warn.mockRestore();
  });

  it('effacer détruit la clé du Keystore et tout le dossier', async () => {
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    await vault.open();
    expect(await vault.seal(NOTEBOOK)).toEqual({ isKept: true });
    expect(android.state.key).not.toBeNull();
    expect(await vault.erase()).toBe('erased');
    expect([android.state.key, existsSync(join(mockRoot, 'document', 'vault'))]).toEqual([null, false]);
  });
});

describe('sur iPhone, un carnet entier', () => {
  let system: { restore(): void };
  beforeEach(() => {
    system = jest.replaceProperty(Platform, 'OS', 'ios');
    mockHasSecureStore = true;
    mockSecure.kept.clear();
    mockSecure.state.accesses.length = 0;
  });
  afterEach(() => {
    system.restore();
    rmSync(join(mockRoot, 'document'), { recursive: true, force: true });
  });

  it('écrire, relancer l’app, relire : une seule base, dans son dossier des documents', async () => {
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    expect(vault.protection).toBe('phoneKey');
    expect(await vault.open()).toEqual({ state: 'empty' });
    // Regarder un carnet qui n'existe pas ne crée rien.
    expect(openDatabaseSync).not.toHaveBeenCalled();
    expect(await vault.seal(NOTEBOOK)).toEqual({ isKept: true });
    await vault.close();
    expect(mockSecure.state.accesses).toEqual([mockSecure.store.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY]);
    expect(await createDeviceVault(NOTEBOOK_CONTENT, askForCode).open()).toEqual({
      state: 'readable',
      notebook: NOTEBOOK,
      isKeyInOldBackups: false,
    });
    for (const call of jest.mocked(openDatabaseSync).mock.calls) {
      expect(call).toEqual(['vault.db', { useNewConnection: true }, DIRECTORY]);
    }
    expect(mockNativeKeys.length).toBeGreaterThan(3);
    for (const { bits, isReleased } of mockNativeKeys) expect([bits, isReleased]).toEqual([256, true]);
  });

  it('effacer ôte la clé et tout le dossier, même s’il n’y a rien', async () => {
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    expect(await vault.erase()).toBe('erased');
    await vault.open();
    await vault.seal(NOTEBOOK);
    expect(existsSync(join(mockRoot, 'document', 'vault', 'vault.db'))).toBe(true);
    expect(await vault.erase()).toBe('erased');
    expect(existsSync(join(mockRoot, 'document', 'vault'))).toBe(false);
    expect(mockSecure.kept.size).toBe(0);
  });

  it('l’examen et le cahier passent par le même coffre, et le trousseau dit s’il y a un code', async () => {
    const secrets = { faults: { 'c1.1': { count: 2 } }, lastConfession: '2026-12-20', notebook: [] };
    const vault = createDeviceVault(DIARY_CONTENT);
    await vault.open();
    expect(await vault.seal(secrets)).toEqual({ isKept: true });
    expect([...mockSecure.kept.keys()]).toEqual(['vault']);
    expect(await createDeviceVault(DIARY_CONTENT).open()).toEqual({
      state: 'readable',
      notebook: secrets,
      isKeyInOldBackups: false,
    });
  });

  it('téléphone sans code : la clé prend l’autre classe d’accès, et le carnet le dit', async () => {
    askForCode.mockImplementation(async () => false);
    const vault = createDeviceVault(NOTEBOOK_CONTENT, askForCode);
    await vault.open();
    expect(await vault.seal(NOTEBOOK)).toEqual({ isKept: true });
    expect(mockSecure.state.accesses).toEqual([mockSecure.store.WHEN_UNLOCKED_THIS_DEVICE_ONLY]);
    expect(await vault.open()).toMatchObject({ state: 'readable', isKeyInOldBackups: true });
  });
});

describe('le chiffre d’Expo', () => {
  const KEY = new Uint8Array(32).fill(1);
  const BOUND = new Uint8Array([1, 2]);

  it('sceller : une longueur de nonce, jamais un nonce, et la marque entière', async () => {
    const clear = new Uint8Array(1);
    await deviceCipher.seal(clear, KEY, BOUND);
    expect(AESEncryptionKey.import).toHaveBeenCalledWith(KEY);
    expect(aesEncryptAsync).toHaveBeenCalledWith(clear, expect.anything(), {
      nonce: { length: 12 },
      tagLength: 16,
      additionalData: BOUND,
    });
  });

  it('ouvrir : les mêmes longueurs, et la même donnée liée', async () => {
    const box = await deviceCipher.seal(new Uint8Array([7]), KEY, BOUND);
    expect(await deviceCipher.open(box, KEY, BOUND)).toEqual(new Uint8Array([7]));
    expect(AESSealedData.fromCombined).toHaveBeenCalledWith(box, { ivLength: 12, tagLength: 16 });
    expect(aesDecryptAsync).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      additionalData: BOUND,
    });
  });

  it('un bloc scellé par Android s’ouvre par ce chemin', async () => {
    const [box, key] = [androidBox.box, androidBox.key].map(
      (text) => new Uint8Array(Buffer.from(text, 'base64')),
    ) as [Uint8Array, Uint8Array];
    expect(JSON.parse(await openBox(deviceCipher, key, BOX_FORMAT, box))).toMatchObject({
      lastConfession: null,
    });
  });

  it('la clé native est lâchée, même après une erreur', async () => {
    const wrongBox = new Uint8Array(40);
    await expect(deviceCipher.open(wrongBox, KEY, BOUND)).rejects.toThrow();
    jest.mocked(aesEncryptAsync).mockRejectedValueOnce(new Error('panne'));
    await expect(deviceCipher.seal(wrongBox, KEY, BOUND)).rejects.toThrow('panne');
    expect(await deviceCipher.createKey()).toHaveLength(32);
    expect(mockNativeKeys.map(({ isReleased }) => isReleased)).toEqual([true, true, true]);
  });
});
