/**
 * Gardien de la clé par `expo-secure-store` (ADR 0013, section 6) : le trousseau de l'iPhone. Pur : le module arrive en
 * argument.
 *
 * Sur Android, il ne sert qu'à essayer dans Expo Go : une panne du Keystore y fait effacer la clé par une simple lecture.
 */
import { IS_IPHONE_KEY_OUT_OF_BACKUPS } from './owner-choices.ts';
import { VaultFault, type KeyKeeper } from './vault-port.ts';
import type { PhoneSystem } from './vault-session.ts';

/** Ce que le gardien prend à `expo-secure-store`. */
export type SecureStore = {
  readonly WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: number;
  readonly WHEN_UNLOCKED_THIS_DEVICE_ONLY: number;
  getItemAsync(name: string): Promise<string | null>;
  setItemAsync(name: string, value: string, options: { keychainAccessible: number }): Promise<void>;
  deleteItemAsync(name: string): Promise<void>;
};

/** Un nom qui ne dit rien à qui lit un journal. */
const ENTRY_NAME = 'vault';
const PROBE_NAME = 'vault-probe';

/**
 * Vrai si le téléphone a un code. iOS refuse d'écrire sous cette protection quand il n'y en a pas : un essai le dit, sans
 * paquet de plus. Une panne se lit « pas de code » ; l'écriture de la clé, qui suit, échoue alors aussi.
 */
export async function hasPhoneCode(store: SecureStore): Promise<boolean> {
  try {
    await store.setItemAsync(PROBE_NAME, '1', {
      keychainAccessible: store.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
    });
  } catch {
    return false;
  }
  await store.deleteItemAsync(PROBE_NAME).catch(() => undefined);
  return true;
}

/** @param hasPhoneCode Vrai si le téléphone a un code. Demandé avant chaque écriture : il a pu changer. */
export const createSecureStoreKeeper = (
  store: SecureStore,
  system: PhoneSystem,
  hasPhoneCode: () => Promise<boolean>,
): KeyKeeper => ({
  read: () => store.getItemAsync(ENTRY_NAME),
  // Point 14 : sans code, cette protection n'existe pas, et la clé entre dans la sauvegarde.
  staysOutOfBackups: async () =>
    system === 'android' || (IS_IPHONE_KEY_OUT_OF_BACKUPS && (await hasPhoneCode())),
  async keep(entry, isOutOfBackups) {
    // Passée à chaque écriture : sans elle, le trousseau garde l'ancienne, ou prend la sienne pour une entrée neuve.
    const keychainAccessible = isOutOfBackups
      ? store.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY
      : store.WHEN_UNLOCKED_THIS_DEVICE_ONLY;
    await store.setItemAsync(ENTRY_NAME, entry, { keychainAccessible });
    if ((await store.getItemAsync(ENTRY_NAME)) !== entry) throw new VaultFault('KEY_UNKEPT');
    return null;
  },
  async forget() {
    await store.deleteItemAsync(ENTRY_NAME);
    if ((await store.getItemAsync(ENTRY_NAME)) !== null) throw new VaultFault('KEY_UNKEPT');
  },
});
