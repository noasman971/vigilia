/** Coffre du téléphone (ADR 0013, sections 5.4 et 6) : `expo-crypto`, `expo-sqlite`, et le gardien de la clé. */
import { isRunningInExpoGo } from 'expo';
import { AESEncryptionKey, AESKeySize, aesDecryptAsync, AESSealedData, aesEncryptAsync } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import type * as SecureStoreModule from 'expo-secure-store';
import { openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';
import { NONCE_BYTES, TAG_BYTES, type VaultCipher } from './sealed-box';
import { createSecureStoreKeeper } from './secure-store-keeper';
import { createMissingVault, createVault } from './vault';
import { createVaultBase, type VaultFile } from './vault-base';
import { findVaultProtection, type Vault } from './vault-port';
import type { PhoneSystem } from './vault-session';

/** AES-GCM de `javax.crypto` ou de CryptoKit. La clé native vit le temps d'un appel. */
export const deviceCipher: VaultCipher = {
  async createKey() {
    const key = await AESEncryptionKey.generate(AESKeySize.AES256);
    return key.bytes();
  },
  async seal(clear, key, additionalData) {
    const sealed = await aesEncryptAsync(clear, await AESEncryptionKey.import(key), {
      // Une longueur, jamais un nonce : le système le tire.
      nonce: { length: NONCE_BYTES },
      tagLength: TAG_BYTES,
      additionalData,
    });
    return sealed.combined();
  },
  async open(box, key, additionalData) {
    const sealed = AESSealedData.fromCombined(box, { ivLength: NONCE_BYTES, tagLength: TAG_BYTES });
    return aesDecryptAsync(sealed, await AESEncryptionKey.import(key), { additionalData });
  },
};

/** À part des préférences : `vault/` s'efface en entier, et iOS pourra l'exclure de la sauvegarde (lot C6). */
function createDeviceFile(): VaultFile {
  const directory = new Directory(Paths.document, 'vault');
  return {
    exists: () => new File(directory, 'vault.db').exists,
    // Connexion neuve : aucune autre partie de l'app ne la partage, et la fermer la ferme vraiment.
    open: () => openDatabaseSync('vault.db', { useNewConnection: true }, directory.uri),
  };
}

/**
 * Crée le coffre de l'app : un seul, gardé tant qu'elle vit.
 * @param hasPhoneCode Vrai si le téléphone a un code (lot C4, `getEnrolledLevelAsync`). Une erreur se rejette.
 */
export function createDeviceVault(hasPhoneCode: () => Promise<boolean>): Vault {
  const system = Platform.OS as PhoneSystem;
  const protection = findVaultProtection(system, isRunningInExpoGo(), __DEV__);
  if (protection === 'missing') return createMissingVault();
  // Un `import` en tête du fichier arrêterait un build Android, qui n'a pas ce module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const store = require('expo-secure-store') as typeof SecureStoreModule;
  return createVault({
    protection,
    cipher: deviceCipher,
    keeper: createSecureStoreKeeper(store, system, hasPhoneCode),
    base: createVaultBase(createDeviceFile()),
  });
}
