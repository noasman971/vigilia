/**
 * Gardien de la clé d'une app Android compilée (ADR 0013, section 6) : le Keystore emballe l'entrée, et le coffre l'écrit
 * dans `vault.db`, avec les notes, dans la même transaction. Pur : le module natif arrive en argument.
 *
 * Lire n'efface jamais rien. Une panne se rejette : ce n'est jamais une absence. Aucune clé neuve ne naît dans le Keystore
 * tant que la base a une ligne : elle prendrait la place de celle qui ouvre ces notes.
 */
import { DEVICE_GUARD_REFUSAL, type DeviceGuard } from '../../modules/device-guard/contract.ts';
import { VaultFault, type KeyKeeper } from './vault-port.ts';

const isRefusal = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === DEVICE_GUARD_REFUSAL;

/**
 * Déballe. Un premier refus ne suffit pas à dire le bloc abîmé : l'app proposerait d'effacer les notes.
 * @throws {VaultFault} `KEY_FORM` : le Keystore a refusé ce bloc deux fois.
 */
async function unwrap(guard: DeviceGuard, wrapped: Uint8Array): Promise<Uint8Array | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await guard.unwrapAsync(wrapped);
    } catch (error) {
      if (!isRefusal(error)) throw error;
    }
  }
  throw new VaultFault('KEY_FORM');
}

/** @param hasRow Vrai si `vault.db` a une ligne. L'ouvre pour de bon, et lève une erreur si elle ne se lit pas. */
export function createKeystoreKeeper(guard: DeviceGuard, hasRow: () => boolean): KeyKeeper {
  async function read(wrapped: Uint8Array | null): Promise<string | null> {
    if (wrapped === null) return null;
    const clear = await unwrap(guard, wrapped);
    if (clear === null) return null;
    const entry = new TextDecoder().decode(clear);
    clear.fill(0);
    return entry;
  }

  return {
    read,
    // La clé du Keystore ne sort pas du téléphone : emballée, l'entrée n'y sert nulle part ailleurs.
    staysOutOfBackups: () => Promise.resolve(true),
    async keep(entry) {
      const mayCreateKey = !hasRow();
      const clear = new TextEncoder().encode(entry);
      let wrapped: Uint8Array | null;
      try {
        wrapped = await guard.wrapAsync(clear, mayCreateKey);
      } finally {
        clear.fill(0);
      }
      if (wrapped === null) throw new VaultFault('KEY_ABSENT');
      if ((await read(wrapped)) !== entry) throw new VaultFault('KEY_UNKEPT');
      return wrapped;
    },
    forget: () => guard.destroyKeyAsync(),
  };
}
