// Gardien de clé d'une app Android compilée (ADR 0013, section 6) : le Keystore emballe, `vault.db` porte la clé emballée.
// Lire n'efface rien, une panne n'est pas une absence, et aucune clé neuve ne naît tant que la base a une ligne.
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createKeystoreKeeper } from '../../src/confession/keystore-keeper.ts';
import type { Notebook } from '../../src/confession/notebook.ts';
import { createFakeAndroidPhone, type FakeAndroidPhone } from './fake-device-guard.ts';
import { LEAK } from './fake-phone.ts';

vi.mock(
  '../../src/confession/owner-choices.ts',
  async () => (await import('./tested-choices.ts')).TESTED_CHOICES,
);

const makeNotes = (text: string): Notebook => ({
  notes: { text, writtenOn: '2026-12-29' },
  lastConfession: null,
});
const FIRST = makeNotes('Une phrase neutre.');
const SECOND = makeNotes('Une autre phrase neutre.');
const KEPT = { isKept: true };
const readable = (notebook: Notebook) => ({ state: 'readable', notebook, isKeyInOldBackups: false });
const ENTRY = '{"format":1}';

let phone: FakeAndroidPhone;
beforeEach(() => void (phone = createFakeAndroidPhone()));
afterEach(() => phone.remove());

async function openWithNotes(notes = FIRST) {
  const vault = phone.start();
  await vault.open();
  expect(await vault.seal(notes)).toEqual(KEPT);
  return vault;
}

describe('gardien', () => {
  const setUp = (hasRow: () => boolean = () => false) => createKeystoreKeeper(phone.guard, hasRow);

  test('garder rend l’entrée emballée, jamais en clair ; elle se relit', async () => {
    const keeper = setUp();
    const wrapped = await keeper.keep(ENTRY, true);
    expect(wrapped).toHaveLength(12 + ENTRY.length + 16);
    expect(Buffer.from(wrapped ?? []).includes(ENTRY)).toBe(false);
    expect(await keeper.read(wrapped)).toBe(ENTRY);
  });

  test('les octets en clair donnés au téléphone sont mis à zéro ensuite, même après une panne', async () => {
    const keeper = setUp();
    await keeper.keep(ENTRY, true);
    phone.state.isDown = true;
    await expect(keeper.keep(ENTRY, true)).rejects.toThrow();
    expect(phone.state.received).toEqual([new Uint8Array(12), new Uint8Array(12)]);
  });

  test('sans rien d’emballé : absente, sans déranger le téléphone', async () => {
    expect(await setUp().read(null)).toBeNull();
    expect(phone.state.calls).toBe(0);
  });

  test('clé absente : `null` ; panne : une erreur. Lire ne crée et n’efface rien', async () => {
    const keeper = setUp();
    const wrapped = await keeper.keep(ENTRY, true);
    const before = phone.snapshot();
    phone.state.isDown = true;
    await expect(keeper.read(wrapped)).rejects.toThrow();
    Object.assign(phone.state, { isDown: false, saysAbsent: true });
    expect(await keeper.read(wrapped)).toBeNull();
    phone.state.saysAbsent = false;
    expect(await keeper.read(wrapped)).toBe(ENTRY);
    expect([phone.snapshot(), phone.state.createdKeys]).toEqual([before, 1]);
  });

  test('une ligne dans la base : aucune clé neuve, même si le Keystore dit la sienne absente', async () => {
    const wrapped = await setUp().keep(ENTRY, true);
    const keeper = setUp(() => true);
    phone.state.saysAbsent = true;
    await expect(keeper.keep(ENTRY, true)).rejects.toMatchObject({ code: 'KEY_ABSENT' });
    expect(phone.state.createdKeys).toBe(1);
    phone.state.saysAbsent = false;
    expect(await keeper.read(wrapped)).toBe(ENTRY);
  });

  test('base qui ne se lit pas : on ne sait pas si elle a une ligne, donc aucune clé neuve', async () => {
    const keeper = setUp(() => {
      throw new Error(LEAK);
    });
    await expect(keeper.keep(ENTRY, true)).rejects.toThrow();
    expect(phone.state.createdKeys).toBe(0);
  });

  test('bloc refusé deux fois : abîmé pour de bon ; un refus passager ne compte pas', async () => {
    const keeper = setUp();
    const wrapped = (await keeper.keep(ENTRY, true)) as Uint8Array;
    phone.state.wrongRefusals = 1;
    expect(await keeper.read(wrapped)).toBe(ENTRY);
    const damaged = wrapped.map((byte, index) => (index === 20 ? byte ^ 1 : byte));
    await expect(keeper.read(damaged)).rejects.toMatchObject({ code: 'KEY_FORM', message: 'KEY_FORM' });
  });

  test('emballée, elle se relit autrement : pas gardée', async () => {
    phone.state.wrapsWrong = true;
    await expect(setUp().keep(ENTRY, true)).rejects.toMatchObject({ code: 'KEY_UNKEPT' });
  });

  test('oublier détruit la clé du Keystore ; s’il refuse, il le dit', async () => {
    const keeper = setUp();
    const wrapped = await keeper.keep(ENTRY, true);
    phone.state.deleteFails = true;
    await expect(keeper.forget()).rejects.toThrow();
    phone.state.deleteFails = false;
    await keeper.forget();
    expect(await keeper.read(wrapped)).toBeNull();
    await keeper.forget();
  });

  test('la clé du Keystore n’entre dans aucune sauvegarde', async () => {
    expect(await setUp().staysOutOfBackups()).toBe(true);
  });
});

describe('coffre d’une app Android compilée', () => {
  test('écrire, relancer, relire ; ni les notes ni l’entrée de la clé ne sont en clair dans le fichier', async () => {
    expect(await phone.start().open()).toEqual({ state: 'empty' });
    expect([phone.list(), phone.state.key]).toEqual([null, null]);
    await openWithNotes();
    expect(await phone.start().open()).toEqual(readable(FIRST));
    for (const clear of ['Une phrase', 'isLockOn', 'inBackups'])
      expect(phone.bytes()?.includes(clear)).toBe(false);
  });

  test('Keystore en panne : rien n’est dit perdu, rien ne change, et tout revient avec lui', async () => {
    await openWithNotes();
    const before = phone.snapshot();
    phone.state.isDown = true;
    const vault = phone.start();
    expect(await vault.open()).toEqual({ state: 'unavailable', code: 'KEY_UNREAD' });
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    expect(phone.snapshot()).toEqual(before);
    phone.state.isDown = false;
    expect(await vault.open()).toEqual(readable(FIRST));
  });

  test('clé absente du Keystore : clé perdue, sans rien effacer ni en créer une', async () => {
    await openWithNotes();
    phone.state.key = null;
    const before = phone.snapshot();
    const vault = phone.start();
    expect(await vault.open()).toEqual({ state: 'keyLost', code: 'KEY_ABSENT' });
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'NOT_OPEN' });
    expect([phone.snapshot(), phone.state.createdKeys]).toEqual([before, 1]);
  });

  test('clé emballée abîmée dans la base : abîmé, et non « réessayez » sans fin', async () => {
    await openWithNotes();
    const database = new DatabaseSync(phone.path);
    database.exec('UPDATE vault SET wrapped_key = zeroblob(length(wrapped_key))');
    database.close();
    const before = phone.snapshot();
    expect(await phone.start().open()).toEqual({ state: 'damaged', code: 'KEY_FORM' });
    expect(phone.snapshot()).toEqual(before);
  });

  test.each(['CREATE TABLE', 'INSERT', 'COMMIT'])(
    'première note coupée à « %s » : la clé reste seule, et la note suivante s’en sert',
    async (sql) => {
      const vault = phone.start();
      await vault.open();
      phone.failing.sql = sql;
      expect(await vault.seal(FIRST)).toEqual({ isKept: false, code: 'BASE_UNWRITTEN' });
      phone.failing.sql = null;
      const restarted = phone.start();
      expect(await restarted.open()).toEqual({ state: 'empty' });
      expect(await restarted.seal(SECOND)).toEqual(KEPT);
      expect(await phone.start().open()).toEqual(readable(SECOND));
      expect(phone.state.createdKeys).toBe(1);
    },
  );

  test('première note refusée par la base, puis clé du Keystore perdue : sans ligne, une neuve est permise', async () => {
    const vault = phone.start();
    await vault.open();
    phone.failing.sql = 'INSERT';
    expect(await vault.seal(FIRST)).toEqual({ isKept: false, code: 'BASE_UNWRITTEN' });
    phone.failing.sql = null;
    phone.state.key = null;
    expect(await vault.seal(FIRST)).toEqual(KEPT);
    expect(await phone.start().open()).toEqual(readable(FIRST));
  });
});

describe('clé du Keystore disparue, carnet ouvert', () => {
  test('la note n’est jamais dite gardée, et rien ne s’écrit : ni clé neuve, ni ligne', async () => {
    const vault = await openWithNotes();
    phone.state.key = null;
    const before = phone.snapshot();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'KEY_ABSENT' });
    }
    expect([phone.snapshot(), phone.state.createdKeys]).toEqual([before, 1]);
  });

  test('ce n’était qu’une panne (Android 11 et avant) : le nouvel essai garde la note', async () => {
    const vault = await openWithNotes();
    phone.state.saysAbsent = true;
    expect(await vault.seal(SECOND)).toEqual({ isKept: false, code: 'KEY_ABSENT' });
    phone.state.saysAbsent = false;
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await phone.start().open()).toEqual(readable(SECOND));
  });

  test('clé remplacée par une autre : l’entrée se remballe avec elle, et toutes les notes se relisent', async () => {
    const vault = await openWithNotes();
    phone.state.key = randomBytes(32);
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    expect(await phone.start().open()).toEqual(readable(SECOND));
    expect(phone.state.createdKeys).toBe(1);
  });

  test('panne dite comme telle : la note s’écrit avec la clé emballée qu’elle avait', async () => {
    const vault = await openWithNotes();
    phone.state.isDown = true;
    expect(await vault.seal(SECOND)).toEqual(KEPT);
    phone.state.isDown = false;
    expect(await phone.start().open()).toEqual(readable(SECOND));
  });

  test('régler le verrou échoue de même, et garde l’ancien', async () => {
    const vault = await openWithNotes();
    phone.state.saysAbsent = true;
    expect(await vault.setLock(false)).toEqual({ isKept: false, code: 'KEY_ABSENT' });
    phone.state.saysAbsent = false;
    expect(await phone.start().readLock()).toBe('on');
  });
});

describe('effacer', () => {
  test('plus de clé ni de fichier ; l’ancienne base remise ne s’ouvre pas', async () => {
    const vault = await openWithNotes();
    const old = readFileSync(phone.path);
    expect(await vault.erase()).toBe('erased');
    expect([phone.state.key, phone.list()]).toEqual([null, null]);
    phone.file.open().closeSync();
    writeFileSync(phone.path, old);
    expect(await phone.start().open()).toEqual({ state: 'keyLost', code: 'KEY_ABSENT' });
  });

  test.each(['ouvert', 'fermé'])(
    'la clé résiste, carnet %s : rien n’a changé, et l’app le dit',
    async (how) => {
      const opened = await openWithNotes();
      const vault = how === 'ouvert' ? opened : phone.start();
      const before = phone.snapshot();
      phone.state.deleteFails = true;
      expect(await vault.erase()).toBe('unchanged');
      expect(phone.snapshot()).toEqual(before);
      phone.state.deleteFails = false;
      expect(await phone.start().open()).toEqual(readable(FIRST));
      if (how === 'ouvert') expect(await vault.seal(SECOND)).toEqual(KEPT);
    },
  );

  test('clé détruite, fichier resté : pas fini, et recommencer le finit', async () => {
    const vault = await openWithNotes();
    phone.failing.keepsFile = true;
    expect(await vault.erase()).toBe('unfinished');
    phone.failing.keepsFile = false;
    expect(await vault.erase()).toBe('erased');
    expect(phone.list()).toBeNull();
  });

  test('Keystore muet du début à la fin : pas fini, jamais « rien n’a changé » sans l’avoir vu', async () => {
    const vault = await openWithNotes();
    phone.state.isDown = true;
    expect(await vault.erase()).toBe('unfinished');
  });
});
