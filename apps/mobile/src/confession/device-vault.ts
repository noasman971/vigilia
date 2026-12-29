/** Coffre du téléphone (ADR 0013, sections 5.4 et 6) : `expo-crypto`, `expo-sqlite`, et le gardien de la clé. */
import { isRunningInExpoGo } from 'expo';
import { AESEncryptionKey, AESKeySize, aesDecryptAsync, AESSealedData, aesEncryptAsync } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type * as SecureStoreModule from 'expo-secure-store';
import { openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { findDeviceGuard } from '../../modules/device-guard';
import { createKeystoreKeeper } from './keystore-keeper';
import { NONCE_BYTES, TAG_BYTES, type VaultCipher } from './sealed-box';
import { createSecureStoreKeeper, hasPhoneCode } from './secure-store-keeper';
import { createClosedVault, createMissingVault, createVault } from './vault';
import { createVaultBase, type VaultFile } from './vault-base';
import { findVaultProtection, type Vault, type VaultContent } from './vault-port';
import type { PhoneSystem } from './vault-session';

/** `release()` vient du socle d'Expo (`SharedObject`) : le type d'`expo-crypto` l'oublie. */
type NativeKey = AESEncryptionKey & { release(): void };

/**
 * Se sert d'une clé native, puis la lâche : sinon Expo la garde jusqu'au passage du ramasse-miettes, carnet fermé compris.
 * Lâcher laisse le système reprendre cette mémoire. Rien ne dit qu'il la remet à zéro.
 */
async function withNativeKey<T>(
  asked: Promise<AESEncryptionKey>,
  work: (key: AESEncryptionKey) => Promise<T>,
): Promise<T> {
  const key = (await asked) as NativeKey;
  try {
    return await work(key);
  } finally {
    key.release();
  }
}

/** AES-GCM de `javax.crypto` ou de CryptoKit. */
export const deviceCipher: VaultCipher = {
  createKey: () => withNativeKey(AESEncryptionKey.generate(AESKeySize.AES256), (key) => key.bytes()),
  seal: (clear, key, additionalData) =>
    withNativeKey(AESEncryptionKey.import(key), async (nativeKey) => {
      const sealed = await aesEncryptAsync(clear, nativeKey, {
        // Une longueur, jamais un nonce : le système le tire.
        nonce: { length: NONCE_BYTES },
        tagLength: TAG_BYTES,
        additionalData,
      });
      return sealed.combined();
    }),
  open: (box, key, additionalData) =>
    withNativeKey(AESEncryptionKey.import(key), (nativeKey) =>
      aesDecryptAsync(
        AESSealedData.fromCombined(box, { ivLength: NONCE_BYTES, tagLength: TAG_BYTES }),
        nativeKey,
        { additionalData },
      ),
    ),
};

/** À part des préférences : `vault/` s'efface en entier, et iOS pourra l'exclure de la sauvegarde (lot C6). */
function createDeviceFile(): VaultFile {
  const directory = new Directory(Paths.document, 'vault');
  return {
    exists: () => new File(directory, 'vault.db').exists,
    // Connexion neuve : aucune autre partie de l'app ne la partage, et la fermer la ferme vraiment.
    open: () => openDatabaseSync('vault.db', { useNewConnection: true }, directory.uri),
    remove() {
      if (directory.exists) directory.delete();
    },
    isGone: () => !directory.exists,
  };
}

/** Coffre d'un build qui n'a pas de quoi garder la clé. Celui qu'un autre build a écrit reste fermé, et se dit. */
export function createVaultWithoutKey<Content>(): Vault<Content> {
  const file = createDeviceFile();
  return file.exists() ? createClosedVault(createVaultBase(file)) : createMissingVault();
}

/**
 * Crée le coffre de l'app : un seul, gardé tant qu'elle vit.
 * @param content Ce qu'il garde.
 * @param askForCode Vrai si le téléphone a un code. Une erreur se rejette.
 */
export function createDeviceVault<Content>(
  content: VaultContent<Content>,
  askForCode?: () => Promise<boolean>,
): Vault<Content> {
  const system = Platform.OS as PhoneSystem;
  const guard = system === 'android' ? findDeviceGuard() : null;
  const protection = findVaultProtection(system, isRunningInExpoGo(), __DEV__, guard !== null);
  if (protection === 'missing') return createVaultWithoutKey();
  const base = createVaultBase(createDeviceFile());
  const common = { protection, content, cipher: deviceCipher, base };
  if (protection === 'phoneKey' && guard !== null) {
    return createVault({ ...common, keeper: createKeystoreKeeper(guard, base.hasRow) });
  }
  // Un `import` en tête du fichier arrêterait un build Android, qui n'a pas ce module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const store = require('expo-secure-store') as typeof SecureStoreModule;
  return createVault({
    ...common,
    keeper: createSecureStoreKeeper(store, system, askForCode ?? (() => hasPhoneCode(store))),
  });
}
