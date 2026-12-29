// Le vrai port de la sauvegarde, sur des fichiers simulés : ce qu'il écrit, ce qu'il ôte, et ce qu'il n'ôte jamais.
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';
import type { BackupPort } from '../src/backup/backup-port';

/** Fichiers et dossiers du téléphone simulé, par adresse. */
const mockFiles = new Map<string, string>();
let mockPicked: { uri: string; size: number } | null = null;
/** Dossier choisi, ou ce que lève `expo-file-system` : la personne renonce, ou le choix échoue. */
let mockFolder: string | Error = '';
/** Pannes du téléphone simulé : place qui manque au milieu de l'écriture, dossier qui résiste à l'effacement. */
let mockWriteFailure: Error | null = null;
let mockDeleteFailure: Error | null = null;

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined) }));
jest.mock('expo-file-system', () => {
  class Entry {
    uri: string;
    constructor(...parts: (string | Entry)[]) {
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
  }
  class Directory extends Entry {
    create() {
      if (this.exists) throw new Error('existe déjà');
      mockFiles.set(this.uri, '<dossier>');
    }
    delete() {
      if (mockDeleteFailure !== null) throw mockDeleteFailure;
      for (const uri of [...mockFiles.keys()]) if (uri.startsWith(this.uri)) mockFiles.delete(uri);
    }
    createFile(name: string, type: string) {
      mockFiles.set(`${this.uri}/${name}`, `<vide, ${type}>`);
      return new File(this, name);
    }
    static pickDirectoryAsync = async () => {
      if (typeof mockFolder !== 'string') throw mockFolder;
      return new Directory(mockFolder);
    };
  }
  class File extends Entry {
    size = mockPicked?.size ?? 0;
    writeSync(text: string) {
      mockFiles.set(this.uri, mockWriteFailure === null ? text : text.slice(0, 3));
      if (mockWriteFailure !== null) throw mockWriteFailure;
    }
    text = async () => mockFiles.get(this.uri);
    delete() {
      if (mockDeleteFailure !== null) throw mockDeleteFailure;
      if (!mockFiles.delete(this.uri)) throw new Error('absent');
    }
    static pickFileAsync = async () =>
      mockPicked === null
        ? { result: null, canceled: true }
        : { result: new File(mockPicked.uri), canceled: false };
  }
  return { Directory, File, Paths: { cache: new Directory('file:///cache') } };
});

const { backupPort } = jest.requireActual<{ backupPort: BackupPort }>('../src/backup/backup-port');
const DOCUMENT = 'content://documents/sauvegarde.json';

beforeEach(() => {
  mockFiles.clear();
  mockFiles.set('file:///cache/autre.bin', 'autre');
  mockPicked = null;
  mockWriteFailure = null;
  mockDeleteFailure = null;
});
afterEach(() => jest.restoreAllMocks());

it('écrit une seule copie, dans son dossier du cache, et la donne à la feuille de partage', async () => {
  await backupPort.share('hier.json', 'hier');
  await backupPort.share('aujourdhui.json', 'texte');
  const uri = 'file:///cache/sauvegarde/aujourdhui.json';
  expect(Object.fromEntries(mockFiles)).toEqual({
    'file:///cache/autre.bin': 'autre',
    'file:///cache/sauvegarde': '<dossier>',
    [uri]: 'texte',
  });
  expect(shareAsync).toHaveBeenLastCalledWith(uri, { mimeType: 'application/json', UTI: 'public.json' });
});

it('ôter les copies n’emporte rien d’autre, et passe s’il n’y en a pas', async () => {
  await backupPort.share('hier.json', 'hier');
  backupPort.removeCopies();
  backupPort.removeCopies();
  expect([...mockFiles.keys()]).toEqual(['file:///cache/autre.bin']);
});

it('pendant le partage, la copie sert encore : elle part à la fermeture de la feuille, si on l’a demandé', async () => {
  const uri = 'file:///cache/sauvegarde/s.json';
  const share = async (duringShare: () => void) => {
    let close: () => void = () => undefined;
    jest.mocked(shareAsync).mockReturnValueOnce(new Promise((resolve) => (close = resolve)));
    const sharing = backupPort.share('s.json', 'texte en clair');
    duringShare();
    expect(mockFiles.get(uri)).toBe('texte en clair');
    close();
    await sharing;
  };
  await share(() => backupPort.removeCopies());
  expect([...mockFiles.keys()]).toEqual(['file:///cache/autre.bin']);
  // Rien demandé : l'app choisie lit peut-être encore. Le retour dans Vigilia l'ôtera.
  await share(() => undefined);
  expect(mockFiles.get(uri)).toBe('texte en clair');
});

describe('une création qui échoue ne laisse aucun texte en clair dans le cache', () => {
  const failure = new Error('plus de place');
  const refuseSheet = () => jest.mocked(shareAsync).mockRejectedValueOnce(failure);

  it.each([
    ['la feuille de partage ne s’ouvre pas', refuseSheet],
    ['l’écriture s’arrête au milieu', () => void (mockWriteFailure = failure)],
  ])('%s', async (_case, breakPhone) => {
    breakPhone();
    await expect(backupPort.share('s.json', 'texte en clair')).rejects.toBe(failure);
    expect(Object.fromEntries(mockFiles)).toEqual({ 'file:///cache/autre.bin': 'autre' });
  });

  it('la copie résiste : c’est noté, et l’erreur rendue reste celle de la création', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    refuseSheet();
    mockDeleteFailure = new Error('dossier occupé');
    await expect(backupPort.share('s.json', 'texte en clair')).rejects.toBe(failure);
    expect(warn).toHaveBeenCalledWith(expect.any(String), mockDeleteFailure);
  });
});

describe('Android : dans le dossier choisi', () => {
  const FOLDER = 'content://tree/Documents';
  const cancelled = Object.assign(new Error('cancelled'), { code: 'ERR_PICKER_CANCELLED' });
  beforeEach(() => void (mockFolder = FOLDER));
  const listSaved = () => [...mockFiles].filter(([uri]) => uri.startsWith(FOLDER));

  it('écrit le fichier entier, sans copie dans le cache ; un iPhone n’y a pas droit', async () => {
    expect(backupPort.canSave).toBe(true);
    expect(await backupPort.save('s.json', 'texte')).toBe(true);
    expect(Object.fromEntries(mockFiles)).toEqual({
      'file:///cache/autre.bin': 'autre',
      [`${FOLDER}/s.json`]: 'texte',
    });
    jest.replaceProperty(Platform, 'OS', 'ios');
    expect(backupPort.canSave).toBe(false);
  });

  it('renoncer n’écrit rien ; un choix qui échoue se dit', async () => {
    mockFolder = cancelled;
    expect(await backupPort.save('s.json', 'texte')).toBe(false);
    mockFolder = new Error('aucune app de fichiers');
    await expect(backupPort.save('s.json', 'texte')).rejects.toBe(mockFolder);
    expect(listSaved()).toEqual([]);
  });

  it('une écriture coupée ne laisse pas de faux fichier ; s’il résiste, c’est noté', async () => {
    mockWriteFailure = new Error('plus de place');
    await expect(backupPort.save('s.json', 'texte')).rejects.toBe(mockWriteFailure);
    expect(listSaved()).toEqual([]);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockDeleteFailure = new Error('dossier occupé');
    await expect(backupPort.save('s.json', 'texte')).rejects.toBe(mockWriteFailure);
    expect(warn).toHaveBeenCalledWith(expect.any(String), mockDeleteFailure);
  });
});

it('une taille de 0 n’est pas connue ; renoncer rend « null »', async () => {
  expect(await backupPort.pick()).toBeNull();
  mockPicked = { uri: DOCUMENT, size: 0 };
  expect((await backupPort.pick())?.byteCount).toBeNull();
  mockPicked = { uri: DOCUMENT, size: 2048 };
  expect((await backupPort.pick())?.byteCount).toBe(2048);
});

it('Android : le fichier choisi est celui de la personne, l’app ne l’efface jamais', async () => {
  mockFiles.set(DOCUMENT, 'texte');
  mockPicked = { uri: DOCUMENT, size: 5 };
  const file = await backupPort.pick();
  expect(await file?.readText()).toBe('texte');
  file?.discardCopy();
  expect(mockFiles.get(DOCUMENT)).toBe('texte');
});

it('iOS : la copie que le téléphone a faite pour l’app s’efface ; un refus ne gêne pas', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockFiles.set('file:///tmp/copie.json', 'texte');
  mockPicked = { uri: 'file:///tmp/copie.json', size: 5 };
  const file = await backupPort.pick();
  file?.discardCopy();
  expect(mockFiles.has('file:///tmp/copie.json')).toBe(false);
  file?.discardCopy();
  expect(warn).toHaveBeenCalledTimes(1);
});
