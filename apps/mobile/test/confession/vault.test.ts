// Le coffre entier, sur un téléphone simulé : vrai AES-GCM et vrai SQLite, ceux de Node. Phrases neutres seulement.
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EMPTY_NOTEBOOK, MAX_NOTEBOOK_BYTES, type Notebook } from '../../src/confession/notebook.ts';
import { sealText, type VaultCipher } from '../../src/confession/sealed-box.ts';
import type { KeyKeeper, Vault } from '../../src/confession/vault-port.ts';
import {
  advanceSession,
  CLOSED_SESSION,
  SEAL_LIMIT_MS,
  type SessionEvent,
} from '../../src/confession/vault-session.ts';
import { CHECK_LIMIT_MS, createMissingVault, READ_LIMIT_MS } from '../../src/confession/vault.ts';
import { createFakePhone, LEAK, phoneError, type FakePhone } from './fake-phone.ts';
import { nodeCipher } from './node-cipher.ts';

vi.mock(
  '../../src/confession/owner-choices.ts',
  async () => (await import('./tested-choices.ts')).TESTED_CHOICES,
);

const write = (text: string): Notebook => ({
  notes: { text, writtenOn: '2026-12-25' },
  lastConfession: null,
});
const FIRST = write('Une phrase neutre, accentuée : œ ✠ 🕯.');
const SECOND = write('Une autre phrase neutre.');
const KEPT = { isKept: true };
const readable = (notebook: Notebook, isKeyInOldBackups = false) => ({
  state: 'readable',
  notebook,
  isKeyInOldBackups,
});

let phone: FakePhone;
beforeEach(() => void (phone = createFakePhone()));
afterEach(() => {
  vi.useRealTimers();
  expect(phone.countOpen()).toBe(0);
  phone.remove();
});

/** Ouvre, écrit, ferme : l'app a servi. */
async function writeOnce(notebook: Notebook, vault = phone.start()): Promise<Vault> {
  await vault.open();
  expect(await vault.seal(notebook)).toEqual(KEPT);
  await vault.close();
  return vault;
}
/** L'app relancée : elle ouvre, et ferme sans attendre. */
async function reopen() {
  const vault = phone.start();
  const reading = vault.open();
  await vault.close();
  return reading;
}
const readEntry = () => JSON.parse(phone.kept.get('vault')?.value ?? 'null') as Record<string, unknown>;
const editEntry = (changes: Record<string, unknown>) =>
  phone.kept.set('vault', { value: JSON.stringify({ ...readEntry(), ...changes }), keychainAccessible: 3 });

/** Un chiffre qui montre chaque clé qu'il reçoit. */
function spyOnKeys() {
  const keys: Uint8Array[] = [];
  const cipher: VaultCipher = {
    ...nodeCipher,
    open: (box, key, bound) => {
      keys.push(key);
      return nodeCipher.open(box, key, bound);
    },
  };
  return { keys, cipher };
}
const isWiped = (key: Uint8Array | undefined) => key?.every((byte) => byte === 0) ?? false;
const NEVER = new Promise<never>(() => {});

/** Attente à la main : la réponse ne part qu'à `release`. */
function createGate() {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { gate, release: () => release() };
}

describe('aller et retour', () => {
  test('les notes reviennent après un arrêt de l’app, au caractère près', async () => {
    await writeOnce(FIRST);
    expect(await reopen()).toEqual(readable(FIRST));
  });

  test('deux écritures de suite : la dernière reste, avec la même clé', async () => {
    const vault = phone.start();
    await vault.open();
    const answers = [vault.seal(FIRST), vault.seal(SECOND)];
    expect(await Promise.all(answers)).toEqual([KEPT, KEPT]);
    const { key } = readEntry();
    await vault.seal(FIRST);
    await vault.seal(SECOND);
    expect(readEntry().key).toBe(key);
    expect(phone.state.accesses).toHaveLength(1);
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test('une page à la limite se garde ; un octet de plus est refusé, et l’ancienne reste', async () => {
    const empty = JSON.stringify(write('')).length;
    const full = write('a'.repeat(MAX_NOTEBOOK_BYTES - empty));
    await writeOnce(full);
    expect(await reopen()).toEqual(readable(full));
    const vault = phone.start();
    await vault.open();
    const longer = write('a'.repeat(MAX_NOTEBOOK_BYTES - empty + 1));
    expect(await vault.seal(longer)).toEqual({ isKept: false, code: 'TOO_LARGE' });
    expect(await reopen()).toEqual(readable(full));
  });

  test('le jour de la confession seul, sans une note : gardé pour de bon, première écriture comprise', async () => {
    const day: Notebook = { notes: null, lastConfession: '2026-12-25' };
    await writeOnce(day);
    expect(await reopen()).toEqual(readable(day));
  });

  test('une page vidée : la taille du fichier ne dit plus ce qu’elle a tenu', async () => {
    await writeOnce(FIRST);
    const size = phone.bytes()?.length;
    await writeOnce(write('a'.repeat(60_000)));
    expect(phone.bytes()?.length).toBeGreaterThan(60_000);
    await writeOnce(EMPTY_NOTEBOOK);
    expect(phone.bytes()?.length).toBe(size);
  });

  test('le fichier ne contient ni le texte ni la clé', async () => {
    await writeOnce(FIRST);
    const file = phone.bytes() ?? Buffer.alloc(0);
    expect(file.length).toBeGreaterThan(4_096);
    expect(file.includes('phrase')).toBe(false);
    expect(file.includes('writtenOn')).toBe(false);
    const key = String(readEntry().key);
    expect(Buffer.from(key, 'base64')).toHaveLength(32);
    expect(file.includes(key)).toBe(false);
    expect(file.includes(Buffer.from(key, 'base64'))).toBe(false);
  });
});

describe('aucune trace avant la première note', () => {
  test('regarder le verrou, ouvrir, écrire une page vide, fermer : rien n’est créé', async () => {
    const vault = phone.start();
    expect(await vault.readLock()).toBe('unset');
    expect(await vault.open()).toEqual({ state: 'empty' });
    expect(await vault.seal(EMPTY_NOTEBOOK)).toEqual(KEPT);
    expect(await vault.setLock(false)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    await vault.close();
    expect(phone.list()).toBeNull();
    expect(phone.kept.size).toBe(0);
  });

  test('une page vidée après une note se garde : l’ancienne ne revient pas', async () => {
    await writeOnce(FIRST);
    await writeOnce(EMPTY_NOTEBOOK);
    expect(await reopen()).toEqual(readable(EMPTY_NOTEBOOK));
  });
});

describe('tableau de la section 6', () => {
  /** Ligne de la base : présente, absente, d'un autre format, abîmée, ou bien scellée avec un contenu inattendu. */
  type Base = 'present' | 'absent' | 'cut' | 'format' | 'newer' | 'content' | 'failed' | 'notADatabase';
  type Key = 'read' | 'absent' | 'failed' | 'malformed' | 'newer' | 'other';

  async function arrange(key: Key, base: Base): Promise<void> {
    await writeOnce(FIRST);
    const change = (sql: string, ...values: (number | Uint8Array)[]) => {
      const database = new DatabaseSync(phone.path);
      database.prepare(sql).run(...values);
      database.close();
    };
    if (base === 'absent') change('DELETE FROM vault');
    if (base === 'cut') change('UPDATE vault SET box = zeroblob(length(box))');
    if (base === 'format') change('UPDATE vault SET format = 0');
    if (base === 'newer') change('UPDATE vault SET format = 2');
    if (base === 'content') {
      const bytes = new Uint8Array(Buffer.from(String(readEntry().key), 'base64'));
      change('UPDATE vault SET box = ?', await sealText(nodeCipher, bytes, '{"notes":7}'));
    }
    if (base === 'notADatabase') phone.damageFile();
    if (base === 'failed') phone.failing.sql = 'open';
    if (key === 'absent') phone.kept.clear();
    if (key === 'failed') phone.state.readFails = true;
    if (key === 'malformed') phone.kept.set('vault', { value: '{}', keychainAccessible: 3 });
    if (key === 'newer') editEntry({ format: 2 });
    if (key === 'other') editEntry({ key: randomBytes(32).toString('base64') });
  }

  test.each<[Key, Base, string, string | undefined]>([
    ['read', 'present', 'readable', undefined],
    ['absent', 'absent', 'empty', undefined],
    ['read', 'absent', 'empty', undefined],
    ['malformed', 'absent', 'empty', undefined],
    ['absent', 'present', 'keyLost', 'KEY_ABSENT'],
    ['absent', 'cut', 'keyLost', 'KEY_ABSENT'],
    ['read', 'cut', 'damaged', 'BOX_REFUSED'],
    ['other', 'present', 'damaged', 'BOX_REFUSED'],
    ['read', 'format', 'damaged', 'BOX_FORMAT'],
    ['absent', 'format', 'damaged', 'BOX_FORMAT'],
    // Écrit par une version plus récente de l'app : jamais « effacer », même si la clé semble manquer.
    ['read', 'newer', 'unavailable', 'NEWER_FORMAT'],
    ['absent', 'newer', 'unavailable', 'NEWER_FORMAT'],
    ['newer', 'present', 'unavailable', 'NEWER_FORMAT'],
    ['newer', 'newer', 'unavailable', 'NEWER_FORMAT'],
    ['read', 'content', 'damaged', 'BOX_CONTENT'],
    ['read', 'notADatabase', 'damaged', 'BASE_BROKEN'],
    ['absent', 'notADatabase', 'damaged', 'BASE_BROKEN'],
    ['malformed', 'present', 'damaged', 'KEY_FORM'],
    ['failed', 'present', 'unavailable', 'KEY_UNREAD'],
    ['failed', 'absent', 'unavailable', 'KEY_UNREAD'],
    ['failed', 'cut', 'unavailable', 'KEY_UNREAD'],
    ['failed', 'notADatabase', 'unavailable', 'KEY_UNREAD'],
    ['read', 'failed', 'unavailable', 'BASE_UNREAD'],
    ['absent', 'failed', 'unavailable', 'BASE_UNREAD'],
    ['failed', 'failed', 'unavailable', 'KEY_UNREAD'],
  ])('clé « %s », base « %s » : %s (%s)', async (key, base, state, code) => {
    await arrange(key, base);
    const before = phone.snapshot();
    const vault = phone.start();
    const reading = await vault.open();
    expect(reading.state).toBe(state);
    expect('code' in reading ? reading.code : undefined).toBe(code);

    // Lire n'efface et n'écrit rien. Écrire quand le carnet ne s'est pas ouvert non plus : aucune clé neuve.
    expect(phone.snapshot()).toEqual(before);
    if (state === 'readable' || state === 'empty') return;
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    expect(await vault.setLock(false)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    expect(phone.snapshot()).toEqual(before);
  });

  test('le téléphone dit que le fichier n’existe pas, à tort : aucune clé neuve, et les notes reviennent', async () => {
    await writeOnce(FIRST);
    const before = phone.snapshot();
    phone.failing.hidesFile = true;
    const vault = phone.start();
    expect(await vault.open()).toEqual({ state: 'empty' });
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'BASE_NOT_EMPTY' });
    await vault.close();
    phone.failing.hidesFile = false;
    expect(phone.snapshot()).toEqual(before);
    expect(await reopen()).toEqual(readable(FIRST));
  });

  test('clé seule, après une réinstallation : la première note la remplace par une neuve', async () => {
    await arrange('read', 'absent');
    editEntry({ isLockOn: false });
    const old = readEntry().key;
    expect(await phone.start().readLock()).toBe('unset');
    await writeOnce(SECOND);
    expect(readEntry().key).not.toBe(old);
    expect(readEntry().isLockOn).toBe(true);
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test('le téléphone perd la clé, carnet encore ouvert : rouvrir ne garde pas l’ancienne en mémoire', async () => {
    await writeOnce(FIRST);
    const vault = phone.start();
    await vault.open();
    phone.kept.clear();
    expect(await vault.open()).toMatchObject({ state: 'keyLost' });
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
  });

  test('une panne passe : « Réessayer » rend les notes', async () => {
    await arrange('failed', 'present');
    const vault = phone.start();
    expect(await vault.open()).toMatchObject({ state: 'unavailable' });
    phone.state.readFails = false;
    expect(await vault.open()).toEqual(readable(FIRST));
  });

  test('un chiffre en panne n’est pas un carnet abîmé', async () => {
    await writeOnce(FIRST);
    const broken: VaultCipher = {
      ...nodeCipher,
      seal: () => Promise.reject(phoneError()),
      open: () => Promise.reject(phoneError()),
    };
    expect(await phone.start({ cipher: broken }).open()).toEqual({ state: 'unavailable', code: 'CIPHER' });
  });

  test('une ligne apparue depuis l’ouverture d’une page vide : aucune clé neuve', async () => {
    const vault = phone.start();
    expect(await vault.open()).toEqual({ state: 'empty' });
    await writeOnce(FIRST);
    const before = phone.snapshot();
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'BASE_NOT_EMPTY' });
    expect(phone.snapshot()).toEqual(before);
    // Une ligne qu'on ne sait pas lire non plus.
    phone.failing.sql = 'open';
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'BASE_UNREAD' });
    phone.failing.sql = null;
    phone.damageFile();
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'BASE_BROKEN' });
    expect(phone.kept.size).toBe(1);
    expect(phone.snapshot().key).toBe(before.key);
  });
});

describe('panne à chaque étape', () => {
  type Defect = readonly [name: string, code: string, breakIt: () => void];
  const fail = (method: keyof VaultCipher) => () =>
    void vi.spyOn(cipher, method).mockRejectedValue(phoneError());
  const cipher = { ...nodeCipher };
  const cipherDefects: Defect[] = [
    ['sceller', 'CIPHER', fail('seal')],
    ['rouvrir ce qui vient d’être scellé', 'CIPHER', fail('open')],
  ];
  const keyDefects: Defect[] = [
    ['lire le code du téléphone et la clé', 'KEY_UNKEPT', () => (phone.state.readFails = true)],
    ['écrire la clé', 'KEY_UNKEPT', () => (phone.state.writeFails = true)],
    ['clé écrite autrement', 'KEY_UNKEPT', () => (phone.state.writesWrong = true)],
    ['clé oubliée', 'KEY_UNKEPT', () => (phone.state.forgetsWrites = true)],
  ];
  const failSql = (sql: string): Defect => [
    `base, ${sql}`,
    'BASE_UNWRITTEN',
    () => (phone.failing.sql = sql),
  ];
  const baseDefects = ['secure_delete', 'BEGIN', 'CREATE TABLE', 'INSERT', 'COMMIT'].map(failSql);
  const repair = () => {
    vi.restoreAllMocks();
    Object.assign(cipher, nodeCipher);
    phone.failing.sql = null;
    Object.assign(phone.state, {
      readFails: false,
      writeFails: false,
      writesWrong: false,
      forgetsWrites: false,
    });
  };
  afterEach(repair);

  test.each<Defect>([
    ['tirer la clé', 'CIPHER', fail('createKey')],
    [
      'clé trop courte',
      'CIPHER',
      () => void vi.spyOn(cipher, 'createKey').mockResolvedValue(new Uint8Array(16)),
    ],
    ...cipherDefects,
    ...keyDefects,
    ['ouvrir la base', 'BASE_UNREAD', () => (phone.failing.sql = 'open')],
    failSql('auto_vacuum'),
    ...baseDefects,
  ])(
    'première note, %s : elle n’est pas gardée, rien ne reste de lisible, et la suivante passe',
    async (...defect) => {
      const [, code, breakIt] = defect;
      const vault = phone.start({ cipher });
      await vault.open();
      breakIt();
      expect(await vault.seal(FIRST)).toEqual({ isKept: false, code });
      repair();
      // L'app s'arrête là : au pire une clé seule.
      expect(await reopen()).toEqual({ state: 'empty' });
      // Elle ne s'arrête pas : la note suivante se garde, clé comprise.
      expect(await vault.seal(SECOND)).toEqual(KEPT);
      expect(await reopen()).toEqual(readable(SECOND));
    },
  );

  test.each<Defect>([
    ...cipherDefects,
    ['ouvrir la base', 'BASE_UNWRITTEN', () => (phone.failing.sql = 'open')],
    ...baseDefects,
  ])('note suivante, %s : l’ancienne reste', async (...defect) => {
    const [, code, breakIt] = defect;
    await writeOnce(FIRST);
    const vault = phone.start({ cipher });
    await vault.open();
    breakIt();
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code });
    repair();
    expect(await reopen()).toEqual(readable(FIRST));
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test.each<Defect>([keyDefects[1] as Defect, keyDefects[3] as Defect])(
    'verrou, %s : le réglage ne change pas, et les notes se gardent toujours',
    async (...defect) => {
      const [, code, breakIt] = defect;
      await writeOnce(FIRST);
      const vault = phone.start({ cipher });
      await vault.open();
      breakIt();
      expect(await vault.setLock(false)).toEqual({ isKept: false, code });
      expect(await phone.start().readLock()).toBe('on');
      // La clé gardée est la bonne : ne pas pouvoir changer le verrou n'empêche pas d'écrire.
      expect(await vault.seal(SECOND)).toEqual(KEPT);
      repair();
      expect(await reopen()).toEqual(readable(SECOND));
      expect(await vault.setLock(false)).toEqual(KEPT);
      expect(await phone.start().readLock()).toBe('off');
    },
  );

  test('verrou écrit, mais relu en panne un instant : l’app dit ce que le téléphone garde', async () => {
    const vault = await writeOnce(FIRST);
    for (const [isOn, lock] of [
      [false, 'off'],
      [true, 'on'],
    ] as const) {
      await vault.open();
      const read = vi.spyOn(phone.store, 'getItemAsync').mockRejectedValueOnce(phoneError());
      expect(await vault.setLock(isOn)).toEqual(KEPT);
      expect(read).toHaveBeenCalledTimes(2);
      await vault.close();
      read.mockRestore();
      expect(await phone.start().readLock()).toBe(lock);
    }
    expect(await reopen()).toEqual(readable(FIRST));
  });

  test('verrou, clé écrite autrement : la note suivante la remet, avec le réglage d’avant', async () => {
    await writeOnce(FIRST);
    const vault = phone.start({ cipher });
    await vault.open();
    phone.state.replacesWrites = '{}';
    expect(await vault.setLock(false)).toEqual({ isKept: false, code: 'KEY_UNKEPT' });
    phone.state.replacesWrites = null;
    expect(await reopen()).toMatchObject({ state: 'damaged', code: 'KEY_FORM' });
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await reopen()).toEqual(readable(SECOND));
    expect(await phone.start().readLock()).toBe('on');
  });
});

test('verrou, une autre clé écrite à la place : elle ne passe pas pour la bonne, et la note suivante remet celle-ci', async () => {
  await writeOnce(FIRST);
  const vault = phone.start();
  await vault.open();
  phone.state.replacesWrites = JSON.stringify({ ...readEntry(), key: randomBytes(32).toString('base64') });
  expect(await vault.setLock(false)).toEqual({ isKept: false, code: 'KEY_UNKEPT' });
  phone.state.replacesWrites = null;
  expect(await vault.seal(SECOND)).toEqual(KEPT);
  expect(await reopen()).toEqual(readable(SECOND));
});

describe('verrou', () => {
  test('allumé à la première note, éteint, rallumé : il survit à l’arrêt et à la note suivante', async () => {
    const vault = await writeOnce(FIRST);
    expect(await vault.readLock()).toBe('on');
    for (const [isOn, lock] of [
      [false, 'off'],
      [true, 'on'],
      [false, 'off'],
    ] as const) {
      await vault.open();
      expect(await vault.setLock(isOn)).toEqual(KEPT);
      expect(await vault.seal(SECOND)).toEqual(KEPT);
      await vault.close();
      expect(await phone.start().readLock()).toBe(lock);
      expect(await reopen()).toEqual(readable(SECOND));
    }
  });

  test('ne se lit pas : clé en panne, clé absente, base en panne, entrée abîmée', async () => {
    await writeOnce(FIRST);
    const vault = phone.start();
    phone.state.readFails = true;
    expect(await vault.readLock()).toBe('unreadable');
    phone.state.readFails = false;
    phone.failing.sql = 'open';
    expect(await vault.readLock()).toBe('unreadable');
    phone.failing.sql = null;
    editEntry({ isLockOn: 'off' });
    expect(await vault.readLock()).toBe('unreadable');
    phone.kept.clear();
    expect(await vault.readLock()).toBe('unreadable');
  });

  test('le lire n’ouvre pas le carnet', async () => {
    const vault = await writeOnce(FIRST);
    await vault.readLock();
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    expect(await reopen()).toEqual(readable(FIRST));
  });
});

describe('la clé disparaît du téléphone, carnet ouvert (code de l’iPhone ôté)', () => {
  test.each<[string, () => void]>([
    ['ôtée', () => phone.kept.clear()],
    ['abîmée', () => void phone.kept.set('vault', { value: '{}', keychainAccessible: 3 })],
    ['remplacée par une autre', () => void editEntry({ key: randomBytes(32).toString('base64') })],
  ])('%s : la note suivante la remet, avec son verrou, et tout se relit', async (_, lose) => {
    const vault = await writeOnce(FIRST);
    await vault.open();
    await vault.setLock(false);
    const { key } = readEntry();
    lose();
    phone.state.hasPhoneCode = false;
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    await vault.close();
    expect(readEntry()).toMatchObject({ key, isLockOn: false, inBackups: 'now' });
    expect(phone.kept.get('vault')?.keychainAccessible).toBe(6);
    expect(await reopen()).toEqual(readable(SECOND, true));
  });

  test('le téléphone ne peut pas la remettre : la note n’est pas dite gardée', async () => {
    const vault = await writeOnce(FIRST);
    await vault.open();
    phone.kept.clear();
    phone.state.writeFails = true;
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'KEY_UNKEPT' });
    phone.state.writeFails = false;
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test('ne pas pouvoir la regarder n’empêche pas d’écrire, et ne la récrit pas', async () => {
    const vault = await writeOnce(FIRST);
    await vault.open();
    phone.state.readFails = true;
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    phone.state.readFails = false;
    expect(phone.state.accesses).toEqual([3]);
    expect(await reopen()).toEqual(readable(SECOND));
  });
});

describe('iPhone sans code à la première note, code posé ensuite', () => {
  test('ouvrir puis fermer sans attendre : la clé, déjà oubliée, ne se récrit pas à zéro', async () => {
    phone.state.hasPhoneCode = false;
    await writeOnce(FIRST);
    phone.state.hasPhoneCode = true;
    const before = phone.snapshot();
    expect(await reopen()).toEqual(readable(FIRST, true));
    expect(phone.snapshot()).toEqual(before);
    expect(await reopen()).toEqual(readable(FIRST, true));
  });

  test.each([
    [true, 'on'],
    [false, 'off'],
  ] as const)('la récriture garde le verrou de la personne (allumé : %s)', async (isOn, lock) => {
    phone.state.hasPhoneCode = false;
    const vault = await writeOnce(FIRST);
    await vault.open();
    await vault.setLock(isOn);
    await vault.close();
    phone.state.hasPhoneCode = true;
    await vault.open();
    // Laisse passer la récriture, puis ferme.
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    await vault.close();
    expect(readEntry().inBackups).toBe('before');
    expect(await phone.start().readLock()).toBe(lock);
  });

  test('la même clé se récrit hors des sauvegardes, et l’app retient qu’une ancienne a pu l’emporter', async () => {
    phone.state.hasPhoneCode = false;
    await writeOnce(FIRST);
    expect(phone.kept.get('vault')?.keychainAccessible).toBe(6);
    expect(await reopen()).toEqual(readable(FIRST, true));
    expect(phone.state.accesses).toEqual([6]);

    phone.state.hasPhoneCode = true;
    const { key } = readEntry();
    const vault = phone.start();
    expect(await vault.open()).toEqual(readable(FIRST, true));
    await vault.close();
    expect(phone.state.accesses).toEqual([6, 3]);
    expect(phone.kept.get('vault')?.keychainAccessible).toBe(3);
    expect(readEntry()).toMatchObject({ key, inBackups: 'before' });

    // Fait une fois pour toutes ; et la trace reste, même après d'autres notes.
    await writeOnce(SECOND);
    expect(phone.state.accesses).toEqual([6, 3]);
    expect(await reopen()).toEqual(readable(SECOND, true));
  });

  test('clé écrite avec un code : aucune sauvegarde ne l’a, et rien ne se récrit', async () => {
    await writeOnce(FIRST);
    expect(await reopen()).toEqual(readable(FIRST, false));
    expect(phone.state.accesses).toEqual([3]);
  });

  test('la récriture échoue : les notes se lisent, s’écrivent, et la prochaine ouverture recommence', async () => {
    phone.state.hasPhoneCode = false;
    await writeOnce(FIRST);
    phone.state.hasPhoneCode = true;
    phone.state.writeFails = true;
    const vault = phone.start();
    expect(await vault.open()).toEqual(readable(FIRST, true));
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    await vault.close();
    expect(readEntry().inBackups).toBe('now');
    phone.state.writeFails = false;
    expect(await vault.open()).toEqual(readable(SECOND, true));
    await vault.close();
    expect(readEntry().inBackups).toBe('before');
  });

  test('la récriture ne fait pas attendre la lecture', async () => {
    phone.state.hasPhoneCode = false;
    await writeOnce(FIRST);
    phone.state.hasPhoneCode = true;
    const { gate, release } = createGate();
    const keeper: KeyKeeper = {
      ...phone.keeper,
      staysOutOfBackups: () => gate.then(() => true),
    };
    const vault = phone.start({ keeper });
    expect(await vault.open()).toEqual(readable(FIRST, true));
    release();
    await vault.close();
    expect(readEntry().inBackups).toBe('before');
  });

  test('le téléphone ne dit pas s’il a un code : les notes se gardent quand même, et la prochaine ouverture recommence', async () => {
    phone.state.hasPhoneCode = false;
    await writeOnce(FIRST);
    phone.state.hasPhoneCode = true;
    vi.useFakeTimers();
    const vault = phone.start({ keeper: { ...phone.keeper, staysOutOfBackups: () => NEVER } });
    expect(await vault.open()).toEqual(readable(FIRST, true));
    await vi.advanceTimersByTimeAsync(0);
    const answered = vi.fn();
    void vault.seal(SECOND).then(answered);
    await vi.advanceTimersByTimeAsync(CHECK_LIMIT_MS);
    expect(answered).toHaveBeenCalledWith(KEPT);
    // Avant que la session ne ferme sans elle.
    expect(CHECK_LIMIT_MS).toBeLessThan(SEAL_LIMIT_MS);
    await vault.close();
    expect(readEntry().inBackups).toBe('now');
    vi.useRealTimers();
    await writeOnce(SECOND);
    await writeOnce(SECOND);
    expect(readEntry().inBackups).toBe('before');
    expect(await reopen()).toEqual(readable(SECOND, true));
  });

  test('code ôté puis reposé pendant que le verrou change : la trace ne se perd jamais', async () => {
    phone.state.hasPhoneCode = false;
    const vault = await writeOnce(FIRST);
    phone.state.hasPhoneCode = true;
    await vault.open();
    await vault.setLock(false);
    expect(readEntry().inBackups).toBe('before');
    phone.state.hasPhoneCode = false;
    await vault.setLock(true);
    expect(readEntry().inBackups).toBe('now');
    await vault.close();
  });
});

describe('clé emballée, rendue par le gardien (Android)', () => {
  /** Emballage simulé : l'entrée renversée. Le téléphone ne garde rien d'autre. */
  const wrap = (text: string) => new Uint8Array(Buffer.from(text).reverse());
  const createWrappingKeeper = () => {
    const state = { isBroken: false };
    const keeper: KeyKeeper = {
      async read(wrapped) {
        if (state.isBroken) throw phoneError();
        return wrapped === null ? null : Buffer.from(wrapped).reverse().toString();
      },
      staysOutOfBackups: async () => true,
      async keep(entry) {
        if (state.isBroken) throw phoneError();
        return wrap(entry);
      },
      forget: async () => {},
    };
    return { keeper, state };
  };

  test('app relancée, puis Keystore en panne : la note s’écrit avec la clé emballée qu’elle avait', async () => {
    const { keeper, state } = createWrappingKeeper();
    const start = () => phone.start({ keeper });
    await writeOnce(FIRST, start());
    const vault = start();
    await vault.open();
    state.isBroken = true;
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    state.isBroken = false;
    expect(await start().open()).toEqual(readable(SECOND));
  });

  test('elle suit chaque écriture, le verrou compris, et une panne ne la change pas', async () => {
    const { keeper, state } = createWrappingKeeper();
    const start = () => phone.start({ keeper });
    const vault = await writeOnce(FIRST, start());
    expect(phone.kept.size).toBe(0);
    expect(await start().open()).toEqual(readable(FIRST));
    await vault.open();
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await vault.setLock(false)).toEqual(KEPT);
    expect(await start().readLock()).toBe('off');
    expect(await start().open()).toEqual(readable(SECOND));

    // La base refuse la ligne : la clé emballée neuve n'y est pas, celle d'avant sert encore.
    phone.failing.sql = 'INSERT';
    expect(await vault.setLock(true)).toEqual({ isKept: false, code: 'BASE_UNWRITTEN' });
    phone.failing.sql = null;
    expect(await start().readLock()).toBe('off');
    expect(await vault.seal(FIRST)).toEqual(KEPT);
    expect(await start().readLock()).toBe('off');
    expect(await start().open()).toEqual(readable(FIRST));

    state.isBroken = true;
    const before = phone.snapshot();
    expect(await start().open()).toEqual({ state: 'unavailable', code: 'KEY_UNREAD' });
    expect(phone.snapshot()).toEqual(before);
  });
});

describe('une chose à la fois', () => {
  test('une lecture attend la fin de l’écriture en cours', async () => {
    const { gate, release } = createGate();
    const slow: VaultCipher = {
      ...nodeCipher,
      seal: (...args) => gate.then(() => nodeCipher.seal(...args)),
    };
    const vault = phone.start({ cipher: slow });
    await vault.open();
    const written = vault.seal(FIRST);
    const closed = vault.close();
    const read = vault.open();
    release();
    expect(await written).toEqual(KEPT);
    await closed;
    expect(await read).toEqual(readable(FIRST));
  });

  test('fermer pendant une écriture ne la perd pas, et la clé ne sert plus ensuite', async () => {
    const vault = phone.start();
    await vault.open();
    const written = vault.seal(FIRST);
    await vault.close();
    expect(await written).toEqual(KEPT);
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    expect(await reopen()).toEqual(readable(FIRST));
  });

  test('fermer met la clé à zéro, celle que le chiffre a reçue comprise', async () => {
    const { keys: seen, cipher } = spyOnKeys();
    await writeOnce(FIRST);
    const vault = phone.start({ cipher });
    await vault.open();
    expect(isWiped(seen[0])).toBe(false);
    await vault.close();
    expect(isWiped(seen[0])).toBe(true);

    // Lecture finie après la fermeture : sa clé ne reste pas non plus.
    const late = vault.open();
    const closed = vault.close();
    await Promise.all([late, closed]);
    expect(seen).toHaveLength(2);
    expect(isWiped(seen[1])).toBe(true);
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
  });

  /** Chaque clé que le coffre décode pendant `work`, vue après coup. */
  async function listDecodedKeys(work: () => Promise<unknown>): Promise<readonly Uint8Array[]> {
    const decode = vi.spyOn(Uint8Array, 'from');
    await work();
    const keys = decode.mock.results.map(({ value }) => value as Uint8Array);
    decode.mockRestore();
    return keys.filter(({ length }) => length === 32);
  }

  test.each<[string, number, (vault: Vault) => Promise<unknown>]>([
    ['lire le verrou, avant l’accord', 1, (vault) => vault.readLock()],
    [
      'ouvrir, et n’y pas arriver',
      1,
      (vault) => {
        phone.damageBox();
        return vault.open();
      },
    ],
    [
      'écrire : l’entrée relue avant chaque note',
      3,
      async (vault) => {
        await vault.open();
        await vault.seal(SECOND);
        await vault.seal(FIRST);
        await vault.close();
      },
    ],
    [
      'ne pas arriver à changer le verrou',
      2,
      async (vault) => {
        await vault.open();
        phone.state.writeFails = true;
        await vault.setLock(false);
        await vault.close();
      },
    ],
  ])('aucune clé décodée ne reste en mémoire : %s', async (_, count, work) => {
    const vault = await writeOnce(FIRST);
    const keys = await listDecodedKeys(() => work(vault));
    expect(keys).toHaveLength(count);
    expect(keys.filter((key) => !isWiped(key))).toEqual([]);
  });
});

describe('téléphone qui ne répond pas', () => {
  test('la lecture se rend au bout du délai ; sa réponse en retard n’ouvre rien', async () => {
    await writeOnce(FIRST);
    const { gate, release } = createGate();
    phone.state.gate = gate;
    vi.useFakeTimers();
    const { keys: seenKeys, cipher } = spyOnKeys();
    const vault = phone.start({ cipher });
    const seen = vi.fn();
    void vault.open().then(seen);
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS - 1);
    expect(seen).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(seen).toHaveBeenCalledWith({ state: 'unavailable', code: 'SLOW' });
    vi.useRealTimers();
    release();
    await vi.waitFor(() => expect(seenKeys).toHaveLength(1));
    await vi.waitFor(() => expect(isWiped(seenKeys[0])).toBe(true));
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    // « Réessayer », une fois le téléphone revenu.
    expect(await vault.open()).toEqual(readable(FIRST));
  });

  test('« Réessayer » interroge le téléphone de nouveau, même si la première demande n’a jamais de réponse', async () => {
    await writeOnce(FIRST);
    phone.state.gate = NEVER;
    vi.useFakeTimers();
    const vault = phone.start();
    const first = vault.open();
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await first).toEqual({ state: 'unavailable', code: 'SLOW' });
    phone.state.gate = Promise.resolve();
    expect(await vault.open()).toEqual(readable(FIRST));
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    await vault.close();
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test.each<[string, keyof VaultCipher, Notebook | null]>([
    ['tirer la clé', 'createKey', null],
    ['sceller', 'seal', FIRST],
    ['rouvrir ce qui vient d’être scellé', 'open', FIRST],
  ])(
    '« %s » sans réponse : la note n’est pas gardée, et le coffre se ferme puis se rouvre',
    async (...row) => {
      const [, method, kept] = row;
      if (kept !== null) await writeOnce(kept);
      const cipher = { ...nodeCipher };
      const vault = phone.start({ cipher });
      await vault.open();
      const before = phone.snapshot();
      const seal = vi.spyOn(cipher, 'seal');
      vi.spyOn(cipher, method).mockReturnValue(NEVER);
      vi.useFakeTimers();
      const written = vault.seal(SECOND);
      const closed = vi.fn();
      void vault.close().then(closed);
      await vi.advanceTimersByTimeAsync(READ_LIMIT_MS - 1);
      expect(closed).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(await written).toEqual({ isKept: false, code: 'SLOW' });
      expect(closed).toHaveBeenCalled();
      if (kept !== null) expect(isWiped(seal.mock.calls[0]?.[1])).toBe(true);
      vi.useRealTimers();
      Object.assign(cipher, nodeCipher);
      expect(phone.snapshot().key).toBe(before.key);
      expect(await vault.open()).toEqual(kept === null ? { state: 'empty' } : readable(kept));
      expect(await vault.seal(SECOND)).toEqual(KEPT);
      expect(await reopen()).toEqual(readable(SECOND));
    },
  );

  test('un sceau en retard, venu après l’abandon, n’écrase pas la note suivante', async () => {
    const { gate, release } = createGate();
    const cipher = { ...nodeCipher };
    const vault = await writeOnce(FIRST, phone.start({ cipher }));
    await vault.open();
    const late = vi.spyOn(cipher, 'seal').mockImplementationOnce(async (...args) => {
      await gate;
      return nodeCipher.seal(...args);
    });
    vi.useFakeTimers();
    const lost = vault.seal(write('Une phrase en retard.'));
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await lost).toEqual({ isKept: false, code: 'SLOW' });
    vi.useRealTimers();
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    release();
    await late.mock.results[0]?.value;
    await vault.close();
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test('une clé tirée en retard ne reste pas en mémoire', async () => {
    const { gate, release } = createGate();
    const key = new Uint8Array(randomBytes(32));
    const cipher = { ...nodeCipher, createKey: () => gate.then(() => key) };
    const vault = phone.start({ cipher });
    await vault.open();
    vi.useFakeTimers();
    const written = vault.seal(FIRST);
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await written).toEqual({ isKept: false, code: 'SLOW' });
    vi.useRealTimers();
    release();
    await vi.waitFor(() => expect(isWiped(key)).toBe(true));
    expect(phone.kept.size).toBe(0);
  });

  test('l’entrée ne se relit pas avant une note : elle se garde après un court délai', async () => {
    const vault = await writeOnce(FIRST);
    await vault.open();
    phone.state.gate = NEVER;
    vi.useFakeTimers();
    const written = vault.seal(SECOND);
    await vi.advanceTimersByTimeAsync(CHECK_LIMIT_MS);
    expect(await written).toEqual(KEPT);
    await vault.close();
    phone.state.gate = Promise.resolve();
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test('première note, le téléphone ne dit pas s’il a un code : elle n’est pas gardée, et le coffre reste libre', async () => {
    let answer: Promise<boolean> = NEVER;
    const vault = phone.start({ keeper: { ...phone.keeper, staysOutOfBackups: () => answer } });
    await vault.open();
    vi.useFakeTimers();
    const written = vault.seal(FIRST);
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await written).toEqual({ isKept: false, code: 'SLOW' });
    expect(phone.kept.size).toBe(0);
    answer = Promise.resolve(true);
    expect(await vault.seal(FIRST)).toEqual(KEPT);
    answer = NEVER;
    const changed = vault.setLock(false);
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await changed).toEqual({ isKept: false, code: 'SLOW' });
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await reopen()).toEqual(readable(SECOND));
    expect(await phone.start().readLock()).toBe('on');
  });

  test('une clé en train de s’écrire n’a pas de délai : tout attend, et rien ne passe devant elle', async () => {
    const { gate, release } = createGate();
    const vault = await writeOnce(FIRST);
    await vault.open();
    phone.state.writeGate = gate;
    vi.useFakeTimers();
    const [changed, closed] = [vi.fn(), vi.fn()];
    void vault.setLock(false).then(changed);
    void vault.close().then(closed);
    const reading = vault.open();
    await vi.advanceTimersByTimeAsync(10 * READ_LIMIT_MS);
    expect(await reading).toEqual({ state: 'unavailable', code: 'SLOW' });
    expect(changed).not.toHaveBeenCalled();
    expect(closed).not.toHaveBeenCalled();
    vi.useRealTimers();
    const { reads } = phone.state;
    release();
    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
    expect(changed).toHaveBeenCalledWith(KEPT);
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    // La clé écrite se relit, une fois ; la lecture abandonnée dans la file, elle, ne se fait plus.
    expect(phone.state.reads).toBe(reads + 1);
    expect(await vault.open()).toEqual(readable(FIRST));
  });

  test('rouvrir sans fermer, et sans réponse : la clé d’avant s’oublie quand même', async () => {
    const { keys, cipher } = spyOnKeys();
    const vault = await writeOnce(FIRST, phone.start({ cipher }));
    await vault.open();
    const held = keys.at(-1);
    expect(isWiped(held)).toBe(false);
    phone.state.gate = NEVER;
    vi.useFakeTimers();
    const reading = vault.open();
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await reading).toMatchObject({ code: 'SLOW' });
    expect(isWiped(held)).toBe(true);
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
  });

  test('le verrou ne se lit pas : l’app demandera donc au téléphone', async () => {
    await writeOnce(FIRST);
    phone.state.gate = createGate().gate;
    vi.useFakeTimers();
    const lock = phone.start().readLock();
    await vi.advanceTimersByTimeAsync(READ_LIMIT_MS);
    expect(await lock).toBe('unreadable');
  });

  test('aucun minuteur ne reste après une réponse à temps', async () => {
    vi.useFakeTimers();
    const vault = phone.start();
    await vault.readLock();
    await vault.open();
    await vault.seal(FIRST);
    await vault.seal(SECOND);
    await vault.setLock(false);
    phone.state.readFails = true;
    await vault.seal(FIRST);
    await vault.open();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('rien ne sort', () => {
  test('ni texte, ni clé, ni mots du téléphone dans une réponse ; et aucun journal', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => undefined),
    );
    await writeOnce(FIRST);
    const key = String(readEntry().key);
    const answers: unknown[] = [];
    const vault = phone.start();
    for (const sql of ['open', 'FROM vault', 'INSERT', null]) {
      phone.failing.sql = sql;
      answers.push(await vault.readLock(), await vault.open(), await vault.seal(SECOND));
    }
    phone.state.readFails = true;
    answers.push(await vault.open(), await vault.setLock(true));
    phone.state.readFails = false;
    phone.damageFile();
    answers.push(await vault.open(), await vault.seal(FIRST));
    const failures = JSON.stringify(
      answers.filter((answer) => !(answer as { state?: string }).state?.startsWith('readable')),
    );
    expect(failures).toContain('BASE_BROKEN');
    expect(failures).toContain('KEY_UNREAD');
    for (const secret of ['phrase', key, LEAK, 'vault.db', 'Error code'])
      expect(failures).not.toContain(secret);
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe('un build sans gardien (Android, sans le module `device-guard`)', () => {
  test('dit qu’il ne peut pas, et n’a rien pour écrire', async () => {
    const vault = createMissingVault();
    expect(vault.protection).toBe('missing');
    expect(await vault.readLock()).toBe('unreadable');
    expect(await vault.open()).toEqual({ state: 'unavailable', code: 'NO_KEEPER' });
    expect(await vault.seal(FIRST)).toEqual({ isKept: false, code: 'NO_KEEPER' });
    expect(await vault.setLock(true)).toEqual({ isKept: false, code: 'NO_KEEPER' });
    await vault.close();
  });
});

describe('avec la session du lot C1', () => {
  const at = (milliseconds: number) => ({ awake: milliseconds, clock: milliseconds });
  const play = (events: readonly (readonly [SessionEvent, number?])[], from = CLOSED_SESSION) =>
    events.reduce((session, [event, time = 0]) => advanceSession(session, event, at(time)), from);

  test('ouvrir, écrire, quitter : la dernière écriture se garde, puis le carnet se ferme', async () => {
    const vault = await writeOnce(FIRST);
    const lock = await vault.readLock();
    const asking = play([[{ kind: 'openAsked', lock, hasPhoneCode: true }]]);
    expect(asking.step.kind).toBe('asking');
    const loading = play([[{ kind: 'phoneAnswered', attempt: asking.attempt, verdict: 'open' }]], asking);
    const { state } = await vault.open();
    const open = play([[{ kind: 'vaultRead', attempt: loading.attempt, state }]], loading);
    expect(open.step.kind).toBe('open');

    const closing = play([[{ kind: 'changed' }], [{ kind: 'left' }]], open);
    expect(closing.step.kind).toBe('closing');
    const { isKept } = await vault.seal(SECOND);
    const closed = play([[{ kind: isKept ? 'sealed' : 'sealFailed', change: closing.changed }]], closing);
    expect(closed).toMatchObject({ step: { kind: 'closed' }, hasLostChange: false });
    await vault.close();
    expect(await reopen()).toEqual(readable(SECOND));
  });

  test('écriture plus longue que le délai de fermeture : elle aboutit quand même, et la lecture l’attend', async () => {
    const { gate, release } = createGate();
    const slow: VaultCipher = { ...nodeCipher, seal: (...args) => gate.then(() => nodeCipher.seal(...args)) };
    const vault = phone.start({ cipher: slow });
    const { state } = await vault.open();
    const opened = play([
      [{ kind: 'openAsked', lock: 'off', hasPhoneCode: true }],
      [{ kind: 'vaultRead', attempt: 1, state }],
      [{ kind: 'changed' }],
      [{ kind: 'left' }],
    ]);
    const written = vault.seal(FIRST);
    void vault.close();
    const lost = play([[{ kind: 'ticked' }, SEAL_LIMIT_MS]], opened);
    expect(lost).toMatchObject({ step: { kind: 'closed' }, hasLostChange: true });
    const reading = vault.open();
    release();
    expect(await written).toEqual(KEPT);
    expect(play([[{ kind: 'sealed', change: opened.changed }, SEAL_LIMIT_MS]], lost).hasLostChange).toBe(
      false,
    );
    expect(await reading).toEqual(readable(FIRST));
  });
});
