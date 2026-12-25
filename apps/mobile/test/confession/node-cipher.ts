/** AES-256-GCM de Node (OpenSSL), à la forme que le coffre demande au téléphone : nonce, texte chiffré, marque. */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { VaultCipher } from '../../src/confession/sealed-box.ts';

const NONCE = 12;
const TAG = 16;

export const nodeCipher: VaultCipher = {
  createKey: async () => new Uint8Array(randomBytes(32)),
  async seal(clear, key, boundData) {
    const nonce = randomBytes(NONCE);
    const cipher = createCipheriv('aes-256-gcm', key, nonce).setAAD(boundData);
    const sealed = [nonce, cipher.update(clear), cipher.final(), cipher.getAuthTag()];
    return new Uint8Array(Buffer.concat(sealed));
  },
  async open(box, key, boundData) {
    const decipher = createDecipheriv('aes-256-gcm', key, box.subarray(0, NONCE), { authTagLength: TAG });
    decipher.setAAD(boundData).setAuthTag(box.subarray(-TAG));
    return new Uint8Array(Buffer.concat([decipher.update(box.subarray(NONCE, -TAG)), decipher.final()]));
  },
};
