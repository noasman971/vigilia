// Entrée de la clé et trousseau : lus ensemble ou pas du tout, avec la bonne classe d'accès, et relus avant d'y croire.
import { randomBytes } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import {
  parseKeyEntry,
  peekKeyEntry,
  serializeKeyEntry,
  type KeyEntry,
} from '../../src/confession/key-entry.ts';
import { createSecureStoreKeeper } from '../../src/confession/secure-store-keeper.ts';
import { findVaultProtection } from '../../src/confession/vault-port.ts';
import { createFakeSecureStore } from './fake-phone.ts';

vi.mock(
  '../../src/confession/owner-choices.ts',
  async () => (await import('./tested-choices.ts')).TESTED_CHOICES,
);

const ENTRY: KeyEntry = { key: new Uint8Array(randomBytes(32)), isLockOn: true, inBackups: 'never' };
const WITH_CODE = 3;
const WITHOUT_CODE = 6;

describe('entrée', () => {
  test('revient telle quelle, dans chaque état', () => {
    for (const isLockOn of [true, false]) {
      for (const inBackups of ['never', 'before', 'now'] as const) {
        const entry = { ...ENTRY, isLockOn, inBackups };
        expect(parseKeyEntry(serializeKeyEntry(entry))).toEqual(entry);
      }
    }
  });

  const stored = JSON.parse(serializeKeyEntry(ENTRY)) as Record<string, unknown>;
  test.each<[string, string]>([
    ['un texte qui n’est pas du JSON', 'x'],
    ['un JSON coupé', serializeKeyEntry(ENTRY).slice(0, -1)],
    ['rien', 'null'],
    ['un format qui n’a jamais existé', JSON.stringify({ ...stored, format: 0 })],
    ['aucun format', JSON.stringify({ ...stored, format: undefined })],
    ['un format d’une autre forme', JSON.stringify({ ...stored, format: '2' })],
    ['une clé trop courte', JSON.stringify({ ...stored, key: btoa('x'.repeat(16)) })],
    ['une clé trop longue', JSON.stringify({ ...stored, key: btoa('x'.repeat(33)) })],
    ['une clé qui n’est pas en base64', JSON.stringify({ ...stored, key: '*'.repeat(44) })],
    ['aucune clé', JSON.stringify({ ...stored, key: undefined })],
    ['aucun verrou', JSON.stringify({ ...stored, isLockOn: undefined })],
    ['un verrou d’une autre forme', JSON.stringify({ ...stored, isLockOn: 'false' })],
    ['aucune trace des sauvegardes', JSON.stringify({ ...stored, inBackups: undefined })],
  ])('%s : refusée, sans rien en dire', (_, text) => {
    let caught: unknown;
    try {
      parseKeyEntry(text);
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: 'KEY_FORM', message: 'KEY_FORM' });
    expect(caught).not.toHaveProperty('cause');
  });

  test('écrite par une version plus récente : elle n’est pas dite abîmée, même si le reste a changé', () => {
    for (const text of [JSON.stringify({ ...stored, format: 2 }), '{"format":2}']) {
      expect(() => parseKeyEntry(text)).toThrow(expect.objectContaining({ code: 'NEWER_FORMAT' }));
    }
  });

  test('la clé décodée ne reste pas en mémoire : entrée seulement regardée, ou refusée', () => {
    const decode = vi.spyOn(Uint8Array, 'from');
    let wasKeyThere = false;
    const look = ({ key, isLockOn }: KeyEntry) => {
      wasKeyThere = key.some((byte) => byte !== 0);
      return isLockOn;
    };
    expect(peekKeyEntry(serializeKeyEntry(ENTRY), look)).toBe(true);
    expect(wasKeyThere).toBe(true);
    expect(() => parseKeyEntry(JSON.stringify({ ...stored, isLockOn: 'false' }))).toThrow();
    const keys = decode.mock.results.map(({ value }) => value as Uint8Array);
    decode.mockRestore();
    expect(keys).toHaveLength(2);
    for (const key of keys) expect(key).toEqual(new Uint8Array(32));
  });
});

describe('trousseau', () => {
  const setUp = (system: 'ios' | 'android' = 'ios') => {
    const secure = createFakeSecureStore();
    return {
      ...secure,
      keeper: createSecureStoreKeeper(secure.store, system, async () => secure.state.hasPhoneCode),
    };
  };

  test('une seule entrée, au nom muet ; absente, elle est `null`', async () => {
    const { keeper, kept } = setUp();
    expect(await keeper.read(null)).toBeNull();
    expect(await keeper.keep('essai', true)).toBeNull();
    expect([...kept.keys()]).toEqual(['vault']);
    expect(await keeper.read(null)).toBe('essai');
  });

  test('point 14 : hors des sauvegardes si le téléphone a un code ; la classe est donnée à chaque écriture', async () => {
    const { keeper, state } = setUp();
    expect(await keeper.staysOutOfBackups()).toBe(true);
    state.hasPhoneCode = false;
    expect(await keeper.staysOutOfBackups()).toBe(false);
    await keeper.keep('un', false);
    state.hasPhoneCode = true;
    await keeper.keep('deux', true);
    await keeper.keep('trois', true);
    expect(state.accesses).toEqual([WITHOUT_CODE, WITH_CODE, WITH_CODE]);
  });

  test('un code ôté entre-temps : l’écriture échoue, elle ne se rabat pas sur une clé moins gardée', async () => {
    const { keeper, state, kept } = setUp();
    state.hasPhoneCode = false;
    await expect(keeper.keep('essai', true)).rejects.toThrow();
    expect(kept.size).toBe(0);
  });

  test.each(['writeFails', 'writesWrong', 'forgetsWrites'] as const)(
    '« %s » : pas gardée',
    async (defect) => {
      const { keeper, state } = setUp();
      state[defect] = true;
      await expect(keeper.keep('essai', true)).rejects.toThrow();
    },
  );

  test('Android, à l’essai : aucune question sur le code du téléphone', async () => {
    const { keeper, state } = setUp('android');
    state.hasPhoneCode = false;
    expect(await keeper.staysOutOfBackups()).toBe(true);
  });
});

describe('ce qui garde la clé, selon le téléphone et le build', () => {
  test.each([
    // Système, Expo Go, développement, module `device-guard`.
    ['ios', false, false, false, 'phoneKey'],
    ['ios', false, true, false, 'phoneKey'],
    ['ios', true, true, false, 'trialOnly'],
    ['android', false, false, true, 'phoneKey'],
    ['android', false, true, true, 'phoneKey'],
    ['android', false, false, false, 'missing'],
    ['android', false, true, false, 'missing'],
    ['android', true, false, false, 'missing'],
    ['android', true, true, false, 'trialOnly'],
    // Expo Go n'a jamais ce module. S'il l'avait, il ne garderait toujours pas une vraie note.
    ['android', true, true, true, 'trialOnly'],
  ] as const)(
    '%s, Expo Go %s, développement %s, module %s : %s',
    (system, isExpoGo, isDevelopment, hasDeviceGuard, protection) => {
      expect(findVaultProtection(system, isExpoGo, isDevelopment, hasDeviceGuard)).toBe(protection);
    },
  );
});
