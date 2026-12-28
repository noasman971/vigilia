// Enveloppe du coffre, avec le vrai AES-256-GCM de Node : ce qui est scellé se rouvre, et rien d'autre ne s'ouvre.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import {
  BOX_FORMAT,
  KEY_BYTES,
  NONCE_BYTES,
  openBox,
  sealText,
  TAG_BYTES,
  type VaultCipher,
} from '../../src/confession/sealed-box.ts';
import androidBox from './android-box.json' with { type: 'json' };
import { LEAK, phoneError } from './fake-phone.ts';
import { nodeCipher } from './node-cipher.ts';

const PAGE = 4_096;
const LIMIT = 65_536;
const AROUND = NONCE_BYTES + TAG_BYTES;
const key = new Uint8Array(randomBytes(KEY_BYTES));
const NEUTRAL = '{"une":"phrase neutre"}';

const seal = (json: string, cipher = nodeCipher) => sealText(cipher, key, json);
const open = (box: Uint8Array, format = BOX_FORMAT, cipher = nodeCipher, withKey = key) =>
  openBox(cipher, withKey, format, box);
/** Le code seul : un bloc de 64 Ko imprimé dans un échec prend des minutes. */
const findCode = (task: Promise<unknown>) =>
  task.then(
    () => 'aucune erreur',
    (error: unknown) => (error as { code?: string }).code,
  );
const change = (box: Uint8Array, index: number) =>
  new Uint8Array(box).map((byte, at) => (at === index ? byte ^ 1 : byte));

describe('aller et retour', () => {
  test.each([
    [0, PAGE],
    [1, PAGE],
    [4_095, PAGE],
    [4_096, PAGE],
    [4_097, 2 * PAGE],
    [LIMIT - 1, LIMIT],
    [LIMIT, LIMIT],
  ])('%i octets : un bloc de %i, plus le nonce et la marque', async (bytes, padded) => {
    const text = 'a'.repeat(bytes);
    const box = await seal(text);
    expect(box).toHaveLength(padded + AROUND);
    const opened = await open(box);
    expect(opened).toHaveLength(padded);
    expect(opened.trimEnd()).toBe(text);
    expect(opened).toMatch(/^a* *$/);
  });

  test.each([LIMIT + 1, 10 * LIMIT])('%i octets : refusé', async (bytes) => {
    expect(await findCode(seal('a'.repeat(bytes)))).toBe('TOO_LARGE');
  });

  test('la taille se compte en octets, pas en lettres', async () => {
    expect(await seal('é'.repeat(PAGE / 2))).toHaveLength(PAGE + AROUND);
    expect(await seal('é'.repeat(PAGE / 2 + 1))).toHaveLength(2 * PAGE + AROUND);
    expect(await findCode(seal('é'.repeat(LIMIT / 2 + 1)))).toBe('TOO_LARGE');
  });

  // « 🕯 » pèse quatre octets, « ✠ » trois, « é » deux : chacun à cheval sur la borne, de toutes les façons.
  test.each(['🕯', '✠', 'é'])(
    '« %s » à cheval sur la borne d’une page, et de la limite',
    async (character) => {
      const width = Buffer.byteLength(character);
      for (const border of [PAGE, LIMIT]) {
        for (let before = 1; before < width; before += 1) {
          const text = `${'a'.repeat(border - before)}${character}`;
          if (border === LIMIT) expect(await findCode(seal(text))).toBe('TOO_LARGE');
          else expect((await open(await seal(text))).trimEnd()).toBe(text);
        }
        const whole = `${'a'.repeat(border - width)}${character}`;
        expect((await open(await seal(whole))).trimEnd()).toBe(whole);
      }
    },
  );

  test('une moitié de caractère, laissée par une coupe, revient telle quelle', async () => {
    const text = `Une phrase ${'🕯'.slice(0, 1)}`;
    const json = JSON.stringify({ text });
    expect(JSON.parse(await open(await seal(json)))).toEqual({ text });
  });
});

describe('ce qui ne s’ouvre pas', () => {
  test('un octet changé dans le nonce, le texte ou la marque', async () => {
    const box = await seal(NEUTRAL);
    const everyNonceAndTagByte = [
      ...Array.from({ length: NONCE_BYTES }, (_, index) => index),
      ...Array.from({ length: TAG_BYTES }, (_, index) => box.length - 1 - index),
    ];
    const someTextBytes = Array.from({ length: 50 }, (_, index) => NONCE_BYTES + index * 81);
    for (const index of [...everyNonceAndTagByte, ...someTextBytes]) {
      await expect(open(change(box, index)), `octet ${index}`).rejects.toMatchObject({ code: 'BOX_REFUSED' });
    }
    // Témoin : sans changement, il s'ouvre.
    expect((await open(box)).trimEnd()).toBe(NEUTRAL);
  });

  test('un bloc coupé, allongé ou vide', async () => {
    const box = await seal('a'.repeat(PAGE + 1));
    const joined = new Uint8Array(box.length + PAGE);
    joined.set(box);
    const seven = new Uint8Array(LIMIT + PAGE + AROUND);
    for (const wrong of [
      box.slice(0, -1),
      box.slice(0, -PAGE),
      box.slice(PAGE),
      joined,
      seven,
      new Uint8Array(),
    ]) {
      await expect(open(wrong)).rejects.toMatchObject({ code: 'BOX_REFUSED' });
    }
  });

  test('une autre clé', async () => {
    const box = await seal(NEUTRAL);
    await expect(open(box, BOX_FORMAT, nodeCipher, change(key, 31))).rejects.toMatchObject({
      code: 'BOX_REFUSED',
    });
  });

  test('un autre format, annoncé ou scellé', async () => {
    // D'une version plus récente de l'app : rien n'est abîmé.
    await expect(open(await seal(NEUTRAL), BOX_FORMAT + 1)).rejects.toMatchObject({ code: 'NEWER_FORMAT' });
    await expect(open(await seal(NEUTRAL), BOX_FORMAT - 1)).rejects.toMatchObject({ code: 'BOX_FORMAT' });
    const clear = new Uint8Array(PAGE).fill(0x20);
    const sealWith = (bound: string) => nodeCipher.seal(clear, key, Buffer.from(bound));
    // Témoin : la donnée liée est bien celle-ci.
    expect(await open(await sealWith('vigilia-vault/1'))).toHaveLength(PAGE);
    for (const bound of ['vigilia-vault/2', 'autre/1', '']) {
      await expect(open(await sealWith(bound))).rejects.toMatchObject({ code: 'BOX_REFUSED' });
    }
  });
});

describe('le chiffre du téléphone', () => {
  test('aucun nonce ne vient de l’app, et deux écritures du même texte n’ont rien de commun', async () => {
    const spied = { ...nodeCipher, seal: vi.fn(nodeCipher.seal) };
    const boxes = [await seal(NEUTRAL, spied), await seal(NEUTRAL, spied), await seal(NEUTRAL, spied)];
    for (const call of spied.seal.mock.calls) expect(call).toHaveLength(3);
    const starts = boxes.map((box) => Buffer.from(box.slice(0, NONCE_BYTES)).toString('hex'));
    expect(new Set(starts).size).toBe(3);
    const texts = boxes.map((box) => Buffer.from(box.slice(NONCE_BYTES)).toString('hex'));
    expect(new Set(texts).size).toBe(3);
  });

  test('le clair ne reste pas en mémoire : chaque tableau échangé avec le chiffre finit à zéro', async () => {
    const seen: Uint8Array[] = [];
    const keep = (bytes: Uint8Array) => {
      // Témoin : le clair y était.
      expect(Buffer.from(bytes).toString()).toContain('phrase neutre');
      seen.push(bytes);
      return bytes;
    };
    const spied: VaultCipher = {
      ...nodeCipher,
      seal: (clear, ...others) => nodeCipher.seal(keep(clear), ...others),
      open: async (...args) => keep(await nodeCipher.open(...args)),
    };
    const box = await seal(NEUTRAL, spied);
    expect((await open(box, BOX_FORMAT, spied)).trimEnd()).toBe(NEUTRAL);
    // Un scellé raté, à l'écriture puis à la relecture.
    await findCode(seal(NEUTRAL, { ...spied, open: () => Promise.reject(phoneError()) }));
    await findCode(
      seal(NEUTRAL, { ...spied, open: async (...args) => (await spied.open(...args)).fill(7, 40) }),
    );
    expect(seen).toHaveLength(6);
    for (const bytes of seen) expect(bytes.every((byte) => byte === 0)).toBe(true);
  });

  test('une panne ne passe pas pour un bloc abîmé', async () => {
    const box = await seal(NEUTRAL);
    const broken: VaultCipher = { ...nodeCipher, open: () => Promise.reject(phoneError()) };
    await expect(open(box, BOX_FORMAT, broken)).rejects.toMatchObject({ code: 'CIPHER' });
    const silent: VaultCipher = { ...broken, seal: () => Promise.reject(phoneError()) };
    await expect(open(box, BOX_FORMAT, silent)).rejects.toMatchObject({ code: 'CIPHER' });
    // Un chiffre qui répond, mais n'importe quoi, ne juge pas un bloc non plus.
    const wrong: VaultCipher = {
      ...nodeCipher,
      open: async (sealed) => (sealed === box ? Promise.reject(phoneError()) : new Uint8Array(PAGE)),
    };
    await expect(open(box, BOX_FORMAT, wrong)).rejects.toMatchObject({ code: 'CIPHER' });
  });

  test('une panne d’un instant : le bloc s’ouvre au second essai', async () => {
    const box = await seal(NEUTRAL);
    const flaky = { ...nodeCipher, open: vi.fn(nodeCipher.open).mockRejectedValueOnce(phoneError()) };
    expect((await open(box, BOX_FORMAT, flaky)).trimEnd()).toBe(NEUTRAL);
  });

  test.each<[string, Partial<VaultCipher>]>([
    ['lève une erreur', { seal: () => Promise.reject(phoneError()) }],
    ['rend un bloc sans marque', { seal: async (...args) => (await nodeCipher.seal(...args)).slice(0, -16) }],
    [
      'rend un bloc qui ne se rouvre pas',
      { seal: async (...args) => change(await nodeCipher.seal(...args), 40) },
    ],
    ['rouvre moins que le texte', { open: async (...args) => (await nodeCipher.open(...args)).slice(0, -1) }],
    ['rend le texte en clair', { seal: async (clear) => new Uint8Array(clear.length + AROUND).fill(0x20) }],
  ])('un chiffre qui %s : rien n’est rendu', async (_, defect) => {
    const failure = await seal(NEUTRAL, { ...nodeCipher, ...defect }).catch((error: unknown) => error);
    expect(failure).toMatchObject({ code: 'CIPHER', message: 'CIPHER' });
    expect(String((failure as Error).stack)).not.toContain(LEAK);
    expect((failure as Error).cause).toBeUndefined();
  });

  test('un bloc scellé par expo-crypto sur Android s’ouvre avec Node', async () => {
    const [box, itsKey] = [androidBox.box, androidBox.key].map(
      (text) => new Uint8Array(Buffer.from(text, 'base64')),
    );
    if (box === undefined || itsKey === undefined) throw new Error('bloc d’Android absent');
    const text = await open(box, BOX_FORMAT, nodeCipher, itsKey);
    expect(JSON.parse(text)).toEqual({
      notes: { text: 'Une phrase neutre, « accentuée » : é à ç œ ✠ 🕯.', writtenOn: '2026-12-25' },
      lastConfession: null,
    });
  });

  test('un texte que Node scelle de son côté, sans ce module, s’ouvre ici ; et l’inverse', async () => {
    const clear = Buffer.alloc(PAGE, ' ');
    clear.write(NEUTRAL);
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, nonce).setAAD(Buffer.from('vigilia-vault/1'));
    const box = Buffer.concat([nonce, cipher.update(clear), cipher.final(), cipher.getAuthTag()]);
    expect((await open(new Uint8Array(box))).trimEnd()).toBe(NEUTRAL);

    const ours = Buffer.from(await seal(NEUTRAL));
    const decipher = createDecipheriv('aes-256-gcm', key, ours.subarray(0, 12))
      .setAAD(Buffer.from('vigilia-vault/1'))
      .setAuthTag(ours.subarray(-16));
    const read = Buffer.concat([decipher.update(ours.subarray(12, -16)), decipher.final()]);
    expect(read.toString('utf8')).toBe(NEUTRAL.padEnd(PAGE));
  });
});
