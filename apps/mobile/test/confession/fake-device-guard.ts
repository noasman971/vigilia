/** Keystore d'Android simulé : un vrai AES-GCM, celui de Node, et une clé qu'on peut faire taire, perdre ou remplacer. */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { DEVICE_GUARD_REFUSAL, type DeviceGuard } from '../../modules/device-guard/contract.ts';
import { createKeystoreKeeper } from '../../src/confession/keystore-keeper.ts';
import { NOTEBOOK_CONTENT } from '../../src/confession/notebook.ts';
import { createVaultBase } from '../../src/confession/vault-base.ts';
import type { VaultContent } from '../../src/confession/vault-port.ts';
import { createVault } from '../../src/confession/vault.ts';
import { createTemporaryFile, phoneError } from './fake-phone.ts';
import { nodeCipher } from './node-cipher.ts';

const NONCE_BYTES = 12;
const TAG_BYTES = 16;

export function createFakeDeviceGuard() {
  const state = {
    /** Clé du Keystore. Elle n'en sort pas : seuls les tests la regardent. */
    key: null as Buffer | null,
    /** Le Keystore ne répond pas, et le dit (Android 12 et suivants). */
    isDown: false,
    /** Il ne répond pas, et dit « absente » (Android 11 et avant). */
    saysAbsent: false,
    /** Refus passagers à venir, d'un bloc pourtant bon. */
    wrongRefusals: 0,
    deleteFails: false,
    /** Rend un bloc qui ne contient pas l'entrée donnée. */
    wrapsWrong: false,
    createdKeys: 0,
    calls: 0,
    /** Octets reçus en clair, pour voir s'ils sont ensuite mis à zéro. */
    received: [] as Uint8Array[],
  };
  const findKey = () => {
    state.calls += 1;
    if (state.isDown) throw phoneError();
    return state.saysAbsent ? null : state.key;
  };
  const refuse = () => Object.assign(phoneError(), { code: DEVICE_GUARD_REFUSAL });
  const guard: DeviceGuard = {
    async wrapAsync(clear, mayCreateKey) {
      state.received.push(clear);
      let key = findKey();
      if (key === null) {
        if (!mayCreateKey) return null;
        key = state.key = randomBytes(32);
        state.createdKeys += 1;
      }
      const nonce = randomBytes(NONCE_BYTES);
      const cipher = createCipheriv('aes-256-gcm', key, nonce);
      const sealed = cipher.update(state.wrapsWrong ? Buffer.from('{}') : clear);
      return new Uint8Array(Buffer.concat([nonce, sealed, cipher.final(), cipher.getAuthTag()]));
    },
    async unwrapAsync(wrapped) {
      const key = findKey();
      if (key === null) return null;
      if (state.wrongRefusals > 0) {
        state.wrongRefusals -= 1;
        throw refuse();
      }
      const decipher = createDecipheriv('aes-256-gcm', key, wrapped.subarray(0, NONCE_BYTES));
      decipher.setAuthTag(wrapped.subarray(-TAG_BYTES));
      try {
        const clear = decipher.update(wrapped.subarray(NONCE_BYTES, -TAG_BYTES));
        return new Uint8Array(Buffer.concat([clear, decipher.final()]));
      } catch {
        throw refuse();
      }
    },
    async destroyKeyAsync() {
      state.calls += 1;
      if (state.isDown || state.deleteFails) throw phoneError();
      state.key = null;
    },
  };
  return { guard, state };
}

/** Téléphone Android d'une app compilée : `vault.db` dans un dossier provisoire, et ce Keystore. */
export function createFakeAndroidPhone() {
  const file = createTemporaryFile();
  const { guard, state } = createFakeDeviceGuard();
  const base = createVaultBase(file.file);
  const startWith = <Content>(content: VaultContent<Content>) =>
    createVault({
      protection: 'phoneKey',
      content,
      cipher: nodeCipher,
      keeper: createKeystoreKeeper(guard, base.hasRow),
      base,
    });
  return {
    ...file,
    base,
    guard,
    state,
    startWith,
    /** Un coffre neuf sur le même téléphone : l'app relancée. */
    start: () => startWith(NOTEBOOK_CONTENT),
    /** Tout ce que le téléphone garde du coffre, pour vérifier que rien n'a bougé. */
    snapshot: () => ({
      key: state.key?.toString('hex') ?? null,
      base: file.bytes()?.toString('base64') ?? null,
    }),
  };
}

export type FakeAndroidPhone = ReturnType<typeof createFakeAndroidPhone>;
