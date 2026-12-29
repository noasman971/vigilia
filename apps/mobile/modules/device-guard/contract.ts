/**
 * Contrat du module natif `DeviceGuard` (ADR 0013, sections 4 et 6) : Android seulement, sans aucune permission. Pur.
 *
 * Il a une clé AES-256 dans le Keystore, qui n'en sort jamais. Elle n'est liée ni à l'empreinte, ni au visage, ni au code :
 * en ajouter ou en changer ne doit pas la détruire (**supposé** pour le code : essai 7). Toute promesse se rejette sans un mot
 * du téléphone.
 */
export type DeviceGuard = {
  /**
   * Emballe des octets : nonce tiré par le Keystore (12 octets), texte chiffré, marque (16 octets).
   * @param mayCreateKey Vrai si une clé neuve peut naître. Faux : sans clé, il rend `null` et ne crée rien.
   */
  wrapAsync(clear: Uint8Array, mayCreateKey: boolean): Promise<Uint8Array | null>;
  /**
   * Déballe ; `null` si le Keystore dit ne pas avoir la clé. N'efface et ne crée rien.
   * Se rejette avec le code `DEVICE_GUARD_REFUSAL` si la marque ne convient pas, avec un autre en cas de panne.
   */
  unwrapAsync(wrapped: Uint8Array): Promise<Uint8Array | null>;
  /** Détruit la clé du Keystore, si elle existe, puis la redemande. Se rejette s'il a refusé, ou s'il l'a encore. */
  destroyKeyAsync(): Promise<void>;
};

/** Bloc refusé : il est abîmé, ou une autre clé l'a emballé. Le même mot est dans DeviceGuardModule.kt : un test les compare. */
export const DEVICE_GUARD_REFUSAL = 'ERR_DEVICE_GUARD_REFUSAL';
