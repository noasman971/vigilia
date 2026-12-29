/** Coffre de l'examen et du cahier, sur ce téléphone. Les tests des écrans le remplacent. */
import { createDeviceVault } from '../confession/device-vault';
import { createMissingVault } from '../confession/vault';
import type { Vault } from '../confession/vault-port';
import { DIARY_CONTENT, type DiarySecrets } from './diary-secrets';

/** Un téléphone qui n'a pas de quoi garder la clé (build Android) laisse tout dans les préférences, comme avant. */
export function createDiaryVault(): Vault<DiarySecrets> {
  try {
    return createDeviceVault(DIARY_CONTENT);
  } catch {
    // L'erreur d'origine s'oublie : elle peut en dire trop.
    console.warn('Coffre absent de ce téléphone.');
    return createMissingVault();
  }
}
