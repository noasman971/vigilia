/**
 * Enveloppe du coffre (ADR 0013, section 5.4) : un texte JSON, scellé par AES-256-GCM. Pur.
 *
 * Le chiffre et le hasard sont ceux du téléphone, reçus par `VaultCipher` : rien n'est inventé ici, sauf la mise en page des
 * octets. Bloc : nonce (12 octets), texte chiffré, marque d'authenticité (16 octets).
 */
import { MAX_NOTEBOOK_BYTES } from './notebook.ts';
import { orFault, VaultFault } from './vault-port.ts';

/** Version de l'enveloppe. En changer, c'est garder de quoi ouvrir l'ancienne. */
export const BOX_FORMAT = 1;
export const KEY_BYTES = 32;
export const NONCE_BYTES = 12;
export const TAG_BYTES = 16;
/** La taille du bloc ne dit ce qu'on a écrit qu'à ce pas près ; celle du fichier aussi (`auto_vacuum`, vault-base.ts). */
const PAGE_BYTES = 4_096;
const SPACE = 0x20;

/** AES-256-GCM du système. */
export type VaultCipher = {
  /** 32 octets, tirés par le système. */
  createKey(): Promise<Uint8Array>;
  /** Rend nonce, texte chiffré et marque. Le système tire le nonce à chaque appel : l'app n'en fournit jamais. */
  seal(clear: Uint8Array, key: Uint8Array, boundData: Uint8Array): Promise<Uint8Array>;
  /** Se rejette si la marque ne convient pas : autre clé, autre donnée liée, ou un octet changé. */
  open(box: Uint8Array, key: Uint8Array, boundData: Uint8Array): Promise<Uint8Array>;
};

/**
 * À appeler avant de juger la clé ou le bloc.
 * @throws {VaultFault} `NEWER_FORMAT` : une version plus récente de l'app l'a écrit. `BOX_FORMAT` : aucune ne l'a fait.
 */
export function checkBoxFormat(format: number): void {
  if (format !== BOX_FORMAT) throw new VaultFault(format > BOX_FORMAT ? 'NEWER_FORMAT' : 'BOX_FORMAT');
}

/** Donnée liée : un bloc d'un autre usage ou d'un autre format ne s'ouvre pas. */
const bindFormat = (format: number): Uint8Array => new TextEncoder().encode(`vigilia-vault/${format}`);

export const areSameBytes = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, index) => byte === other[index]);

/** Complète par des espaces, que JSON ignore. Un texte vide prend une page aussi. */
function padToPages(json: string, maxBytes: number): Uint8Array {
  const bytes = new TextEncoder().encode(json);
  if (bytes.length > maxBytes) throw new VaultFault('TOO_LARGE');
  const pages = Math.max(1, Math.ceil(bytes.length / PAGE_BYTES));
  const padded = new Uint8Array(pages * PAGE_BYTES).fill(SPACE);
  padded.set(bytes);
  bytes.fill(0);
  return padded;
}

/** Scelle, puis rouvre : ce bloc va remplacer le seul qui existe. */
async function sealBytes(cipher: VaultCipher, key: Uint8Array, clear: Uint8Array): Promise<Uint8Array> {
  const boundData = bindFormat(BOX_FORMAT);
  try {
    const box = await cipher.seal(clear, key, boundData);
    const reopened = await cipher.open(box, key, boundData);
    const isSame = areSameBytes(reopened, clear);
    reopened.fill(0);
    if (!isSame) throw new VaultFault('CIPHER');
    return box;
  } finally {
    clear.fill(0);
  }
}

/**
 * Scelle un texte JSON. Ses octets en clair sont mis à zéro ensuite ; le texte lui-même ne peut qu'être abandonné.
 * @throws {VaultFault} `TOO_LARGE` au-delà de `maxBytes`, `CIPHER` si le téléphone n'a pas pu.
 */
export const sealText = (
  cipher: VaultCipher,
  key: Uint8Array,
  json: string,
  maxBytes = MAX_NOTEBOOK_BYTES,
): Promise<Uint8Array> => orFault('CIPHER', () => sealBytes(cipher, key, padToPages(json, maxBytes)));

/** Vrai si le chiffre du téléphone marche avec cette clé, sur une page vide. */
const isCipherWorking = (cipher: VaultCipher, key: Uint8Array): Promise<boolean> =>
  sealText(cipher, key, '').then(
    () => true,
    () => false,
  );

/**
 * Ouvre un bloc, et rend son texte, espaces de fin compris.
 *
 * Le téléphone dit d'une même voix « la marque ne convient pas » et « je n'ai pas pu ». Or seul le premier propose
 * d'effacer. En cas d'échec, on lui fait donc sceller et rouvrir une page vide. S'il y arrive, et refuse encore ce bloc, c'est
 * le bloc.
 * @throws {VaultFault} `BOX_FORMAT` ou `BOX_REFUSED` : ce bloc ne s'ouvrira pas. `NEWER_FORMAT` : pas avec cette version de
 * l'app. `CIPHER` : panne du téléphone.
 */
export async function openBox(
  cipher: VaultCipher,
  key: Uint8Array,
  format: number,
  box: Uint8Array,
): Promise<string> {
  checkBoxFormat(format);
  const open = () => cipher.open(box, key, bindFormat(format));
  let clear: Uint8Array;
  try {
    clear = await open();
  } catch {
    if (!(await isCipherWorking(cipher, key))) throw new VaultFault('CIPHER');
    clear = await orFault('BOX_REFUSED', open);
  }
  const json = new TextDecoder().decode(clear);
  clear.fill(0);
  return json;
}
