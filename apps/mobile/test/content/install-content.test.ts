// Installation de la base sur un téléphone simulé : chemin normal, place, fichier faux, coupure à chaque
// étape, version précédente.
import { describe, expect, test, vi } from 'vitest';
import {
  installContent,
  openInstalledContent,
  openPreviousVersion,
  readDatabaseSize,
  removePreviousVersions,
} from '../../src/content/install-content.ts';
import {
  computeMd5,
  FakePhone,
  makeDatabaseFile,
  MEGABYTE,
  PowerCut,
  type PhoneOptions,
} from './fake-phone.ts';

const NEW = makeDatabaseFile(1);
const OLD = makeDatabaseFile(2);
const OLD_NAME = `contenu-${computeMd5(OLD)}.db`;
const SEARCH_INDEX = 'recherche-0123456789ab-v1.db.partiel';

const createPhone = (options: Partial<PhoneOptions> = {}) => new FakePhone({ embedded: NEW, ...options });
const install = (phone: FakePhone) => installContent(phone.ports, () => undefined);

describe('readDatabaseSize', () => {
  test("lit la taille dans l'en-tête", () => {
    expect(readDatabaseSize(makeDatabaseFile(0, 7))).toBe(7 * 512);
  });

  test('une page de 65 536 octets est écrite « 1 »', () => {
    const file = makeDatabaseFile(0);
    new DataView(file.buffer).setUint16(16, 1);
    expect(readDatabaseSize(file)).toBe(4 * 65_536);
  });

  test('lit une partie de tableau à sa place', () => {
    const shifted = new Uint8Array(612);
    shifted.set(makeDatabaseFile(0, 1), 100);
    expect(readDatabaseSize(shifted.subarray(100))).toBe(512);
  });

  test("ne dit rien d'un autre fichier, ni d'un en-tête incomplet", () => {
    expect(readDatabaseSize(new Uint8Array(200))).toBeNull();
    expect(readDatabaseSize(makeDatabaseFile(0).slice(0, 99))).toBeNull();
  });
});

describe('installation normale', () => {
  test('la base est contrôlée avant de recevoir son nom, puis ouverte', async () => {
    const phone = createPhone();
    const outcome = await install(phone);
    expect(outcome.content?.fingerprint).toBe(phone.currentName);
    expect([...phone.files]).toEqual([[phone.currentName, NEW]]);
    expect(phone.actions).toEqual([
      'prepare',
      'fetch',
      'fetch, seconde moitié',
      'moveTo',
      'digest',
      'rename',
      `open ${phone.currentName}`,
    ]);
  });

  test('sans cache (app iOS), la base est copiée depuis le paquet', async () => {
    const phone = createPhone({ isBundled: true });
    expect((await install(phone)).failure).toBeNull();
    expect([...phone.files]).toEqual([[phone.currentName, NEW]]);
  });

  test('au démarrage suivant, elle s’ouvre sans rien réinstaller', async () => {
    const phone = createPhone();
    expect(openInstalledContent(phone.ports)).toBeNull();
    await install(phone);
    phone.restart();
    expect(openInstalledContent(phone.ports)?.fingerprint).toBe(phone.currentName);
    expect(phone.actions).toEqual([`open ${phone.currentName}`]);
  });

  test('la progression donne les octets reçus, et le total lu dans l’en-tête', async () => {
    vi.useFakeTimers();
    const phone = createPhone();
    const { embedded } = phone.ports;
    const steps = [new Uint8Array(40), NEW.slice(0, 1000), NEW];
    const slowPorts = {
      ...phone.ports,
      embedded: {
        ...embedded,
        async fetch() {
          // La première mesure tombe avant que le fichier existe : rien n'est annoncé.
          await vi.advanceTimersByTimeAsync(100);
          for (const step of steps) {
            phone.cached = step;
            await vi.advanceTimersByTimeAsync(100);
          }
        },
      },
    };
    const onProgress = vi.fn();
    await installContent(slowPorts, onProgress);
    expect(onProgress.mock.calls).toEqual([
      [40, null],
      [1000, 2048],
      [2048, 2048],
      [2048, 2048],
    ]);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });
});

describe('place insuffisante', () => {
  test('rien n’est copié, et la place à libérer est arrondie au-dessus', async () => {
    const phone = createPhone({ freeBytes: 12.3 * MEGABYTE });
    const { failure } = await install(phone);
    expect(failure).toMatchObject({ reason: 'no-space', missingMegabytes: 18 });
    expect(phone.actions).not.toContain('fetch');
    expect(phone.files.size).toBe(0);
  });

  test('ce que le cache a déjà reçu compte comme de la place', async () => {
    const phone = createPhone({ freeBytes: 30 * MEGABYTE });
    phone.cached = NEW;
    expect((await install(phone)).failure).toBeNull();
  });

  test('téléphone plein pendant la copie : la cause est la place, et le cache la rend', async () => {
    const phone = createPhone();
    phone.ports.embedded.fetch = async () => {
      phone.cached = NEW.slice(0, 1024);
      phone.freeBytes = 1.5 * MEGABYTE;
      throw new Error('write failed: ENOSPC');
    };
    const { failure } = await install(phone);
    expect(failure).toMatchObject({ reason: 'no-space', missingMegabytes: 29 });
    expect(failure?.detail).toContain('ENOSPC');
    expect(phone.cached).toBeNull();
  });

  test('assez de place, mais une copie en échec : ce n’est pas la place', async () => {
    const phone = createPhone();
    phone.ports.embedded.fetch = async () => {
      throw new Error('Unable to download asset');
    };
    expect((await install(phone)).failure).toMatchObject({ reason: 'unreadable' });
  });
});

describe('fichier faux', () => {
  test.each([
    ['tronqué', NEW.slice(0, 1024)],
    ['au contenu changé', makeDatabaseFile(3)],
  ])('un fichier %s est refusé, sans rien laisser', async (_label, delivered) => {
    const phone = createPhone();
    phone.delivered = delivered;
    const { failure } = await install(phone);
    expect(failure?.reason).toBe('damaged');
    expect(failure?.detail).toContain(computeMd5(delivered));
    expect(failure?.detail).toContain(phone.ports.embedded.md5);
    expect(phone.files.size).toBe(0);
    expect(phone.cached).toBeNull();
    // « Réessayer » suffit si le fichier arrive entier.
    phone.delivered = NEW;
    expect((await install(phone)).failure).toBeNull();
  });

  test.each([
    ['tronquée', NEW.slice(0, 1024)],
    ['de la bonne taille mais abîmée', makeDatabaseFile(3)],
  ])('une base installée %s est remplacée', async (_label, damaged) => {
    const phone = createPhone();
    phone.files.set(phone.currentName, damaged);
    phone.onOpen = (name) => {
      if (phone.files.get(name) !== NEW) throw new Error('database disk image is malformed');
    };
    expect(openInstalledContent(phone.ports)).toBeNull();
    expect((await install(phone)).failure).toBeNull();
    expect(phone.files.get(phone.currentName)).toBe(NEW);
  });

  test('une base intacte qui ne s’ouvre pas n’est pas recopiée : le détail dit pourquoi', async () => {
    const phone = createPhone({ files: { [`contenu-${computeMd5(NEW)}.db`]: NEW } });
    phone.onOpen = () => {
      throw new Error('Base refusée.', { cause: new Error('unable to open database file') });
    };
    const { failure } = await install(phone);
    expect(failure?.reason).toBe('unreadable');
    expect(failure?.detail).toContain('Base refusée.\nunable to open database file');
    expect(phone.actions).not.toContain('fetch');
    expect(phone.files.get(phone.currentName)).toBe(NEW);
  });
});

describe.each([
  ['par le cache', false],
  ['depuis le paquet', true],
])('coupure, base reçue %s', (_label, isBundled) => {
  test('à chaque étape, la reprise aboutit et rien d’incomplet ne porte le nom final', async () => {
    const files = { [OLD_NAME]: OLD, [SEARCH_INDEX]: OLD };
    const reference = createPhone({ isBundled, files });
    await install(reference);
    const stepCount = reference.actions.length;
    expect(stepCount).toBe(7);

    for (let step = 1; step <= stepCount; step += 1) {
      const phone = createPhone({ isBundled, files });
      phone.cutBefore = step;
      await expect(install(phone), `coupure ${step}`).rejects.toThrow(PowerCut);
      // Avant la fin, la version précédente est toujours là ; le nom final, lui, vaut contrôle.
      expect(phone.files.get(OLD_NAME)).toBe(OLD);
      expect([undefined, NEW]).toContain(phone.files.get(phone.currentName));

      phone.restart();
      expect((await install(phone)).failure, `reprise ${step}`).toBeNull();
      expect(new Set(phone.files.keys())).toEqual(new Set([OLD_NAME, SEARCH_INDEX, phone.currentName]));
      expect(phone.files.get(phone.currentName)).toEqual(NEW);
    }
  });
});

describe('versions précédentes', () => {
  test('la première lisible sert ; tronquée ou refusée, elle est passée', () => {
    const truncated = `contenu-${'a'.repeat(32)}.db`;
    const refused = `contenu-${'b'.repeat(32)}.db`;
    const phone = createPhone({
      files: { [SEARCH_INDEX]: OLD, [truncated]: OLD.slice(0, 600), [refused]: OLD, [OLD_NAME]: OLD },
    });
    phone.onOpen = (name) => {
      if (name === refused) throw new Error('Base de contenu au schéma 1, attendu : 2.');
    };
    expect(openPreviousVersion(phone.ports)?.fingerprint).toBe(OLD_NAME);
  });

  test('la base livrée n’est pas une version précédente', () => {
    const phone = createPhone();
    phone.files.set(phone.currentName, NEW);
    expect(openPreviousVersion(phone.ports)).toBeNull();
  });

  test('le ménage n’ôte que les autres bases de contenu', () => {
    const others = { [SEARCH_INDEX]: OLD, 'recherche-0123456789ab-v1.db': OLD, 'notes.txt': OLD };
    const phone = createPhone({ files: { ...others, [OLD_NAME]: OLD } });
    phone.files.set(phone.currentName, NEW);
    removePreviousVersions(phone.ports);
    expect([...phone.files.keys()]).toEqual([...Object.keys(others), phone.currentName]);
  });
});
