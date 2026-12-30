/**
 * Contrat du coffre du carnet de confession (ADR 0013, sections 5.4 et 6) : ce qu'il répond, et ce que le téléphone lui
 * donne. Pur. `vault.ts` le tient, `device-vault.ts` le relie au téléphone, `vault-session.ts` en suit les réponses.
 *
 * Le coffre ne lève jamais d'erreur et n'écrit dans aucun journal : il rend un code, qui ne dit rien des notes ni de la clé.
 */
import type { Notebook } from './notebook.ts';
import type { LockSetting, PhoneSystem, VaultFailure } from './vault-session.ts';

/** Seule chose que montre « Voir le détail ». */
export type VaultCode =
  /** Ce build n'a pas de quoi garder la clé (Android, sans le module `device-guard`). */
  | 'NO_KEEPER'
  /** Le téléphone n'a pas répondu à temps. */
  | 'SLOW'
  | 'KEY_UNREAD'
  | 'KEY_ABSENT'
  | 'KEY_FORM'
  | 'KEY_UNKEPT'
  | 'BASE_UNREAD'
  | 'BASE_BROKEN'
  | 'BASE_UNWRITTEN'
  /** Une ligne est là, et le carnet s'est ouvert vide : aucune clé neuve tant qu'elle y est. */
  | 'BASE_NOT_EMPTY'
  /** Écrit par une version plus récente de l'app : la mettre à jour suffirait. Rien n'est abîmé. */
  | 'NEWER_FORMAT'
  | 'BOX_FORMAT'
  | 'BOX_REFUSED'
  | 'BOX_CONTENT'
  | 'CIPHER'
  | 'TOO_LARGE'
  /** Carnet fermé ; ou réglage du verrou changé avant la première note. */
  | 'NOT_OPEN';

/** Le bloc, la ligne ou l'entrée de la clé sont là, et ne se liront jamais. Tout autre code est une panne, ou une absence. */
const LASTING_CODES: ReadonlySet<VaultCode> = new Set([
  'KEY_FORM',
  'BASE_BROKEN',
  'BOX_FORMAT',
  'BOX_REFUSED',
  'BOX_CONTENT',
]);

export const isLasting = (code: VaultCode): boolean => LASTING_CODES.has(code);

/** Échec, à l'intérieur du coffre. Son message n'est que le code : l'erreur d'origine s'oublie, elle peut en dire trop. */
export class VaultFault extends Error {
  readonly code: VaultCode;

  constructor(code: VaultCode) {
    super(code);
    this.name = 'VaultFault';
    this.code = code;
  }
}

/** Fait une étape. Une erreur du téléphone devient `code` ; un échec déjà nommé garde le sien. */
export async function orFault<T>(code: VaultCode, step: () => T | Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (error) {
    throw error instanceof VaultFault ? error : new VaultFault(code);
  }
}

// Réponses

/** Ce que le coffre garde : la page de notes de l'ADR 0013, ou l'examen et le cahier de l'app (`companion/diary-secrets.ts`). */
export type VaultContent<Content> = {
  /** Au-delà, l'écriture est refusée (`TOO_LARGE`). */
  readonly maxBytes: number;
  serialize(content: Content): string;
  /** `null` si un champ ne convient pas : un contenu partiel passerait pour l'entier. Le JSON finit par des espaces. */
  parse(json: string): Content | null;
  /** Vrai si rien n'est à garder : la clé et la base ne se créent alors pas. */
  isEmpty(content: Content): boolean;
};

export type VaultReading<Content = Notebook> =
  | {
      readonly state: 'readable';
      readonly notebook: Content;
      /** iPhone : une ancienne sauvegarde peut avoir la clé, écrite alors que le téléphone n'avait pas de code. */
      readonly isKeyInOldBackups: boolean;
    }
  | { readonly state: 'empty' }
  | { readonly state: VaultFailure; readonly code: VaultCode };

/** « sealed » ou « sealFailed » pour la session. */
export type WriteAnswer = { readonly isKept: true } | { readonly isKept: false; readonly code: VaultCode };

/**
 * « unchanged » : la clé se lit encore, et tout est comme avant. « unfinished » : les notes sont perdues ou vont l'être, et
 * il faut recommencer, à l'ouverture suivante de l'app s'il le faut.
 */
export type EraseAnswer = 'erased' | 'unchanged' | 'unfinished';

/**
 * Ce qui garde la clé. « trialOnly » : Expo Go, pour essayer, jamais une vraie note. « missing » : le coffre ne lit et
 * n'écrit rien. « phoneKey » ne parle que de la clé : le cache de l'écran et l'exclusion des sauvegardes sont au lot C6, et
 * un build diffusé sans eux refuse aussi d'ouvrir le carnet (lot C5).
 */
export type VaultProtection = 'phoneKey' | 'trialOnly' | 'missing';

/**
 * Un build Android garde sa clé avec le module natif `device-guard` ; sans lui, rien. `expo-secure-store` n'y est pas
 * (« expo.autolinking » de package.json), et ne doit pas y venir : une panne du Keystore y fait effacer la clé par une simple
 * lecture (section 6).
 * @param hasDeviceGuard Vrai si l'app a ce module. Expo Go ne l'a pas.
 */
export function findVaultProtection(
  system: PhoneSystem,
  isExpoGo: boolean,
  isDevelopment: boolean,
  hasDeviceGuard: boolean,
): VaultProtection {
  if (system === 'ios') return isExpoGo ? 'trialOnly' : 'phoneKey';
  if (isExpoGo) return isDevelopment ? 'trialOnly' : 'missing';
  return hasDeviceGuard ? 'phoneKey' : 'missing';
}

export interface Vault<Content = Notebook> {
  readonly protection: VaultProtection;
  /**
   * Réglage du verrou, à lire avant de demander au téléphone. La clé est dans la même entrée : ses octets sont mis à zéro
   * aussitôt, mais le texte base64 qui les portait est passé en mémoire avant l'accord, et ne peut pas s'écraser.
   */
  readLock(): Promise<LockSetting>;
  /** Lit la clé et la base, une fois l'accord donné. Attend la fin de l'écriture en cours. */
  open(): Promise<VaultReading<Content>>;
  /**
   * Garde le carnet à la place de l'ancien, ou ne change rien. Un téléphone muet la fait abandonner, sauf pendant qu'il
   * garde la clé : il pourrait encore l'écrire, et tout ce qui suit attend alors, `close` compris, jusqu'à ce que l'app soit
   * relancée. L'effacement (lot C3) ne doit donc pas attendre sans fin.
   */
  seal(notebook: Content): Promise<WriteAnswer>;
  /** Allume ou éteint le verrou. Refusé avant la première note : il n'y a encore rien pour le garder. */
  setLock(isOn: boolean): Promise<WriteAnswer>;
  /**
   * Oublie la clé, une fois l'écriture en cours finie : ses octets sont mis à zéro. Le texte base64 qui les portait, lui, ne
   * peut qu'être abandonné : JavaScript n'efface pas une chaîne.
   */
  close(): Promise<void>;
  /** Détruit la clé, puis les fichiers (ADR 0013, section 9). Le coffre est ensuite fermé, sauf « unchanged ». */
  erase(): Promise<EraseAnswer>;
}

// Ce que le téléphone donne

export type KeyKeeper = {
  /**
   * Entrée de la clé, ou `null` si elle n'existe pas. Une panne se rejette : ce n'est jamais une absence.
   * @param wrapped Ce que `keep` avait rendu, relu dans la base.
   */
  read(wrapped: Uint8Array | null): Promise<string | null>;
  /** Vrai si l'entrée, écrite maintenant, n'entre dans aucune sauvegarde. */
  staysOutOfBackups(): Promise<boolean>;
  /**
   * Garde l'entrée à la place de l'ancienne, puis la relit.
   * @returns L'entrée emballée, à écrire avec les notes (Android), ou `null` si le téléphone la garde lui-même (iPhone).
   */
  keep(entry: string, isOutOfBackups: boolean): Promise<Uint8Array | null>;
  /** Détruit l'entrée. Se rejette si elle se lit encore. */
  forget(): Promise<void>;
};

export type VaultRow = {
  readonly format: number;
  readonly wrappedKey: Uint8Array | null;
  readonly box: Uint8Array;
};

export type VaultBase = {
  /** `null` : rien n'est écrit. Ne crée aucun fichier. */
  read(): VaultRow | null;
  /** Vrai si une ligne est là. Ouvre la base pour de bon, quitte à la créer : à demander avant de tirer une clé. */
  hasRow(): boolean;
  /** Remplace la ligne en une transaction. */
  write(row: VaultRow): void;
  /** Ôte la base, ses fichiers voisins et son dossier. Lève une erreur s'il en reste. */
  remove(): void;
};
