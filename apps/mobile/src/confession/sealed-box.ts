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
/** La taille du fichier ne dit ce qu'on a écrit qu'à ce pas près. */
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

/** Donnée liée : un bloc d'un autre usage ou d'un autre format ne s'ouvre pas. */
const bindFormat = (format: number): Uint8Array => new TextEncoder().encode(`vigilia-vault/${format}`);

export const areSameBytes = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, index) => byte === other[index]);

/** Complète par des espaces, que JSON ignore. Un texte vide prend une page aussi. */
function padToPages(json: string): Uint8Array {
  const bytes = new TextEncoder().encode(json);
  if (bytes.length > MAX_NOTEBOOK_BYTES) throw new VaultFault('TOO_LARGE');
  const pages = Math.max(1, Math.ceil(bytes.length / PAGE_BYTES));
  const padded = new Uint8Array(pages * PAGE_BYTES).fill(SPACE);
  padded.set(bytes);
  return padded;
}

/** Scelle, puis rouvre : ce bloc va remplacer le seul qui existe. */
async function sealBytes(cipher: VaultCipher, key: Uint8Array, clear: Uint8Array): Promise<Uint8Array> {
  const boundData = bindFormat(BOX_FORMAT);
  const box = await cipher.seal(clear, key, boundData);
  const isWhole = box.length === NONCE_BYTES + clear.length + TAG_BYTES;
  if (!isWhole || !areSameBytes(await cipher.open(box, key, boundData), clear))
    throw new VaultFault('CIPHER');
  return box;
}

/**
 * Scelle un texte JSON.
 * @throws {VaultFault} `TOO_LARGE` au-delà de 64 Ko, `CIPHER` si le téléphone n'a pas pu.
 */
export const sealText = (cipher: VaultCipher, key: Uint8Array, json: string): Promise<Uint8Array> =>
  orFault('CIPHER', () => sealBytes(cipher, key, padToPages(json)));

/** Vrai si le chiffre du téléphone marche avec cette clé, sur une page vide. */
const isCipherWorking = (cipher: VaultCipher, key: Uint8Array): Promise<boolean> =>
  sealText(cipher, key, '').then(
    () => true,
    () => false,
  );

function hasBoxSize({ length }: Uint8Array): boolean {
  const clear = length - NONCE_BYTES - TAG_BYTES;
  return clear >= PAGE_BYTES && clear <= MAX_NOTEBOOK_BYTES && clear % PAGE_BYTES === 0;
}

/**
 * Ouvre un bloc, et rend son texte, espaces de fin compris.
 *
 * Le téléphone dit d'une même voix « la marque ne convient pas » et « je n'ai pas pu ». Or seul le premier propose
 * d'effacer. En cas d'échec, on lui fait donc sceller et rouvrir une page vide : s'il y arrive, c'est le bloc.
 * @throws {VaultFault} `BOX_FORMAT` ou `BOX_REFUSED` : ce bloc ne s'ouvrira pas. `CIPHER` : panne du téléphone.
 */
export async function openBox(
  cipher: VaultCipher,
  key: Uint8Array,
  format: number,
  box: Uint8Array,
): Promise<string> {
  if (format !== BOX_FORMAT) throw new VaultFault('BOX_FORMAT');
  if (!hasBoxSize(box)) throw new VaultFault('BOX_REFUSED');
  let clear: Uint8Array;
  try {
    clear = await cipher.open(box, key, bindFormat(format));
  } catch {
    throw new VaultFault((await isCipherWorking(cipher, key)) ? 'BOX_REFUSED' : 'CIPHER');
  }
  return new TextDecoder().decode(clear);
}
